import assert from 'node:assert/strict';
import type {
  HydratedQuestionAnnotation,
  InkStroke,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import {
  CORRECTION_LOGICAL_SHEET_WIDTH,
  hydrateQuestionAnnotation,
  toAnnotationDocId,
  validateInkStroke,
} from './correctionWorkspace.js';
import {
  type CorrectionPersistenceAdapter,
  persistQuestionAnnotationWithAdapter,
} from './correctionPersistence.js';
import {
  appendSampledPoint,
  clampZoomLevel,
  clientToLogicalPoint,
  computeHiDpiCanvasMetrics,
  constrainShapeEndPoint,
  createFreehandStroke,
  createShapeStroke,
  createTextAnnotationStroke,
  findStrokesHitByEraser,
  findStrokesInLasso,
  findTopmostStrokeAtPoint,
  measureTextStrokeBBox,
  normalizePointerPressure,
  shouldRejectPalmPointer,
  translateSelectedStrokes,
} from './inkEngine.js';
import { InkHistoryManager } from './inkHistory.js';
import { CorrectionAutosaveManager } from './correctionAutosave.js';

type TestCase = { name: string; fn: () => void | Promise<void> };
const tests: TestCase[] = [];
function test(name: string, fn: () => void | Promise<void>) {
  tests.push({ name, fn });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// PART A: DRAWING ENGINE UNIT TESTS
// ============================================================================

test('Pointer coordinate conversion stays drift-free across zoom, pan, and viewport sizes', () => {
  const logicalW = CORRECTION_LOGICAL_SHEET_WIDTH; // 900
  const logicalH = 360;

  // Baseline desktop 100% zoom, unpanned
  const p1 = clientToLogicalPoint(
    450 + 100,
    180 + 50,
    { left: 100, top: 50, width: 900, height: 360 },
    logicalW,
    logicalH,
    0.7
  );
  assert.equal(p1.x, 450);
  assert.equal(p1.y, 180);

  // Zoomed 200% and panned (-240px left, -120px top)
  const p2 = clientToLogicalPoint(
    900 - 240,
    360 - 120,
    { left: -240, top: -120, width: 1800, height: 720 },
    logicalW,
    logicalH,
    0.7
  );
  assert.equal(p2.x, 450);
  assert.equal(p2.y, 180);

  // Narrow tablet viewport (600px CSS width, 240px CSS height)
  const p3 = clientToLogicalPoint(
    300 + 20,
    120 + 40,
    { left: 20, top: 40, width: 600, height: 240 },
    logicalW,
    logicalH,
    0.5
  );
  assert.equal(p3.x, 450);
  assert.equal(p3.y, 180);

  // Zoom clamping limits
  assert.equal(clampZoomLevel(0.1), 0.5);
  assert.equal(clampZoomLevel(5), 2.5);
  assert.equal(clampZoomLevel(Number.NaN), 1);
});

test('Pressure normalization preserves stylus pressure and provides stable mouse/touch fallback', () => {
  // Real stylus pressure
  assert.equal(normalizePointerPressure({ pressure: 0.72, pointerType: 'pen' }), 0.72);
  // Very light stylus touch clamped to safe minimum
  assert.equal(normalizePointerPressure({ pressure: 0.01, pointerType: 'pen' }), 0.08);
  // Broken stylus reporting 0 falls back safely to 0.5
  assert.equal(normalizePointerPressure({ pressure: 0, pointerType: 'pen' }), 0.5);

  // Mouse / touch fallback never collapses to 0
  assert.equal(normalizePointerPressure({ pressure: 0, pointerType: 'mouse' }), 0.5);
  assert.equal(normalizePointerPressure({ pressure: 0.5, pointerType: 'touch' }), 0.5);
  const slowMouse = normalizePointerPressure({ pressure: 0, pointerType: 'mouse', speedPxPerMs: 0.1 });
  const fastMouse = normalizePointerPressure({ pressure: 0, pointerType: 'mouse', speedPxPerMs: 2.0 });
  assert.ok(slowMouse > fastMouse, 'Faster mouse stroke should taper slightly thinner than slow stroke');
  assert.ok(fastMouse >= 0.42 && slowMouse <= 0.58);
});

test('High-DPI backing-store metrics maintain exact logical-to-device coordinate scale', () => {
  for (const dpr of [1, 1.5, 2, 3]) {
    const m = computeHiDpiCanvasMetrics(900, 360, 900, 360, dpr);
    assert.equal(m.pixelWidth, Math.round(900 * dpr));
    assert.equal(m.pixelHeight, Math.round(360 * dpr));
    assert.ok(Math.abs(m.scaleX - dpr) < 0.01);
    assert.ok(Math.abs(m.scaleY - dpr) < 0.01);
  }
  // Narrow viewport at 2x DPR
  const narrow = computeHiDpiCanvasMetrics(450, 180, 900, 360, 2);
  assert.equal(narrow.pixelWidth, 900);
  assert.equal(narrow.pixelHeight, 360);
  assert.equal(narrow.scaleX, 1);
  assert.equal(narrow.scaleY, 1);
});

test('Palm rejection prefers active stylus and rejects broad palms without locking out touch-only devices', () => {
  const now = 100_000;
  // Never rejects pen or mouse
  assert.equal(
    shouldRejectPalmPointer({
      palmRejectionEnabled: true,
      pointerType: 'pen',
      pointerWidth: 40,
      pointerHeight: 40,
      lastStylusTimestampMs: now - 100,
      nowMs: now,
    }),
    false
  );
  assert.equal(
    shouldRejectPalmPointer({
      palmRejectionEnabled: true,
      pointerType: 'mouse',
      lastStylusTimestampMs: now - 100,
      nowMs: now,
    }),
    false
  );
  // Rejects broad palm contact when enabled
  assert.equal(
    shouldRejectPalmPointer({
      palmRejectionEnabled: true,
      pointerType: 'touch',
      pointerWidth: 34,
      pointerHeight: 28,
      lastStylusTimestampMs: null,
      nowMs: now,
    }),
    true
  );
  // Rejects touch when stylus was actively used recently
  assert.equal(
    shouldRejectPalmPointer({
      palmRejectionEnabled: true,
      pointerType: 'touch',
      pointerWidth: 8,
      pointerHeight: 8,
      lastStylusTimestampMs: now - 1500,
      nowMs: now,
    }),
    true
  );
  // Touch-only device (no stylus seen, normal finger contact) stays usable!
  assert.equal(
    shouldRejectPalmPointer({
      palmRejectionEnabled: true,
      pointerType: 'touch',
      pointerWidth: 10,
      pointerHeight: 10,
      lastStylusTimestampMs: null,
      nowMs: now,
    }),
    false
  );
});

test('Pen, highlighter, shapes, text, and legacy Phase B strokes serialize, validate, and rehydrate cleanly', () => {
  // Legacy Phase B stroke (no optional Phase C fields)
  const legacyStroke: InkStroke = {
    id: 'legacy_pen_1',
    tool: 'pen',
    color: '#1D4ED8',
    width: 2.5,
    opacity: 1,
    points: [10, 10, 0.5, 50, 40, 0.7],
    bbox: { minX: 10, minY: 10, maxX: 50, maxY: 40 },
    createdAtMs: 1700000000000,
  };
  assert.equal(validateInkStroke(legacyStroke).valid, true);

  // Sampled freehand pen & highlighter with multiply blendMode
  const pts: number[] = [];
  assert.equal(appendSampledPoint(pts, 20, 30, 0.5), true);
  assert.equal(appendSampledPoint(pts, 20.2, 30.2, 0.5, 1.2), false); // jitter filtered
  assert.equal(appendSampledPoint(pts, 45, 55, 0.8, 1.2), true);
  const hl = createFreehandStroke({
    tool: 'highlighter',
    color: '#FDE047',
    width: 18,
    points: pts,
  });
  assert.equal(hl.opacity, 0.34);
  assert.equal(hl.blendMode, 'multiply');
  assert.equal(validateInkStroke(hl).valid, true);

  // Geometric shapes + Shift-key constraint
  const snappedLine = constrainShapeEndPoint('line', 100, 100, 200, 110, true);
  assert.equal(snappedLine.y1, 100); // snapped horizontally to 0 deg
  const snappedSquare = constrainShapeEndPoint('rect', 50, 50, 150, 80, true);
  assert.equal(snappedSquare.x1, 150);
  assert.equal(snappedSquare.y1, 150);

  const shapes: InkStroke[] = [
    createShapeStroke({ tool: 'line', color: '#0F172A', width: 2, x0: 10, y0: 20, x1: 110, y1: 20 }),
    createShapeStroke({ tool: 'arrow', color: '#DC2626', width: 2.5, x0: 20, y0: 50, x1: 140, y1: 90 }),
    createShapeStroke({ tool: 'rect', color: '#059669', width: 2, x0: 200, y0: 40, x1: 320, y1: 130 }),
    createShapeStroke({ tool: 'ellipse', color: '#7C3AED', width: 2, x0: 360, y0: 40, x1: 480, y1: 120 }),
  ];
  for (const s of shapes) {
    assert.equal(validateInkStroke(s).valid, true);
  }

  // Multiline text annotation
  const txt = createTextAnnotationStroke({
    x: 60,
    y: 180,
    text: 'Bước 1: Đổi đơn vị\nBước 2: Thay số vào công thức',
    color: '#0F172A',
    fontSize: 18,
  });
  assert.equal(txt.tool, 'text');
  assert.equal(validateInkStroke(txt).valid, true);
  assert.ok(txt.bbox.maxY > txt.bbox.minY + 30);

  // Reject invalid/unknown stroke fields
  const badStroke = { ...txt, injectedSecret: 'nope' } as unknown as InkStroke;
  assert.equal(validateInkStroke(badStroke).valid, false);
  const badFont = { ...txt, fontSize: 120 };
  assert.equal(validateInkStroke(badFont).valid, false);
});

test('Eraser hit-testing removes only swept strokes and never harms neighboring strokes', () => {
  const s1 = createFreehandStroke({
    id: 'pen_left',
    tool: 'pen',
    color: '#0F172A',
    width: 3,
    points: [50, 50, 0.5, 150, 50, 0.5],
  });
  const s2 = createFreehandStroke({
    id: 'pen_right',
    tool: 'pen',
    color: '#1D4ED8',
    width: 3,
    points: [400, 200, 0.5, 500, 200, 0.5],
  });
  const rect = createShapeStroke({
    id: 'rect_mid',
    tool: 'rect',
    color: '#059669',
    width: 2,
    x0: 220,
    y0: 40,
    x1: 300,
    y1: 120,
  });
  const txt = createTextAnnotationStroke({
    id: 'txt_bottom',
    x: 80,
    y: 250,
    text: 'Kết luận',
    color: '#0F172A',
    fontSize: 18,
  });

  const all = [s1, s2, rect, txt];

  // Fast vertical drag crossing s1 only
  const hitS1 = findStrokesHitByEraser(all, 100, 20, 100, 80, 10);
  assert.deepEqual(hitS1, ['pen_left']);

  // Sweep crossing rect top edge
  const hitRect = findStrokesHitByEraser(all, 260, 25, 260, 55, 8);
  assert.deepEqual(hitRect, ['rect_mid']);

  // Sweep hitting text bbox
  const hitText = findStrokesHitByEraser(all, 100, 260, 120, 265, 8);
  assert.deepEqual(hitText, ['txt_bottom']);

  // Unrelated sweep misses everything
  const hitNone = findStrokesHitByEraser(all, 700, 20, 750, 30, 10);
  assert.deepEqual(hitNone, []);
});

test('Lasso selection, click selection, and movement preserve style and metadata accurately', () => {
  const pen = createFreehandStroke({
    id: 's_pen',
    tool: 'pen',
    color: '#DC2626',
    width: 3.5,
    points: [100, 100, 0.6, 140, 120, 0.8],
  });
  const txt = createTextAnnotationStroke({
    id: 's_txt',
    x: 110,
    y: 130,
    text: 'v = s / t',
    color: '#1D4ED8',
    fontSize: 20,
  });
  const farArrow = createShapeStroke({
    id: 's_far',
    tool: 'arrow',
    color: '#0F172A',
    width: 2,
    x0: 600,
    y0: 200,
    x1: 720,
    y1: 240,
  });

  const strokes = [pen, txt, farArrow];

  // Click-select topmost at text location
  const clicked = findTopmostStrokeAtPoint(strokes, 125, 142, 8);
  assert.equal(clicked?.id, 's_txt');

  // Lasso polygon around pen + txt (excluding farArrow)
  const lasso = [80, 80, 260, 80, 260, 180, 80, 180];
  const selectedIds = findStrokesInLasso(strokes, lasso);
  assert.deepEqual(selectedIds.sort(), ['s_pen', 's_txt']);

  // Move selected strokes by (+50, +35)
  const moved = translateSelectedStrokes(strokes, new Set(selectedIds), 50, 35, 1700009999000);
  const movedPen = moved.find((s) => s.id === 's_pen')!;
  const movedTxt = moved.find((s) => s.id === 's_txt')!;
  const untouchedArrow = moved.find((s) => s.id === 's_far')!;

  assert.deepEqual(movedPen.points, [150, 135, 0.6, 190, 155, 0.8]);
  assert.equal(movedPen.color, '#DC2626');
  assert.equal(movedPen.width, 3.5);
  assert.equal(movedPen.updatedAtMs, 1700009999000);

  assert.deepEqual(movedTxt.points, [160, 165, 0.5]);
  assert.equal(movedTxt.text, 'v = s / t');
  assert.equal(movedTxt.fontSize, 20);
  assert.deepEqual(movedTxt.bbox, measureTextStrokeBBox(160, 165, 'v = s / t', 20));

  // Unselected stroke reference untouched
  assert.equal(untouchedArrow, farArrow);
});

test('Per-question Undo/Redo history stays strictly isolated across questions', () => {
  const history = new InkHistoryManager(50);
  const q1s1 = createShapeStroke({ id: 'q1_s1', tool: 'line', color: '#0F172A', width: 2, x0: 0, y0: 0, x1: 50, y1: 50 });
  const q1s2 = createTextAnnotationStroke({ id: 'q1_s2', x: 10, y: 10, text: 'A', color: '#0F172A', fontSize: 18 });
  const q2s1 = createShapeStroke({ id: 'q2_s1', tool: 'rect', color: '#1D4ED8', width: 2, x0: 20, y0: 20, x1: 80, y1: 80 });

  // Q1: [] -> [q1s1] -> [q1s1, q1s2]
  history.recordCommit('q_1', []);
  history.recordCommit('q_1', [q1s1]);

  // Q2: [] -> [q2s1]
  history.recordCommit('q_2', []);

  // Undo Q1 does NOT touch Q2
  const q1Undo1 = history.undo('q_1', [q1s1, q1s2]);
  assert.deepEqual(q1Undo1?.map((s) => s.id), ['q1_s1']);
  assert.equal(history.getStatus('q_2').undoCount, 1);
  assert.equal(history.getStatus('q_2').redoCount, 0);

  // Redo Q1 restores [q1s1, q1s2]
  const q1Redo1 = history.redo('q_1', q1Undo1!);
  assert.deepEqual(q1Redo1?.map((s) => s.id), ['q1_s1', 'q1_s2']);

  // Undo Q2 independently returns []
  const q2Undo = history.undo('q_2', [q2s1]);
  assert.deepEqual(q2Undo, []);
  assert.equal(history.getStatus('q_1').undoCount, 2);
});

// ============================================================================
// PART B: PERSISTENCE & AUTOSAVE CONTROLLER TESTS
// ============================================================================

function createInMemoryAdapter(hooks?: {
  onWriteChunk?: (chunk: StrokeChunkDoc) => Promise<void> | void;
  onCommit?: (ann: QuestionAnnotationDoc) => Promise<void> | void;
}) {
  const annotations = new Map<string, QuestionAnnotationDoc>();
  const chunks = new Map<string, StrokeChunkDoc>();

  const adapter: CorrectionPersistenceAdapter = {
    async writeStrokeChunk(_wsId, questionDocId, chunkDoc) {
      if (hooks?.onWriteChunk) await hooks.onWriteChunk(chunkDoc);
      chunks.set(`${questionDocId}/${chunkDoc.id}`, structuredClone(chunkDoc));
    },
    async commitAnnotationAndSummaryAtomic(_wsId, annotationDoc) {
      if (hooks?.onCommit) await hooks.onCommit(annotationDoc);
      annotations.set(annotationDoc.id, structuredClone(annotationDoc));
    },
    async listStrokeChunks(_wsId, questionDocId) {
      const prefix = `${questionDocId}/`;
      const out: StrokeChunkDoc[] = [];
      for (const [k, v] of chunks.entries()) {
        if (k.startsWith(prefix)) out.push(structuredClone(v));
      }
      return out;
    },
    async deleteStrokeChunk(_wsId, questionDocId, chunkId) {
      chunks.delete(`${questionDocId}/${chunkId}`);
    },
  };

  return {
    adapter,
    reload(questionKey: string): HydratedQuestionAnnotation | null {
      const docId = toAnnotationDocId(questionKey);
      const doc = annotations.get(docId);
      if (!doc) return null;
      const prefix = `${docId}/`;
      const docChunks: StrokeChunkDoc[] = [];
      for (const [k, v] of chunks.entries()) {
        if (k.startsWith(prefix)) docChunks.push(structuredClone(v));
      }
      return hydrateQuestionAnnotation(structuredClone(doc), docChunks);
    },
  };
}

test('Autosave debounces rapid edits and serializes saves with zero concurrent writes per question', async () => {
  const store = createInMemoryAdapter();
  let saveCalls = 0;
  let activeInFlight = 0;
  let maxConcurrentForQ1 = 0;

  let resolveSaved!: () => void;
  const savedPromise = new Promise<void>((resolve) => {
    resolveSaved = resolve;
  });

  const manager = new CorrectionAutosaveManager({
    debounceMs: 35,
    onStateChange: (_key, st) => {
      if (st.status === 'saved') resolveSaved();
    },
    executor: async (snapshot) => {
      saveCalls += 1;
      activeInFlight += 1;
      maxConcurrentForQ1 = Math.max(maxConcurrentForQ1, activeInFlight);
      await delay(25);
      const res = await persistQuestionAnnotationWithAdapter(store.adapter, {
        teacherId: 'teacher_1',
        workspaceId: 'cw_test_1',
        examId: 'exam_1',
        questionKey: snapshot.questionKey,
        strokes: snapshot.strokes,
      });
      activeInFlight -= 1;
      return res;
    },
  });

  // 5 rapid strokes within a single tick should coalesce into 1 debounced save
  const strokes: InkStroke[] = [];
  for (let i = 0; i < 5; i++) {
    strokes.push(
      createShapeStroke({
        id: `rapid_${i}`,
        tool: 'line',
        color: '#0F172A',
        width: 2,
        x0: i * 10,
        y0: 10,
        x1: i * 10 + 40,
        y1: 30,
      })
    );
    manager.scheduleSave({ questionKey: 'q_1', strokes });
  }

  assert.equal(manager.getQuestionState('q_1').status, 'unsaved');
  await savedPromise;

  assert.equal(saveCalls, 1);
  assert.equal(maxConcurrentForQ1, 1);
  assert.equal(manager.getQuestionState('q_1').status, 'saved');
  const reloaded = store.reload('q_1');
  assert.equal(reloaded?.strokes.length, 5);
  manager.dispose();
});

test('Edits arriving during an in-flight save never get overwritten or prematurely marked Saved', async () => {
  const store = createInMemoryAdapter();
  const savedCountsObserved: number[] = [];
  let releaseFirstSave!: () => void;
  let callIndex = 0;

  const manager = new CorrectionAutosaveManager({
    debounceMs: 15,
    executor: async (snapshot) => {
      callIndex += 1;
      if (callIndex === 1) {
        await new Promise<void>((resolve) => {
          releaseFirstSave = resolve;
        });
      }
      savedCountsObserved.push(snapshot.strokes.length);
      return persistQuestionAnnotationWithAdapter(store.adapter, {
        teacherId: 'teacher_1',
        workspaceId: 'cw_test_1',
        examId: 'exam_1',
        questionKey: snapshot.questionKey,
        strokes: snapshot.strokes,
      });
    },
  });

  const s1 = createShapeStroke({ id: 's1', tool: 'line', color: '#0F172A', width: 2, x0: 0, y0: 0, x1: 50, y1: 50 });
  const s2 = createTextAnnotationStroke({ id: 's2', x: 20, y: 80, text: 'Latest edit', color: '#DC2626', fontSize: 18 });

  // Kick off save #1 with [s1]
  manager.scheduleSave({ questionKey: 'q_1', strokes: [s1] });
  const firstFlush = manager.flushQuestion('q_1');

  // While save #1 is in flight, user adds s2
  await delay(10);
  assert.equal(manager.getQuestionState('q_1').status, 'saving');
  manager.scheduleSave({ questionKey: 'q_1', strokes: [s1, s2] });

  // Now release save #1 -> manager MUST automatically follow up with save #2 containing [s1, s2]
  releaseFirstSave();
  await firstFlush;

  assert.deepEqual(savedCountsObserved, [1, 2]);
  assert.equal(manager.getQuestionState('q_1').status, 'saved');
  const reloaded = store.reload('q_1');
  assert.deepEqual(reloaded?.strokes.map((s) => s.id), ['s1', 's2']);
  manager.dispose();
});

test('Switching questions flushes outgoing question with zero cross-question contamination', async () => {
  const store = createInMemoryAdapter();
  const manager = new CorrectionAutosaveManager({
    debounceMs: 500, // long debounce to prove flushQuestion commits immediately
    executor: (snapshot) =>
      persistQuestionAnnotationWithAdapter(store.adapter, {
        teacherId: 'teacher_1',
        workspaceId: 'cw_test_1',
        examId: 'exam_1',
        questionKey: snapshot.questionKey,
        strokes: snapshot.strokes,
      }),
  });

  const q1Stroke = createFreehandStroke({
    id: 'q1_ink',
    tool: 'pen',
    color: '#1D4ED8',
    width: 2.5,
    points: [10, 10, 0.5, 80, 40, 0.6],
  });
  const q2Stroke = createTextAnnotationStroke({
    id: 'q2_text',
    x: 40,
    y: 40,
    text: 'Đáp án phân tích câu 2',
    color: '#059669',
    fontSize: 18,
  });

  // Edit Q1, immediately switch to Q2 (flushing Q1), then edit Q2 and flush Q2
  manager.scheduleSave({ questionKey: 'q_1', strokes: [q1Stroke] });
  await manager.flushQuestion('q_1');

  manager.scheduleSave({ questionKey: 'q_2', strokes: [q2Stroke] });
  await manager.flushQuestion('q_2');

  const r1 = store.reload('q_1');
  const r2 = store.reload('q_2');
  assert.deepEqual(r1?.strokes.map((s) => s.id), ['q1_ink']);
  assert.deepEqual(r2?.strokes.map((s) => s.id), ['q2_text']);
  manager.dispose();
});

test('Failed save never reports Saved, retains unsaved strokes, and recovers cleanly on retry', async () => {
  let failOnce = true;
  const store = createInMemoryAdapter({
    onCommit: () => {
      if (failOnce) {
        failOnce = false;
        throw new Error('Simulated offline network failure');
      }
    },
  });

  const manager = new CorrectionAutosaveManager({
    debounceMs: 10,
    executor: (snapshot) =>
      persistQuestionAnnotationWithAdapter(store.adapter, {
        teacherId: 'teacher_1',
        workspaceId: 'cw_test_1',
        examId: 'exam_1',
        questionKey: snapshot.questionKey,
        strokes: snapshot.strokes,
      }),
  });

  const stroke = createShapeStroke({
    id: 'important_work',
    tool: 'arrow',
    color: '#DC2626',
    width: 3,
    x0: 10,
    y0: 20,
    x1: 200,
    y1: 120,
  });

  manager.scheduleSave({ questionKey: 'q_retry', strokes: [stroke] });
  const firstRes = await manager.flushQuestion('q_retry');
  assert.equal(firstRes?.ok, false);
  assert.equal(manager.getQuestionState('q_retry').status, 'error');
  assert.equal(manager.getAggregateStatus(), 'error');
  assert.equal(store.reload('q_retry'), null);

  // Retry succeeds using retained unsaved local snapshot
  const retryRes = await manager.retryQuestion('q_retry');
  assert.equal(retryRes?.ok, true);
  assert.equal(manager.getQuestionState('q_retry').status, 'saved');
  assert.equal(manager.getAggregateStatus(), 'saved');
  assert.deepEqual(store.reload('q_retry')?.strokes.map((s) => s.id), ['important_work']);
  manager.dispose();
});

test('Reload after interrupted chunked save preserves previous committed revision intact', async () => {
  let failChunkWrite = false;
  const store = createInMemoryAdapter({
    onWriteChunk: () => {
      if (failChunkWrite) throw new Error('Simulated chunk disconnect');
    },
  });

  const baseStroke = createTextAnnotationStroke({
    id: 'committed_rev1',
    x: 20,
    y: 20,
    text: 'Committed v1',
    color: '#0F172A',
    fontSize: 18,
  });

  // Save rev 1 successfully
  const rev1 = await persistQuestionAnnotationWithAdapter(store.adapter, {
    teacherId: 'teacher_1',
    workspaceId: 'cw_test_1',
    examId: 'exam_1',
    questionKey: 'q_interrupt',
    strokes: [baseStroke],
  });
  assert.equal(rev1.ok, true);

  // Interrupt rev 2 mid-chunk write
  failChunkWrite = true;
  const denseStroke = createFreehandStroke({
    id: 'interrupted_rev2',
    tool: 'pen',
    color: '#1D4ED8',
    width: 2.5,
    points: Array.from({ length: 300 }, (_, i) => (i % 3 === 2 ? 0.5 : i)),
  });
  const rev2 = await persistQuestionAnnotationWithAdapter(store.adapter, {
    teacherId: 'teacher_1',
    workspaceId: 'cw_test_1',
    examId: 'exam_1',
    questionKey: 'q_interrupt',
    strokes: [baseStroke, denseStroke],
    partitionOptions: { inlineByteLimit: 250, chunkByteLimit: 10_000 },
  });
  assert.equal(rev2.ok, false);

  // Reloading recovers rev 1 cleanly with integrityStatus === 'ok'
  const reloaded = store.reload('q_interrupt');
  assert.equal(reloaded?.integrityStatus, 'ok');
  assert.deepEqual(reloaded?.strokes.map((s) => s.id), ['committed_rev1']);
});

async function run() {
  console.log('Running Phase C Handwriting Engine & Autosave Tests...');
  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  [PASS] ${t.name}`);
      passed += 1;
    } catch (err) {
      console.error(`  [FAIL] ${t.name}`);
      console.error(err);
      process.exit(1);
    }
  }
  console.log(`\nALL ${passed}/${tests.length} PHASE C HANDWRITING ENGINE & AUTOSAVE TESTS PASSED!`);
}

void run();
