import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CorrectionQuestionSummary,
  InkStroke,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import type { AuthContext } from './serverAuthPolicy.js';
import type { CorrectionPersistenceAdapter } from './correctionPersistence.js';
import {
  buildCorrectionWorkspaceId,
  computePointsBBox,
  hydrateQuestionAnnotation,
  MAX_TEXT_ANNOTATION_LENGTH,
  MAX_TOTAL_STROKES_PER_QUESTION,
  toAnnotationDocId,
} from './correctionWorkspace.js';
import {
  authorizeCorrectionWorkspaceWrite,
  executeAuthoritativeAnnotationSave,
  executeAuthoritativeWorkspaceDelete,
  validateChunkGenerationConsistency,
  validateCorrectionAnnotationSaveRequest,
  type WorkspaceOwnershipRecord,
} from './correctionServerPolicy.js';

const teacherA: AuthContext = { uid: 'teacher_a', email: 'ta@school.edu.vn', role: 'teacher' };
const teacherB: AuthContext = { uid: 'teacher_b', email: 'tb@school.edu.vn', role: 'teacher' };
const studentA: AuthContext = { uid: 'student_a', email: 'sa@school.edu.vn', role: 'student' };
const adminUser: AuthContext = { uid: 'admin_1', email: 'admin@school.edu.vn', role: 'admin' };

const WORKSPACE_ID = buildCorrectionWorkspaceId('teacher_a', 'exam_phy_1');
const QUESTION_KEY = 'q_101';
const QUESTION_DOC_ID = toAnnotationDocId(QUESTION_KEY);

const WORKSPACE_DOC: WorkspaceOwnershipRecord = {
  id: WORKSPACE_ID,
  teacherId: 'teacher_a',
  examId: 'exam_phy_1',
};

function makeValidStroke(id: string, overrides: Partial<InkStroke> = {}): InkStroke {
  const points = [20, 30, 0.5, 110, 45, 0.65, 220, 90, 0.45];
  return {
    id,
    tool: 'pen',
    color: '#1D4ED8',
    width: 2.5,
    opacity: 1,
    points,
    bbox: computePointsBBox(points),
    createdAtMs: 1700000000000,
    ...overrides,
  };
}

function makeValidBody(strokes: unknown[] = [makeValidStroke('s_0')]) {
  return {
    examId: 'exam_phy_1',
    questionKey: QUESTION_KEY,
    sourceQuestionId: QUESTION_KEY,
    questionStemFingerprint: 'a1b2c3d4e5f6',
    strokes,
    areaHeightPx: 420,
    minHeightPx: 220,
    paperStyle: 'lined',
  };
}

class InMemoryServerStore {
  annotations = new Map<string, QuestionAnnotationDoc>();
  summaries = new Map<string, CorrectionQuestionSummary>();
  chunks = new Map<string, StrokeChunkDoc>();
  workspaces = new Map<string, WorkspaceOwnershipRecord>([[WORKSPACE_ID, { ...WORKSPACE_DOC }]]);
  deletedPaths: string[] = [];

  createAdapter(): CorrectionPersistenceAdapter {
    return {
      writeStrokeChunk: async (_wsId, _qDocId, chunkDoc) => {
        this.chunks.set(chunkDoc.id, structuredClone(chunkDoc));
      },
      commitAnnotationAndSummaryAtomic: async (_wsId, annDoc, summary) => {
        this.annotations.set(annDoc.id, structuredClone(annDoc));
        this.summaries.set(annDoc.id, structuredClone(summary));
      },
      listStrokeChunks: async (_wsId, qDocId) => {
        return Array.from(this.chunks.values())
          .filter((c) => c.questionDocId === qDocId)
          .map((c) => structuredClone(c));
      },
      deleteStrokeChunk: async (_wsId, _qDocId, chunkId) => {
        this.chunks.delete(chunkId);
      },
    };
  }
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('Running Phase C Security Hardening & Full-Stroke Server Enforcement adversarial tests...');

