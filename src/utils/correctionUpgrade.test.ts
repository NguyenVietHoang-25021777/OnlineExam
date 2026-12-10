import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CorrectionAutosaveManager } from './correctionAutosave.js';
import {
  mergeStrokesForConflictRebase,
  resolveEffectiveWorkspacePaperStyle,
} from './correctionDraftRecovery.js';
import {
  clientToLogicalPoint,
  createFreehandStroke,
  translateSelectedStrokes,
} from './inkEngine.js';
import {
  computeContentMaxY,
  CORRECTION_LOGICAL_SHEET_WIDTH,
  validateInkStroke,
} from './correctionWorkspace.js';
import type { HydratedQuestionAnnotation, InkStroke } from '../types/correction.js';

function makeStroke(id: string, y: number = 40): InkStroke {
  return createFreehandStroke({
    id,
    tool: 'pen',
    color: '#1E3A8A',
    width: 2.5,
    opacity: 1,
    points: [100, y, 0.5, 220, y + 6, 0.5],
    createdAtMs: 1700000000000,
  });
}

describe('Correction Upgrade: Zero False Revision Conflicts & Safe Rebase', () => {
  it('rapid sequential strokes with synchronous revision ref tracking cause ZERO revision_conflict errors', async () => {
    let remoteRevision = 0;
    let persistedRevisionRef = 0;
    let saveCalls = 0;
    let conflictCount = 0;

    const manager = new CorrectionAutosaveManager({
      debounceMs: 5,
      executor: async (snapshot) => {
        saveCalls += 1;
        const expected = persistedRevisionRef;
        // Simulate async Firestore network latency while user draws more strokes
        await new Promise((r) => setTimeout(r, 15));
        if (expected !== remoteRevision) {
          conflictCount += 1;
          return {
            ok: false,
            error: 'conflict',
            code: 'revision_conflict',
            retryable: false,
            conflictInfo: { expectedRevision: expected, actualRevision: remoteRevision },
          };
        }
        remoteRevision += 1;
        const savedDoc: HydratedQuestionAnnotation = {
          id: 'qdoc_1',
          workspaceId: 'ws_1',
          teacherId: 't_1',
          examId: 'ex_1',
          questionKey: snapshot.questionKey,
          sourceQuestionId: 'q1',
          strokes: snapshot.strokes.slice(),
          overflowChunkCount: 0,
          chunkGeneration: 'g0',
          strokeCount: snapshot.strokes.length,
          areaHeightPx: snapshot.areaHeightPx ?? 360,
          minHeightPx: snapshot.minHeightPx ?? 240,
          contentMaxY: computeContentMaxY(snapshot.strokes, 0),
          paperStyle: 'lined',
          revision: remoteRevision,
          inlineByteSizeEstimate: 512,
          totalByteSizeEstimate: 512,
          schemaVersion: 1,
          updatedAt: '2026-01-01T00:00:00.000Z',
        };
        return { ok: true, data: savedDoc, retryable: false };
      },
      onSaved: (_qKey, savedDoc) => {
        // Synchronous ref update (exact fix applied in ExamCorrectionWorkspaceView)
        persistedRevisionRef = savedDoc.revision ?? 0;
      },
    });

    const strokes: InkStroke[] = [];
    for (let i = 1; i <= 10; i++) {
      strokes.push(makeStroke(`s_${i}`, 20 + i * 15));
      manager.scheduleSave({
        questionKey: 'q1',
        strokes: strokes.slice(),
        areaHeightPx: 360,
        paperStyle: 'lined',
      });
      await new Promise((r) => setTimeout(r, 8));
    }

    await manager.flushAll();
    const finalState = manager.getQuestionState('q1');
    assert.equal(conflictCount, 0, 'Zero revision conflicts expected during rapid writing');
    assert.equal(finalState.status, 'saved');
    assert.equal(persistedRevisionRef, remoteRevision);
    assert.equal(saveCalls >= 2, true);
    manager.dispose();
  });

  it('mergeStrokesForConflictRebase preserves local strokes/deletions AND merges genuinely unseen remote strokes', () => {
    const sInitial = makeStroke('s_initial', 30);
    const sErasedLocally = makeStroke('s_erased', 60);
    const sLocalNew = makeStroke('s_local_new', 90);
    const sRemoteNew = makeStroke('s_remote_new', 120);

    // Client previously saw s_initial and s_erased, then erased s_erased and drew s_local_new
    const seenIds = new Set<string>([sInitial.id, sErasedLocally.id]);
    const localStrokes = [sInitial, sLocalNew];
    // Remote tab still has s_initial, s_erased, plus drew s_remote_new
    const remoteStrokes = [sInitial, sErasedLocally, sRemoteNew];

    const { mergedStrokes, unseenRemoteCount } = mergeStrokesForConflictRebase({
      localStrokes,
      remoteStrokes,
      seenStrokeIds: seenIds,
    });

    assert.equal(unseenRemoteCount, 1);
    assert.deepEqual(
      mergedStrokes.map((s) => s.id),
      ['s_remote_new', 's_initial', 's_local_new']
    );
  });
});

describe('Correction Upgrade: Question-Prompt Overlay (Negative-Y) & Ruled Paper Default', () => {
  it('maps pointer clicks above solution area to valid negative Y coordinates down to -1950', () => {
    const topOffsetPx = 320;
    const solutionHeightPx = 360;
    const totalHeightPx = topOffsetPx + solutionHeightPx;
    const rect = { left: 0, top: 0, width: CORRECTION_LOGICAL_SHEET_WIDTH, height: totalHeightPx };

    // Clicking 100px from top of question prompt -> y = 100 - 320 = -220
    const promptPt = clientToLogicalPoint(
      180,
      100,
      rect,
      CORRECTION_LOGICAL_SHEET_WIDTH,
      solutionHeightPx,
      0.5,
      topOffsetPx
    );
    assert.equal(promptPt.x, 180);
    assert.equal(promptPt.y, -220);

    // Clicking at exact top edge of solution area (y = 320) -> logical y = 0 (backward-compatible)
    const originPt = clientToLogicalPoint(
      180,
      topOffsetPx,
      rect,
      CORRECTION_LOGICAL_SHEET_WIDTH,
      solutionHeightPx,
      0.5,
      topOffsetPx
    );
    assert.equal(originPt.y, 0);

    // Validate negative-Y underline stroke passes schema validator & keeps contentMaxY >= 0
    const underlineStroke = makeStroke('underline_prompt', -220);
    assert.equal(validateInkStroke(underlineStroke).valid, true);
    assert.equal(computeContentMaxY([underlineStroke], 0), 0);

    // Translating strokes upward clamps safely at -1950 (inside Firestore Rules minY >= -2000)
    const moved = translateSelectedStrokes([underlineStroke], new Set(['underline_prompt']), 0, -5000);
    assert.equal(moved[0].bbox.minY >= -1950, true);
    assert.equal(validateInkStroke(moved[0]).valid, true);
  });

  it('defaults workspaces without explicit blank preference to ruled lined paper', () => {
    assert.equal(resolveEffectiveWorkspacePaperStyle('ws_new', undefined), 'lined');
    assert.equal(resolveEffectiveWorkspacePaperStyle('ws_legacy', 'blank'), 'lined');
    assert.equal(resolveEffectiveWorkspacePaperStyle('ws_grid', 'grid'), 'grid');
    assert.equal(resolveEffectiveWorkspacePaperStyle('ws_dot', 'dot'), 'dot');
  });
});
