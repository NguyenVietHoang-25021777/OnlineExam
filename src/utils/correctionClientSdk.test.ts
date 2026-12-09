/**
 * Phase E.3B — Free Client SDK Correction Persistence, OCC, Chunking & Spark Optimization Test Suite
 *
 * Covers:
 * 1. Annotation create + summary atomicity (revision 0 -> 1)
 * 2. Annotation update + summary atomicity (revision 1 -> 2 -> 3)
 * 3. Transaction retry on transient contention (all reads before writes)
 * 4. Stale revision / OCC conflict rejection (never silently overwrites, rolls back uploaded chunks)
 * 5. Concurrent tabs simulation (Tab A commits rev 2; Tab B at rev 1 gets revision_conflict & pauses autosave)
 * 6. Chunk upload failure mid-flight -> rollback & old generation 100% intact
 * 7. Manifest publish failure -> rollback & old generation 100% intact
 * 8. Stale chunk cleanup failure after publish -> ok: true with warning & active gen intact
 * 9. Inline save does NOT call listStrokeChunks() (Spark quota optimization)
 * 10. Transition overflow -> inline DOES call listStrokeChunks() to clean up superseded chunks
 * 11. flushAll() is strictly serialized (never concurrent Promise.all)
 * 12. Content-hash no-op skip & default debounce >= 1500ms
 * 13. Static architecture & Firestore Rules boundary checks (no Express stroke upload, OCC + getAfter rules, answer_keys/grading untouched)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CorrectionQuestionSummary,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import {
  computePointsBBox,
  hydrateQuestionAnnotation,
  toAnnotationDocId,
} from './correctionWorkspace.js';
import {
  type AtomicCommitResult,
  type CorrectionPersistenceAdapter,
  CorrectionRevisionConflictError,
  persistQuestionAnnotationWithAdapter,
} from './correctionPersistence.js';
import {
  computeQuestionSnapshotHash,
  CorrectionAutosaveManager,
  DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS,
} from './correctionAutosave.js';

function makeStroke(id: string, pointCount: number = 6, maxY: number = 120): InkStroke {
  const points: number[] = [];
  for (let i = 0; i < pointCount; i++) {
    const t = pointCount > 1 ? i / (pointCount - 1) : 0;
    points.push(Math.round((10 + t * 200) * 10) / 10);
    points.push(Math.round((20 + t * (maxY - 20)) * 10) / 10);
    points.push(0.5);
  }
  return {
    id,
    tool: 'pen',
    color: '#1E293B',
    width: 2.5,
    opacity: 1,
    points,
    bbox: computePointsBBox(points),
    createdAtMs: 1700000000000,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * In-memory Firestore transaction simulator enforcing:
 * - Reads strictly before writes
 * - OCC expectedBaseRevision check
 * - Simulated transient transaction retries (like Firestore SDK runTransaction)
 * - Immutable chunks (no overwrite of existing chunk ID)
 * - Active-generation chunk delete protection (mirrors Firestore Rules)
 * - Call counters for listStrokeChunks(), writeStrokeChunk(), deleteStrokeChunk()
 */
class OccFirestoreSimulator {
  workspace: ExamCorrectionWorkspace;
  annotations = new Map<string, QuestionAnnotationDoc>();
  chunks = new Map<string, StrokeChunkDoc>();

  listChunksCalls = 0;
  writeChunkCalls = 0;
  deleteChunkCalls = 0;
  txAttempts = 0;

  failWriteChunkAtCall: number | null = null;
  transientTxContentionRetries = 0;
  failCommitPermanently = false;
  failDeleteChunk = false;