  // 1. Valid strokes[0] followed by strokes[1] containing unknown/shadow fields (stroke & bbox)
  await test('Rejects valid strokes[0] followed by strokes[1] with unknown shadow field or shadow bbox key', async () => {
    const store = new InMemoryServerStore();

    const withRogueStrokeKey = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody([
        makeValidStroke('s_0'),
        { ...makeValidStroke('s_1'), injectedAdminFlag: true },
      ]),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(withRogueStrokeKey.statusCode, 400);
    assert.equal(withRogueStrokeKey.body.ok, false);
    assert.equal(store.annotations.size, 0);

    const withRogueBboxKey = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody([
        makeValidStroke('s_0'),
        {
          ...makeValidStroke('s_1'),
          bbox: { minX: 20, minY: 30, maxX: 220, maxY: 90, evil: 'shadow' },
        },
      ]),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(withRogueBboxKey.statusCode, 400);
    assert.equal(withRogueBboxKey.body.ok, false);
    assert.equal(store.annotations.size, 0);
  });

  // 2. Valid strokes[0] followed by invalid tool type in strokes[1] and deep later stroke[5]
  await test('Rejects invalid tool type in strokes[1] and deep strokes[5] (overflow range)', async () => {
    const store = new InMemoryServerStore();

    for (const badTool of ['script_inject', 'eraser', 'select', '', 123, null]) {
      const res = await executeAuthoritativeAnnotationSave({
        caller: teacherA,
        workspaceId: WORKSPACE_ID,
        questionDocIdParam: QUESTION_DOC_ID,
        body: makeValidBody([
          makeValidStroke('s_0'),
          { ...makeValidStroke('s_1'), tool: badTool },
        ]),
        serverAdminConfigured: true,
        getWorkspaceDoc: async () => WORKSPACE_DOC,
        adapter: store.createAdapter(),
      });
      assert.equal(res.statusCode, 400, `Expected 400 for tool=${String(badTool)}`);
      assert.equal(res.body.ok, false);
    }

    // Valid strokes[0..4] + poisoned strokes[5] that would otherwise land in an overflow chunk
    const deepArray = [
      makeValidStroke('s_0'),
      makeValidStroke('s_1'),
      makeValidStroke('s_2'),
      makeValidStroke('s_3'),
      makeValidStroke('s_4'),
      { ...makeValidStroke('s_5'), tool: 'xss_payload' },
    ];
    const deepRes = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(deepArray),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
      partitionOptions: { maxInlineStrokes: 2, maxStrokesPerChunk: 2 },
    });
    assert.equal(deepRes.statusCode, 400);
    assert.equal(deepRes.body.ok, false);
    assert.equal(store.chunks.size, 0);
    assert.equal(store.annotations.size, 0);
  });

  // 3. Invalid color, opacity, width, fontSize, text, blendMode in strokes[1+]
  await test('Rejects invalid color, opacity, width, fontSize, text, and blendMode in strokes[1+]', async () => {
    const store = new InMemoryServerStore();
    const mutations: Array<{ label: string; patch: Record<string, unknown> }> = [
      { label: 'non-hex color', patch: { color: 'red' } },
      { label: 'short hex color', patch: { color: '#fff' } },
      { label: 'bad hex digits', patch: { color: '#GGGGGG' } },
      { label: 'opacity too low', patch: { opacity: 0.01 } },
      { label: 'opacity > 1', patch: { opacity: 1.5 } },
      { label: 'width too small', patch: { width: 0.1 } },
      { label: 'width too large', patch: { width: 80 } },
      { label: 'fontSize too small', patch: { tool: 'text', text: 'abc', fontSize: 6 } },
      { label: 'fontSize too large', patch: { tool: 'text', text: 'abc', fontSize: 120 } },
      { label: 'text missing on text tool', patch: { tool: 'text', text: 12345 } },
      { label: 'invalid blendMode', patch: { blendMode: 'xor' } },
    ];

    for (const m of mutations) {
      const res = await executeAuthoritativeAnnotationSave({
        caller: teacherA,
        workspaceId: WORKSPACE_ID,
        questionDocIdParam: QUESTION_DOC_ID,
        body: makeValidBody([
          makeValidStroke('s_0'),
          { ...makeValidStroke('s_1'), ...m.patch },
        ]),
        serverAdminConfigured: true,
        getWorkspaceDoc: async () => WORKSPACE_DOC,
        adapter: store.createAdapter(),
      });
      assert.equal(res.statusCode, 400, `Expected 400 for ${m.label}`);
      assert.equal(res.body.ok, false);
    }
    assert.equal(store.annotations.size, 0);
  });

  // 4. Invalid point coordinates, non-multiple-of-3 points, out-of-range pressure, bad/inverted bbox
  await test('Rejects invalid point coordinates, bad points length, out-of-range pressure, and invalid bbox in strokes[1+]', async () => {
    const store = new InMemoryServerStore();
    const cases: Array<{ label: string; patch: Record<string, unknown> }> = [
      { label: 'X below -2000', patch: { points: [10, 10, 0.5, -5000, 10, 0.5] } },
      { label: 'X above 20000', patch: { points: [10, 10, 0.5, 99999, 10, 0.5] } },
      { label: 'Y above max+2000', patch: { points: [10, 10, 0.5, 10, 50000, 0.5] } },
      { label: 'pressure > 1', patch: { points: [10, 10, 0.5, 20, 20, 1.5] } },
      { label: 'pressure < 0', patch: { points: [10, 10, -0.2] } },
      { label: 'points not divisible by 3', patch: { points: [10, 20, 0.5, 30] } },
      { label: 'empty points', patch: { points: [] } },
      { label: 'inverted bbox minX > maxX', patch: { bbox: { minX: 100, minY: 10, maxX: 50, maxY: 20 } } },
      { label: 'inverted bbox minY > maxY', patch: { bbox: { minX: 10, minY: 100, maxX: 50, maxY: 20 } } },
      { label: 'out-of-bounds bbox maxX', patch: { bbox: { minX: 10, minY: 10, maxX: 50000, maxY: 20 } } },
    ];

    for (const c of cases) {
      const res = await executeAuthoritativeAnnotationSave({
        caller: teacherA,
        workspaceId: WORKSPACE_ID,
        questionDocIdParam: QUESTION_DOC_ID,
        body: makeValidBody([
          makeValidStroke('s_0'),
          { ...makeValidStroke('s_1'), ...c.patch },
        ]),
        serverAdminConfigured: true,
        getWorkspaceDoc: async () => WORKSPACE_DOC,
        adapter: store.createAdapter(),
      });
      assert.equal(res.statusCode, 400, `Expected 400 for ${c.label}`);
      assert.equal(res.body.ok, false);
    }
    assert.equal(store.annotations.size, 0);
  });

  // 5. Non-finite numeric values (NaN, Infinity, -Infinity, JSON-null in numeric positions)
  await test('Rejects NaN, Infinity, -Infinity, and null numeric values in strokes[1+] and request fields', async () => {
    const store = new InMemoryServerStore();
    const nonFiniteCases = [
      { ...makeValidStroke('s_1'), points: [10, 20, 0.5, Number.NaN, 30, 0.5] },
      { ...makeValidStroke('s_1'), points: [10, 20, 0.5, 30, Number.POSITIVE_INFINITY, 0.5] },
      { ...makeValidStroke('s_1'), points: [10, 20, 0.5, 30, 40, Number.NEGATIVE_INFINITY] },
      { ...makeValidStroke('s_1'), points: [10, 20, 0.5, null, 30, 0.5] },
      { ...makeValidStroke('s_1'), width: Number.NaN },
      { ...makeValidStroke('s_1'), opacity: Number.POSITIVE_INFINITY },
      { ...makeValidStroke('s_1'), createdAtMs: Number.NaN },
      { ...makeValidStroke('s_1'), bbox: { minX: 0, minY: 0, maxX: Number.POSITIVE_INFINITY, maxY: 10 } },
    ];

    for (const badStroke of nonFiniteCases) {
      const res = await executeAuthoritativeAnnotationSave({
        caller: teacherA,
        workspaceId: WORKSPACE_ID,
        questionDocIdParam: QUESTION_DOC_ID,
        body: makeValidBody([makeValidStroke('s_0'), badStroke]),
        serverAdminConfigured: true,
        getWorkspaceDoc: async () => WORKSPACE_DOC,
        adapter: store.createAdapter(),
      });
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.ok, false);
    }

    const badAreaHeight = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: { ...makeValidBody(), areaHeightPx: Number.POSITIVE_INFINITY },
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(badAreaHeight.statusCode, 400);
    assert.equal(store.annotations.size, 0);
  });

  // 6. Oversized text annotations (> 2000 chars) in strokes[1+]
  await test('Rejects oversized text annotation (> 2000 chars) in strokes[1]', async () => {
    const store = new InMemoryServerStore();
    const res = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody([
        makeValidStroke('s_0'),
        makeValidStroke('txt_oversized', {
          tool: 'text',
          points: [40, 60, 0.5],
          bbox: { minX: 40, minY: 60, maxX: 240, maxY: 90 },
          text: 'A'.repeat(MAX_TEXT_ANNOTATION_LENGTH + 1),
          fontSize: 18,
        }),
      ]),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.ok, false);
    assert.equal(store.annotations.size, 0);
  });

  // 7. Excessive stroke counts (> 40,000) and excessive chunk counts -> 413 payload_too_large
  await test('Rejects excessive stroke counts (> 40,000) and overflow exceeding max chunks with HTTP 413', async () => {
    const store = new InMemoryServerStore();
    const baseStroke = makeValidStroke('s_repeat');
    const hugeArray = new Array(MAX_TOTAL_STROKES_PER_QUESTION + 1).fill(baseStroke);

    const tooManyRes = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(hugeArray),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(tooManyRes.statusCode, 413);
    assert.equal(tooManyRes.body.code, 'payload_too_large');
    assert.equal(store.annotations.size, 0);

    // Exceeds chunk cap using tight test partition options
    const manyStrokes = Array.from({ length: 10 }, (_, i) => makeValidStroke(`s_${i}`));
    const tooManyChunksRes = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(manyStrokes),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
      partitionOptions: { maxInlineStrokes: 1, maxStrokesPerChunk: 1, maxChunks: 2 },
    });
    assert.equal(tooManyChunksRes.statusCode, 413);
    assert.equal(tooManyChunksRes.body.code, 'payload_too_large');
    assert.equal(store.annotations.size, 0);
  });

  // 8. Forged top-level fields & invalid chunk-generation references
  await test('Rejects forged top-level server fields (teacherId, chunkGeneration, strokeCount) and validates chunk-generation consistency', () => {
    for (const forgedField of [
      { teacherId: 'teacher_b' },
      { chunkGeneration: 'none' },
      { overflowChunkCount: 99 },
      { strokeCount: 1 },
      { inlineByteSizeEstimate: 10 },
      { unknownShadowKey: true },
    ]) {
      const res = validateCorrectionAnnotationSaveRequest({
        workspaceId: WORKSPACE_ID,
        questionDocIdParam: QUESTION_DOC_ID,
        body: { ...makeValidBody(), ...forgedField },
      });
      assert.equal(res.valid, false);
      if (!res.valid) {
        assert.equal(res.statusCode, 400);
      }
    }

    // Mismatched questionDocIdParam vs toAnnotationDocId(questionKey)
    const docMismatch = validateCorrectionAnnotationSaveRequest({
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: toAnnotationDocId('q_other'),
      body: makeValidBody(),
    });
    assert.equal(docMismatch.valid, false);

    // Chunk-generation consistency checker
    const mockParent: QuestionAnnotationDoc = {
      id: QUESTION_DOC_ID,
      workspaceId: WORKSPACE_ID,
      teacherId: 'teacher_a',
      examId: 'exam_phy_1',
      questionKey: QUESTION_KEY,
      sourceQuestionId: QUESTION_KEY,
      areaHeightPx: 420,
      minHeightPx: 220,
      strokes: [makeValidStroke('s_0')],
      overflowChunkCount: 1,
      chunkGeneration: 'none',
      strokeCount: 2,
      inlineByteSizeEstimate: 300,
      totalByteSizeEstimate: 600,
      contentMaxY: 90,
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };
    const mockChunk: StrokeChunkDoc = {
      id: 'g_1_c0000',
      workspaceId: WORKSPACE_ID,
      teacherId: 'teacher_a',
      questionDocId: QUESTION_DOC_ID,
      generation: 'g_1',
      chunkIndex: 0,
      strokes: [makeValidStroke('s_1')],
      strokeCount: 1,
      byteSizeEstimate: 300,
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };
    assert.equal(validateChunkGenerationConsistency(mockParent, [mockChunk]).valid, false);
    assert.equal(
      validateChunkGenerationConsistency({ ...mockParent, chunkGeneration: 'g_other' }, [mockChunk]).valid,
      false
    );
    assert.equal(
      validateChunkGenerationConsistency(
        { ...mockParent, chunkGeneration: 'g_1' },
        [{ ...mockChunk, teacherId: 'teacher_b' }]
      ).valid,
      false
    );
    assert.equal(
      validateChunkGenerationConsistency({ ...mockParent, chunkGeneration: 'g_1' }, [mockChunk]).valid,
      true
    );
  });

  // 9. Authorization: Unauthenticated (401), Student (403), Cross-teacher (403), Exam mismatch (403), Missing workspace (404), Fail-closed (503)
  await test('Enforces auth (401), teacher/admin RBAC (403), cross-teacher isolation (403), exam binding (403), and fail-closed 503', async () => {
    const store = new InMemoryServerStore();

    const unauth = await executeAuthoritativeAnnotationSave({
      caller: null,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(unauth.statusCode, 401);

    const studentAttempt = await executeAuthoritativeAnnotationSave({
      caller: studentA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(studentAttempt.statusCode, 403);

    const crossTeacher = await executeAuthoritativeAnnotationSave({
      caller: teacherB,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(crossTeacher.statusCode, 403);

    const examMismatch = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: { ...makeValidBody(), examId: 'exam_other' },
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(examMismatch.statusCode, 403);

    const missingWs = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => null,
      adapter: store.createAdapter(),
    });
    assert.equal(missingWs.statusCode, 404);

    const failClosed503 = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(),
      serverAdminConfigured: false,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
    });
    assert.equal(failClosed503.statusCode, 503);
    assert.equal(failClosed503.body.reasonCode, 'CORRECTION_SERVER_PERSISTENCE_UNAVAILABLE');
    assert.equal(failClosed503.body.retryable, true);
    assert.equal(store.annotations.size, 0);

    // Direct policy unit check
    assert.equal(
      authorizeCorrectionWorkspaceWrite({
        caller: teacherB,
        workspaceId: WORKSPACE_ID,
        workspaceDoc: WORKSPACE_DOC,
      }).statusCode,
      403
    );
  });

  // 10. Positive end-to-end save (multi-stroke, overflow copy-on-write, atomic commit, admin access, cascade delete)
  await test('Persists valid multi-stroke & overflow chunks atomically for owner teacher and admin, and enforces cascade delete', async () => {
    const store = new InMemoryServerStore();
    const strokes: InkStroke[] = [
      makeValidStroke('pen_0'),
      makeValidStroke('hl_1', { tool: 'highlighter', color: '#FDE047', width: 18, opacity: 0.34, blendMode: 'multiply' }),
      makeValidStroke('arrow_2', { tool: 'arrow', points: [20, 20, 0.5, 160, 120, 0.5], bbox: { minX: 20, minY: 20, maxX: 160, maxY: 120 } }),
      makeValidStroke('txt_3', { tool: 'text', points: [50, 140, 0.5], bbox: { minX: 50, minY: 140, maxX: 250, maxY: 165 }, text: 'Định lý Pitago: $a^2 + b^2 = c^2$', fontSize: 18 }),
      makeValidStroke('rect_4', { tool: 'rect', points: [30, 180, 0.5, 220, 260, 0.5], bbox: { minX: 30, minY: 180, maxX: 220, maxY: 260 } }),
    ];

    const save1 = await executeAuthoritativeAnnotationSave({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(strokes),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
      partitionOptions: { maxInlineStrokes: 2, maxStrokesPerChunk: 2 },
      generationOverride: 'g_srv_rev1',
    });

    assert.equal(save1.statusCode, 200);
    assert.equal(save1.body.ok, true);
    assert.equal(save1.body.data?.strokes.length, 5);
    assert.equal(save1.body.data?.overflowChunkCount, 2);
    assert.equal(save1.body.data?.chunkGeneration, 'g_srv_rev1');
    assert.equal(store.summaries.get(QUESTION_DOC_ID)?.strokeCount, 5);

    const parentDoc = store.annotations.get(QUESTION_DOC_ID)!;
    const chunkList = Array.from(store.chunks.values());
    assert.equal(validateChunkGenerationConsistency(parentDoc, chunkList).valid, true);
    const rehydrated = hydrateQuestionAnnotation(parentDoc, chunkList);
    assert.equal(rehydrated.integrityStatus, 'ok');
    assert.deepEqual(
      rehydrated.strokes.map((s) => s.id),
      ['pen_0', 'hl_1', 'arrow_2', 'txt_3', 'rect_4']
    );

    // Admin can also save into Teacher A's workspace while preserving authoritative workspace.teacherId
    const save2 = await executeAuthoritativeAnnotationSave({
      caller: adminUser,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: QUESTION_DOC_ID,
      body: makeValidBody(strokes.slice(0, 3)),
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: store.createAdapter(),
      partitionOptions: { maxInlineStrokes: 2, maxStrokesPerChunk: 2 },
      generationOverride: 'g_srv_rev2',
    });
    assert.equal(save2.statusCode, 200);
    assert.equal(store.annotations.get(QUESTION_DOC_ID)?.teacherId, 'teacher_a');
    assert.equal(store.annotations.get(QUESTION_DOC_ID)?.chunkGeneration, 'g_srv_rev2');
    // Stale g_srv_rev1 chunks were swept after commit
    assert.equal(
      Array.from(store.chunks.keys()).every((id) => id.startsWith('g_srv_rev2_')),
      true
    );

    // Cascade delete RBAC + execution
    const crossDelete = await executeAuthoritativeWorkspaceDelete({
      caller: teacherB,
      workspaceId: WORKSPACE_ID,
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
    });
    assert.equal(crossDelete.statusCode, 403);

    const ownerDelete = await executeAuthoritativeWorkspaceDelete({
      caller: teacherA,
      workspaceId: WORKSPACE_ID,
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      listAnnotations: async () => Array.from(store.annotations.values()).map((a) => ({ id: a.id })),
      listChunks: async (_ws, qDocId) =>
        Array.from(store.chunks.values())
          .filter((c) => c.questionDocId === qDocId)
          .map((c) => ({ id: c.id })),
      deleteDocByPath: async (relPath) => {
        store.deletedPaths.push(relPath);
        return { ok: true, statusCode: 200 };
      },
    });
    assert.equal(ownerDelete.statusCode, 200);
    assert.equal(ownerDelete.body.ok, true);
    assert.equal(store.deletedPaths.length, 3); // 1 chunk + 1 annotation + 1 workspace
    assert.equal(store.deletedPaths[2], `exam_correction_workspaces/${WORKSPACE_ID}`);
  });

  // 11. Phase E.3B Client SDK OCC boundary & rules regression guard
  await test('Client correctionService uses direct Client SDK OCC transactions (no Express /api/correction upload) and firestore.rules enforces OCC + immutable chunks', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/services/correctionService.ts'),
      'utf-8'
    );
    assert.equal(serviceSrc.includes('/api/correction/workspaces/'), false);
    assert.equal(serviceSrc.includes('runTransaction('), true);
    assert.equal(serviceSrc.includes('createClientFirestoreCorrectionAdapter'), true);

    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    assert.equal(rulesSrc.includes('isValidInkStrokeSample'), true);
    assert.equal(rulesSrc.includes('isAtomicCorrectionSummarySync'), true);
    assert.equal(rulesSrc.includes('hasBoundaryStrokeChunks'), true);

    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
    assert.equal(
      serverSrc.includes("app.post('/api/correction/workspaces/:workspaceId/annotations/:questionDocId'"),
      true
    );
    assert.equal(serverSrc.includes('res.status(410)'), true);
  });

  console.log(`\nALL PHASE C SECURITY HARDENING TESTS PASSED! (${passed}/${passed})`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