  constructor(workspaceId: string, teacherId: string, examId: string) {
    const now = '2026-03-01T00:00:00.000Z';
    this.workspace = {
      id: workspaceId,
      teacherId,
      examId,
      sessionKey: 'default',
      examTitleSnapshot: 'Đề kiểm tra OCC',
      subjectId: 'sub_1',
      subjectName: 'Vật lý 12',
      sourceQuestionCount: 5,
      sourceQuestionKeys: ['q_1', 'q_2', 'q_3', 'q_4', 'q_5'],
      viewMode: 'focus',
      defaultPaperStyle: 'blank',
      autoExpandEnabled: true,
      palmRejectionEnabled: false,
      zoomLevel: 1,
      questionSummaries: {},
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
  }

  createAdapter(): CorrectionPersistenceAdapter {
    return {
      writeStrokeChunk: async (_wsId, _qDocId, chunkDoc) => {
        const callNum = this.writeChunkCalls++;
        if (this.failWriteChunkAtCall !== null && callNum === this.failWriteChunkAtCall) {
          throw new Error(`Simulated chunk upload error at #${callNum}`);
        }
        if (this.chunks.has(chunkDoc.id)) {
          const err = new Error('Chunk is immutable and cannot be updated') as Error & { code?: string };
          err.code = 'permission-denied';
          throw err;
        }
        const activeAnn = this.annotations.get(chunkDoc.questionDocId);
        if (activeAnn && activeAnn.chunkGeneration === chunkDoc.generation) {
          const err = new Error('Cannot inject chunk into active generation') as Error & { code?: string };
          err.code = 'permission-denied';
          throw err;
        }
        this.chunks.set(chunkDoc.id, structuredClone(chunkDoc));
      },

      commitAnnotationAndSummaryAtomic: async (
        _wsId,
        annotationDoc,
        summary,
        options
      ): Promise<AtomicCommitResult> => {
        const maxRetries = 5;
        let remainingContention = this.transientTxContentionRetries;
        this.transientTxContentionRetries = 0;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
          this.txAttempts += 1;

          // Step 1 & 2: Read annotation & workspace strictly BEFORE writes
          const existingAnn = this.annotations.get(annotationDoc.id)
            ? structuredClone(this.annotations.get(annotationDoc.id)!)
            : null;
          const wsSnapshot = structuredClone(this.workspace);

          if (this.failCommitPermanently) {
            throw new Error('Simulated manifest publish failure');
          }

          if (remainingContention > 0) {
            remainingContention -= 1;
            continue; // Simulate Firestore runTransaction automatic retry
          }

          const currentRevision = existingAnn?.revision ?? 0;
          const previousOverflowChunkCount = existingAnn?.overflowChunkCount ?? 0;

          if (
            options?.expectedBaseRevision !== undefined &&
            currentRevision !== options.expectedBaseRevision
          ) {
            throw new CorrectionRevisionConflictError(options.expectedBaseRevision, currentRevision);
          }

          const nextRevision = currentRevision + 1;

          // Verify boundary chunks exist when overflowChunkCount > 0 (mirrors Rules)
          if (annotationDoc.overflowChunkCount > 0) {
            const firstId = `${annotationDoc.chunkGeneration}_c0000`;
            const lastIdx = String(annotationDoc.overflowChunkCount - 1).padStart(4, '0');
            const lastId = `${annotationDoc.chunkGeneration}_c${lastIdx}`;
            if (!this.chunks.has(firstId) || !this.chunks.has(lastId)) {
              const err = new Error('Missing boundary chunk before manifest publish') as Error & {
                code?: string;
              };
              err.code = 'permission-denied';
              throw err;
            }
          }

          // Commit BOTH annotation and workspace summary atomically
          const committedAnn: QuestionAnnotationDoc = structuredClone({
            ...annotationDoc,
            teacherId: wsSnapshot.teacherId,
            examId: wsSnapshot.examId,
            revision: nextRevision,
          });
          const committedSummary: CorrectionQuestionSummary = {
            strokeCount: summary.strokeCount,
            areaHeightPx: summary.areaHeightPx,
            revision: nextRevision,
            updatedAt: committedAnn.updatedAt,
          };

          this.annotations.set(committedAnn.id, committedAnn);
          this.workspace.questionSummaries[committedAnn.id] = committedSummary;
          this.workspace.lastUpdatedQuestionDocId = committedAnn.id;
          this.workspace.updatedAt = committedAnn.updatedAt;

          return {
            committedRevision: nextRevision,
            previousOverflowChunkCount,
          };
        }

        throw new Error('Transaction exceeded max retries');
      },

      listStrokeChunks: async (_wsId, qDocId) => {
        this.listChunksCalls += 1;
        return Array.from(this.chunks.values())
          .filter((c) => c.questionDocId === qDocId)
          .map((c) => structuredClone(c));
      },

      deleteStrokeChunk: async (_wsId, qDocId, chunkId) => {
        this.deleteChunkCalls += 1;
        if (this.failDeleteChunk) {
          throw new Error(`Simulated chunk delete failure for ${chunkId}`);
        }
        const existingChunk = this.chunks.get(chunkId);
        const activeAnn = this.annotations.get(qDocId);
        if (
          existingChunk &&
          activeAnn &&
          activeAnn.overflowChunkCount > 0 &&
          activeAnn.chunkGeneration === existingChunk.generation
        ) {
          const err = new Error('Active generation chunk cannot be deleted') as Error & {
            code?: string;
          };
          err.code = 'permission-denied';
          throw err;
        }
        this.chunks.delete(chunkId);
      },
    };
  }

  reload(questionKey: string): HydratedQuestionAnnotation | null {
    const qDocId = toAnnotationDocId(questionKey);
    const ann = this.annotations.get(qDocId);
    if (!ann) return null;
    const chunks = Array.from(this.chunks.values()).filter((c) => c.questionDocId === qDocId);
    return hydrateQuestionAnnotation(structuredClone(ann), structuredClone(chunks));
  }
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('Running Phase E.3B Client SDK OCC, Chunking & Spark Optimization Tests...');

  const wsId = 'cw_teacher_a_exam_1_abcdef0123456789';
  const tightPartition = {
    inlineByteLimit: 2400,
    chunkByteLimit: 2200,
    maxInlineStrokes: 4,
    maxStrokesPerChunk: 3,
    maxChunks: 8,
  };

  await test('1. Annotation create + update maintain atomic OCC revision & summary consistency, and inline saves NEVER call listStrokeChunks()', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();
    const qDocId = toAnnotationDocId('q_1');

    // Create (0 -> 1)
    const r1 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_1',
      strokes: [makeStroke('s1')],
      areaHeightPx: 420,
      expectedBaseRevision: 0,
      hadPreviousChunks: false,
    });
    assert.equal(r1.ok, true);
    assert.equal(r1.data?.revision, 1);
    assert.equal(sim.annotations.get(qDocId)?.revision, 1);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.revision, 1);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.strokeCount, 1);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.areaHeightPx, 420);
    assert.equal(sim.workspace.lastUpdatedQuestionDocId, qDocId);
    assert.equal(sim.listChunksCalls, 0, 'Inline create MUST NOT call listStrokeChunks()');

    // Update (1 -> 2)
    const r2 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_1',
      strokes: [makeStroke('s1'), makeStroke('s2')],
      areaHeightPx: 540,
      expectedBaseRevision: 1,
      hadPreviousChunks: false,
    });
    assert.equal(r2.ok, true);
    assert.equal(r2.data?.revision, 2);
    assert.equal(sim.annotations.get(qDocId)?.revision, 2);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.revision, 2);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.strokeCount, 2);
    assert.equal(sim.workspace.questionSummaries[qDocId]?.areaHeightPx, 540);
    assert.equal(sim.listChunksCalls, 0, 'Inline update MUST NOT call listStrokeChunks()');
  });

  await test('2. Transaction retry succeeds transparently on transient contention', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    sim.transientTxContentionRetries = 2;

    const res = await persistQuestionAnnotationWithAdapter(sim.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_retry_tx',
      strokes: [makeStroke('tx_1')],
      expectedBaseRevision: 0,
    });

    assert.equal(res.ok, true);
    assert.equal(res.data?.revision, 1);
    assert.equal(sim.txAttempts, 3, 'Transaction should retry twice and commit on attempt 3');
  });

  await test('3. Stale revision triggers revision_conflict, NEVER overwrites, and rolls back uncommitted chunks', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();
    const qDocId = toAnnotationDocId('q_occ');

    const v1 = Array.from({ length: 8 }, (_, i) => makeStroke(`v1_${i}`, 40, 120 + i * 10));
    const v2 = Array.from({ length: 10 }, (_, i) => makeStroke(`v2_${i}`, 40, 120 + i * 10));
    const staleEdit = Array.from({ length: 9 }, (_, i) => makeStroke(`stale_${i}`, 40, 120 + i * 10));

    const r1 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_occ',
      strokes: v1,
      expectedBaseRevision: 0,
      generationOverride: 'g_occ_rev1',
      partitionOptions: tightPartition,
    });
    assert.equal(r1.ok, true);
    assert.equal(r1.data?.revision, 1);

    const r2 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_occ',
      strokes: v2,
      expectedBaseRevision: 1,
      generationOverride: 'g_occ_rev2',
      partitionOptions: tightPartition,
    });
    assert.equal(r2.ok, true);
    assert.equal(r2.data?.revision, 2);

    // Stale client still thinks base revision is 1
    const conflict = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_occ',
      strokes: staleEdit,
      expectedBaseRevision: 1,
      generationOverride: 'g_occ_stale',
      partitionOptions: tightPartition,
    });

    assert.equal(conflict.ok, false);
    assert.equal(conflict.code, 'revision_conflict');
    assert.equal(conflict.retryable, false);
    assert.deepEqual(conflict.conflictInfo, { expectedRevision: 1, actualRevision: 2 });

    // Authoritative revision 2 and its chunks remain 100% intact; stale chunks rolled back
    assert.equal(sim.annotations.get(qDocId)?.revision, 2);
    assert.equal(sim.annotations.get(qDocId)?.chunkGeneration, 'g_occ_rev2');
    assert.equal(
      Array.from(sim.chunks.values()).some((c) => c.generation === 'g_occ_stale'),
      false,
      'Uncommitted chunks from conflicted save must be rolled back'
    );
    const reloaded = sim.reload('q_occ');
    assert.deepEqual(
      reloaded?.strokes.map((s) => s.id),
      v2.map((s) => s.id)
    );
  });

  await test('4. Concurrent tabs: Tab A saves rev 2; Tab B detects revision_conflict and refuses blind retry overwrite', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();

    // Initial seed at rev 1
    const seedRes = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_tabs',
      strokes: [makeStroke('base_1')],
      expectedBaseRevision: 0,
    });
    assert.equal(seedRes.ok, true);

    let tabARevision = seedRes.data!.revision!;
    let tabBRevision = seedRes.data!.revision!;

    const tabA = new CorrectionAutosaveManager({
      debounceMs: 10,
      executor: async (snap) => {
        const res = await persistQuestionAnnotationWithAdapter(adapter, {
          teacherId: 'teacher_a',
          workspaceId: wsId,
          examId: 'exam_1',
          questionKey: snap.questionKey,
          strokes: snap.strokes,
          expectedBaseRevision: tabARevision,
        });
        if (res.ok && res.data?.revision) tabARevision = res.data.revision;
        return res;
      },
    });

    const tabB = new CorrectionAutosaveManager({
      debounceMs: 10,
      executor: async (snap) => {
        const res = await persistQuestionAnnotationWithAdapter(adapter, {
          teacherId: 'teacher_a',
          workspaceId: wsId,
          examId: 'exam_1',
          questionKey: snap.questionKey,
          strokes: snap.strokes,
          expectedBaseRevision: tabBRevision,
        });
        if (res.ok && res.data?.revision) tabBRevision = res.data.revision;
        return res;
      },
    });

    // Tab A writes and commits rev 2
    tabA.scheduleSave({ questionKey: 'q_tabs', strokes: [makeStroke('base_1'), makeStroke('tabA_new')] });
    const resA = await tabA.flushQuestion('q_tabs');
    assert.equal(resA?.ok, true);
    assert.equal(tabARevision, 2);

    // Tab B edits offline/stale and tries to save based on rev 1
    tabB.scheduleSave({ questionKey: 'q_tabs', strokes: [makeStroke('base_1'), makeStroke('tabB_stale')] });
    const resB = await tabB.flushQuestion('q_tabs');
    assert.equal(resB?.ok, false);
    assert.equal(resB?.code, 'revision_conflict');
    assert.equal(tabB.getQuestionState('q_tabs').status, 'error');
    assert.equal(tabB.getQuestionState('q_tabs').lastErrorCode, 'revision_conflict');

    // Blind retry on Tab B MUST refuse and preserve Tab A's committed work
    const blindRetry = await tabB.retryQuestion('q_tabs');
    assert.equal(blindRetry?.ok, false);
    assert.equal(blindRetry?.code, 'revision_conflict');
    assert.deepEqual(
      sim.reload('q_tabs')?.strokes.map((s) => s.id),
      ['base_1', 'tabA_new']
    );

    tabA.dispose();
    tabB.dispose();
  });

  await test('5. Chunk upload failure midway rolls back new chunks and leaves previous generation intact', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();

    const v1 = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 45, 100 + i * 10));
    const v2 = Array.from({ length: 12 }, (_, i) => makeStroke(`v2_${i}`, 45, 100 + i * 10));

    const r1 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_chunk_fail',
      strokes: v1,
      expectedBaseRevision: 0,
      generationOverride: 'g_cf_rev1',
      partitionOptions: tightPartition,
    });
    assert.equal(r1.ok, true);

    // Fail on the 2nd chunk write of v2
    sim.failWriteChunkAtCall = sim.writeChunkCalls + 1;
    const r2 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_chunk_fail',
      strokes: v2,
      expectedBaseRevision: 1,
      generationOverride: 'g_cf_rev2',
      partitionOptions: tightPartition,
    });
    assert.equal(r2.ok, false);
    assert.equal(r2.retryable, true);
    assert.equal(
      Array.from(sim.chunks.values()).some((c) => c.generation === 'g_cf_rev2'),
      false
    );
    assert.deepEqual(
      sim.reload('q_chunk_fail')?.strokes.map((s) => s.id),
      v1.map((s) => s.id)
    );
  });

  await test('6. Manifest publish failure rolls back newly uploaded chunks and preserves previous generation', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();

    const v1 = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 45, 100 + i * 10));
    const v2 = Array.from({ length: 11 }, (_, i) => makeStroke(`v2_${i}`, 45, 100 + i * 10));

    await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_pub_fail',
      strokes: v1,
      expectedBaseRevision: 0,
      generationOverride: 'g_pf_rev1',
      partitionOptions: tightPartition,
    });

    sim.failCommitPermanently = true;
    const r2 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_pub_fail',
      strokes: v2,
      expectedBaseRevision: 1,
      generationOverride: 'g_pf_rev2',
      partitionOptions: tightPartition,
    });
    assert.equal(r2.ok, false);
    assert.equal(
      Array.from(sim.chunks.values()).every((c) => c.generation === 'g_pf_rev1'),
      true
    );
    assert.deepEqual(
      sim.reload('q_pub_fail')?.strokes.map((s) => s.id),
      v1.map((s) => s.id)
    );
  });

  await test('7. Cleanup failure after publish still reports ok: true with warning and transitions overflow -> inline sweep chunks', async () => {
    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();

    const v1 = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 45, 100 + i * 10));
    const v2 = Array.from({ length: 8 }, (_, i) => makeStroke(`v2_${i}`, 45, 100 + i * 10));

    await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_clean',
      strokes: v1,
      expectedBaseRevision: 0,
      generationOverride: 'g_cl_rev1',
      partitionOptions: tightPartition,
    });

    sim.failDeleteChunk = true;
    const r2 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_clean',
      strokes: v2,
      expectedBaseRevision: 1,
      generationOverride: 'g_cl_rev2',
      partitionOptions: tightPartition,
    });
    assert.equal(r2.ok, true);
    assert.equal(r2.staleCleanupFailed, true);
    assert.ok((r2.warnings?.length || 0) > 0);
    assert.deepEqual(
      sim.reload('q_clean')?.strokes.map((s) => s.id),
      v2.map((s) => s.id)
    );

    // Now erase back to 1 inline stroke -> previousOverflowChunkCount > 0 triggers sweep and cleans ALL old chunks!
    sim.failDeleteChunk = false;
    const listBefore = sim.listChunksCalls;
    const r3 = await persistQuestionAnnotationWithAdapter(adapter, {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: 'q_clean',
      strokes: [makeStroke('v3_inline')],
      expectedBaseRevision: 2,
      partitionOptions: tightPartition,
    });
    assert.equal(r3.ok, true);
    assert.equal(sim.listChunksCalls, listBefore + 1, 'Overflow -> inline transition must sweep old chunks');
    assert.equal(sim.chunks.size, 0, 'All superseded chunks must be deleted');
  });

  await test('8. Spark Optimization: default debounce >= 1500ms, content-hash no-op skip, and strictly serialized flushAll()', async () => {
    assert.equal(DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS >= 1500, true);

    const sim = new OccFirestoreSimulator(wsId, 'teacher_a', 'exam_1');
    const adapter = sim.createAdapter();

    let activeCount = 0;
    let maxConcurrent = 0;
    const executionOrder: string[] = [];

    const manager = new CorrectionAutosaveManager({
      debounceMs: 5000, // Long debounce so only flushAll triggers writes
      executor: async (snap) => {
        activeCount += 1;
        maxConcurrent = Math.max(maxConcurrent, activeCount);
        executionOrder.push(`start:${snap.questionKey}`);
        await delay(15);
        const res = await persistQuestionAnnotationWithAdapter(adapter, {
          teacherId: 'teacher_a',
          workspaceId: wsId,
          examId: 'exam_1',
          questionKey: snap.questionKey,
          strokes: snap.strokes,
        });
        executionOrder.push(`end:${snap.questionKey}`);
        activeCount -= 1;
        return res;
      },
    });

    // Seed q_seeded as already saved -> scheduling identical content MUST be a no-op!
    const seededStroke = makeStroke('seeded_1');
    manager.seedSavedSnapshot({
      questionKey: 'q_seeded',
      strokes: [seededStroke],
      areaHeightPx: 360,
    });
    assert.equal(
      computeQuestionSnapshotHash({ questionKey: 'q_seeded', strokes: [seededStroke], areaHeightPx: 360 }),
      computeQuestionSnapshotHash({ questionKey: 'q_seeded', strokes: [seededStroke], areaHeightPx: 360 })
    );
    manager.scheduleSave({
      questionKey: 'q_seeded',
      strokes: [seededStroke],
      areaHeightPx: 360,
    });
    assert.equal(manager.hasPendingChanges(), false, 'Identical snapshot must be skipped as no-op');

    // Queue 4 distinct questions and call flushAll()
    for (const qk of ['q_1', 'q_2', 'q_3', 'q_4']) {
      manager.scheduleSave({ questionKey: qk, strokes: [makeStroke(`st_${qk}`)], areaHeightPx: 400 });
    }
    await manager.flushAll();

    assert.equal(maxConcurrent, 1, 'flushAll() MUST execute strictly sequentially (maxConcurrent === 1)');
    assert.deepEqual(executionOrder, [
      'start:q_1',
      'end:q_1',
      'start:q_2',
      'end:q_2',
      'start:q_3',
      'end:q_3',
      'start:q_4',
      'end:q_4',
    ]);
    assert.equal(sim.listChunksCalls, 0, '4 inline saves must perform 0 listStrokeChunks calls');
    manager.dispose();
  });

  await test('9. Static architecture & security boundary assertions for Phase E.3B', () => {
    const rootDir = process.cwd();
    const serviceSrc = fs.readFileSync(path.join(rootDir, 'src/services/correctionService.ts'), 'utf-8');
    assert.equal(serviceSrc.includes('runTransaction('), true);
    assert.equal(serviceSrc.includes('createClientFirestoreCorrectionAdapter'), true);
    assert.equal(serviceSrc.includes('/api/correction/'), false, 'Client service must NOT call /api/correction/*');

    const serverSrc = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
    assert.equal(serverSrc.includes('executeAuthoritativeAnnotationSave'), false);
    assert.equal(serverSrc.includes('res.status(410)'), true);

    const rulesSrc = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf-8');
    assert.equal(rulesSrc.includes('isAtomicCorrectionSummarySync'), true);
    assert.equal(rulesSrc.includes('isConsistentSummaryWithPostAnnotation'), true);
    assert.equal(rulesSrc.includes('hasBoundaryStrokeChunks'), true);
    assert.equal(rulesSrc.includes('getAfter('), true);
    // Physical delete on workspace stays false
    const wsBlock = rulesSrc.slice(rulesSrc.indexOf('match /exam_correction_workspaces/{workspaceId}'));
    assert.match(wsBlock, /allow delete: if false;/);
    // Chunks strictly immutable
    const chunkBlock = rulesSrc.slice(rulesSrc.indexOf('match /stroke_chunks/{chunkId}'));
    assert.match(chunkBlock, /allow update: if false;/);
    // Answer keys & grading isolation untouched
    assert.equal(rulesSrc.includes('match /answer_keys/{keyId}'), true);
    assert.equal(rulesSrc.includes('match /exam_answer_keys/{examId}'), true);
    assert.equal(rulesSrc.includes('match /exam_attempts/{attemptId}'), true);
    assert.equal(rulesSrc.includes('match /homework_submissions/{submissionId}'), true);
  });

  console.log(`\nALL PHASE E.3B CLIENT SDK TESTS PASSED! (${passed}/${passed})`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
