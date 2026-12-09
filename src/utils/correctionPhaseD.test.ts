import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CorrectionQuestionSummary,
  CorrectionViewMode,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import type { AuthContext } from './serverAuthPolicy.js';
import type { CorrectionPersistenceAdapter } from './correctionPersistence.js';
import {
  buildCorrectionWorkspaceId,
  clampSolutionHeight,
  computeContentMaxY,
  CORRECTION_LOGICAL_SHEET_WIDTH,
  DEFAULT_SOLUTION_HEIGHT_PX,
  hydrateQuestionAnnotation,
  MAX_SOLUTION_HEIGHT_PX,
  MIN_SOLUTION_HEIGHT_PX,
  toAnnotationDocId,
} from './correctionWorkspace.js';
import {
  AUTO_EXPAND_BOTTOM_MARGIN_PX,
  AUTO_EXPAND_STEP_PX,
  buildUnifiedQuestionSaveSnapshot,
  computeAutoExpandedHeight,
  computeManualResizeHeight,
  computeSafeMinHeightPx,
  computeStrokeRenderedBottomY,
  isAutoExpandSupportedInViewMode,
  resolveAutoExpandEnabled,
  resolveQuestionAreaHeight,
} from './correctionResizing.js';
import {
  appendSampledPoint,
  clientToLogicalPoint,
  computeHiDpiCanvasMetrics,
  createFreehandStroke,
  createTextAnnotationStroke,
  MAX_CANVAS_BACKING_DIMENSION,
  renderInkScene,
} from './inkEngine.js';
import { InkHistoryManager } from './inkHistory.js';
import { CorrectionAutosaveManager } from './correctionAutosave.js';
import {
  executeAuthoritativeAnnotationSave,
  validateCorrectionAnnotationSaveRequest,
  type WorkspaceOwnershipRecord,
} from './correctionServerPolicy.js';

const teacherA: AuthContext = { uid: 'teacher_a', email: 'ta@school.edu.vn', role: 'teacher' };
const teacherB: AuthContext = { uid: 'teacher_b', email: 'tb@school.edu.vn', role: 'teacher' };
const studentA: AuthContext = { uid: 'student_a', email: 'sa@school.edu.vn', role: 'student' };

const WORKSPACE_ID = buildCorrectionWorkspaceId('teacher_a', 'exam_phase_d');
const WORKSPACE_DOC: WorkspaceOwnershipRecord = {
  id: WORKSPACE_ID,
  teacherId: 'teacher_a',
  examId: 'exam_phase_d',
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makePenStroke(id: string, yStart: number, yEnd: number, width: number = 2.5): InkStroke {
  return createFreehandStroke({
    id,
    tool: 'pen',
    color: '#1D4ED8',
    width,
    points: [60, yStart, 0.5, 220, (yStart + yEnd) / 2, 0.65, 420, yEnd, 0.5],
    createdAtMs: 1700000000000,
  });
}

class InMemoryServerStore {
  annotations = new Map<string, QuestionAnnotationDoc>();
  summaries = new Map<string, CorrectionQuestionSummary>();
  chunks = new Map<string, StrokeChunkDoc>();
  failNextSaves = 0;
  saveDelayMs = 0;
  saveCalls: Array<{
    questionKey: string;
    areaHeightPx: number;
    strokeIds: string[];
  }> = [];

  createAdapter(): CorrectionPersistenceAdapter {
    return {
      writeStrokeChunk: async (_wsId, _qDocId, chunkDoc) => {
        this.chunks.set(chunkDoc.id, structuredClone(chunkDoc));
      },
      commitAnnotationAndSummaryAtomic: async (_wsId, annDoc, summary) => {
        if (this.saveDelayMs > 0) {
          await delay(this.saveDelayMs);
        }
        if (this.failNextSaves > 0) {
          this.failNextSaves -= 1;
          throw new Error('Simulated transient server failure');
        }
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

  async saveViaServerEndpoint(params: {
    caller?: AuthContext | null;
    questionKey: string;
    strokes: InkStroke[];
    areaHeightPx: number;
    minHeightPx?: number;
    partitionOptions?: Parameters<typeof executeAuthoritativeAnnotationSave>[0]['partitionOptions'];
  }) {
    const questionDocId = toAnnotationDocId(params.questionKey);
    this.saveCalls.push({
      questionKey: params.questionKey,
      areaHeightPx: params.areaHeightPx,
      strokeIds: params.strokes.map((s) => s.id),
    });

    return executeAuthoritativeAnnotationSave({
      caller: params.caller === undefined ? teacherA : params.caller,
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: questionDocId,
      body: {
        examId: 'exam_phase_d',
        questionKey: params.questionKey,
        sourceQuestionId: params.questionKey,
        strokes: params.strokes,
        areaHeightPx: params.areaHeightPx,
        minHeightPx: params.minHeightPx ?? computeSafeMinHeightPx(params.areaHeightPx),
      },
      serverAdminConfigured: true,
      getWorkspaceDoc: async () => WORKSPACE_DOC,
      adapter: this.createAdapter(),
      partitionOptions: params.partitionOptions,
    });
  }

  reloadAllAnnotations(): Record<string, HydratedQuestionAnnotation> {
    const byKey: Record<string, HydratedQuestionAnnotation> = {};
    for (const [docId, doc] of this.annotations.entries()) {
      const chunks = Array.from(this.chunks.values()).filter((c) => c.questionDocId === docId);
      const hydrated = hydrateQuestionAnnotation(structuredClone(doc), structuredClone(chunks));
      byKey[hydrated.questionKey] = hydrated;
    }
    return byKey;
  }
}

/**
 * Lightweight stateful workspace harness using the exact production Phase D helpers
 * (`buildUnifiedQuestionSaveSnapshot`, `computeManualResizeHeight`, `computeAutoExpandedHeight`,
 * `CorrectionAutosaveManager`, `InkHistoryManager`, `executeAuthoritativeAnnotationSave`).
 */
class WorkspaceSessionHarness {
  private readonly store: InMemoryServerStore;
  strokesByKey: Record<string, InkStroke[]> = {};
  heightsByKey: Record<string, number> = {};
  annotationsByKey: Record<string, HydratedQuestionAnnotation> = {};
  history = new InkHistoryManager(60);
  autosave: CorrectionAutosaveManager;
  autoExpandEnabled: boolean;
  viewMode: CorrectionViewMode;
  activeQuestionKey: string;

  constructor(
    store: InMemoryServerStore,
    options?: {
      autoExpandEnabled?: boolean;
      viewMode?: CorrectionViewMode;
      activeQuestionKey?: string;
      debounceMs?: number;
    }
  ) {
    this.store = store;
    this.autoExpandEnabled = options?.autoExpandEnabled ?? true;
    this.viewMode = options?.viewMode ?? 'focus';
    this.activeQuestionKey = options?.activeQuestionKey ?? 'q_1';

    this.autosave = new CorrectionAutosaveManager({
      debounceMs: options?.debounceMs ?? 40,
      executor: async (snapshot) => {
        const outcome = await this.store.saveViaServerEndpoint({
          questionKey: snapshot.questionKey,
          strokes: snapshot.strokes,
          areaHeightPx: snapshot.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX,
          minHeightPx: snapshot.minHeightPx,
        });
        return outcome.body;
      },
      onSaved: (qKey, savedDoc) => {
        // Mirror ExamCorrectionWorkspaceView: update persisted metadata WITHOUT clobbering local height/strokes
        this.annotationsByKey[qKey] = savedDoc;
      },
    });
  }

  getHeight(qKey: string): number {
    return resolveQuestionAreaHeight(
      qKey,
      this.heightsByKey,
      this.annotationsByKey[qKey]?.areaHeightPx
    );
  }

  getStrokes(qKey: string): InkStroke[] {
    return this.strokesByKey[qKey] || [];
  }

  private scheduleUnified(qKey: string) {
    const existingAnn = this.annotationsByKey[qKey];
    const snapshot = buildUnifiedQuestionSaveSnapshot({
      questionKey: qKey,
      strokesByKey: this.strokesByKey,
      heightsByKey: this.heightsByKey,
      fallbackHeightPx: existingAnn?.areaHeightPx,
      existingMinHeightPx: existingAnn?.minHeightPx,
    });
    this.autosave.scheduleSave(snapshot);
  }

  commitStrokes(qKey: string, nextStrokes: InkStroke[]) {
    const prev = this.getStrokes(qKey);
    this.history.recordCommit(qKey, prev);
    this.strokesByKey[qKey] = nextStrokes.slice();
    this.scheduleUnified(qKey);
  }

  resizeHeight(qKey: string, nextHeightPx: number, commit: boolean = false) {
    const clamped = clampSolutionHeight(nextHeightPx);
    if (clamped !== this.getHeight(qKey)) {
      this.heightsByKey[qKey] = clamped;
      this.scheduleUnified(qKey);
    }
    if (commit) {
      return this.autosave.flushQuestion(qKey);
    }
    return Promise.resolve(null);
  }

  autoExpandIfNeeded(qKey: string, contentBottomY: number): boolean {
    if (!isAutoExpandSupportedInViewMode(this.viewMode)) return false;
    const current = this.getHeight(qKey);
    const calc = computeAutoExpandedHeight({
      autoExpandEnabled: this.autoExpandEnabled,
      currentHeightPx: current,
      contentBottomY,
    });
    if (!calc.shouldExpand || calc.nextHeightPx <= current) return false;
    this.heightsByKey[qKey] = calc.nextHeightPx;
    this.scheduleUnified(qKey);
    return true;
  }

  undo(qKey: string): boolean {
    const restored = this.history.undo(qKey, this.getStrokes(qKey));
    if (restored === null) return false;
    this.strokesByKey[qKey] = restored;
    this.scheduleUnified(qKey);
    return true;
  }

  redo(qKey: string): boolean {
    const restored = this.history.redo(qKey, this.getStrokes(qKey));
    if (restored === null) return false;
    this.strokesByKey[qKey] = restored;
    this.scheduleUnified(qKey);
    return true;
  }

  async switchQuestion(nextQuestionKey: string) {
    if (this.activeQuestionKey && this.activeQuestionKey !== nextQuestionKey) {
      await this.autosave.flushQuestion(this.activeQuestionKey);
    }
    this.activeQuestionKey = nextQuestionKey;
  }

  reloadFromServer() {
    const reloaded = this.store.reloadAllAnnotations();
    this.annotationsByKey = reloaded;
    this.strokesByKey = {};
    this.heightsByKey = {};
    for (const [qKey, ann] of Object.entries(reloaded)) {
      this.strokesByKey[qKey] = ann.strokes.slice();
      this.heightsByKey[qKey] = clampSolutionHeight(ann.areaHeightPx);
    }
  }
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('Running SmartExam Phase D (Resizing, Auto-Expansion, Stroke Preservation, Concurrency) tests...');

  // =========================================================================
  // SECTION A: MANUAL RESIZING (Tests 1 - 7)
  // =========================================================================

  await test('1. Increase one question height via manual resize drag (including zoom compensation)', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    assert.equal(session.getHeight('q_1'), DEFAULT_SOLUTION_HEIGHT_PX);
    const draggedAt1x = computeManualResizeHeight(DEFAULT_SOLUTION_HEIGHT_PX, 500, 740, 1);
    assert.equal(draggedAt1x, 600);

    await session.resizeHeight('q_1', draggedAt1x, true);
    assert.equal(session.getHeight('q_1'), 600);

    // At 1.5x zoom, dragging 150 screen pixels adds exactly 100 logical pixels
    const draggedAt150Zoom = computeManualResizeHeight(600, 500, 650, 1.5);
    assert.equal(draggedAt150Zoom, 700);
    await session.resizeHeight('q_1', draggedAt150Zoom, true);
    assert.equal(session.getHeight('q_1'), 700);
  });

  await test('2. Decrease one question height via manual resize drag', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    await session.resizeHeight('q_1', 800, true);
    assert.equal(session.getHeight('q_1'), 800);

    const shrunk = computeManualResizeHeight(800, 800, 380, 1);
    assert.equal(shrunk, 380);
    await session.resizeHeight('q_1', shrunk, true);
    assert.equal(session.getHeight('q_1'), 380);
  });

  await test('3. Resize question A without changing question B', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, { viewMode: 'notebook' });

    await session.resizeHeight('q_A', 920, true);
    assert.equal(session.getHeight('q_A'), 920);
    assert.equal(session.getHeight('q_B'), DEFAULT_SOLUTION_HEIGHT_PX);

    await session.resizeHeight('q_B', 260, true);
    assert.equal(session.getHeight('q_A'), 920);
    assert.equal(session.getHeight('q_B'), 260);
  });

  await test('4. Persist and restore independent heights per question across reload', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    await session.resizeHeight('q_1', 640, true);
    await session.resizeHeight('q_2', 1120, true);
    await session.resizeHeight('q_3', 240, true);

    const freshSession = new WorkspaceSessionHarness(store);
    freshSession.reloadFromServer();

    assert.equal(freshSession.getHeight('q_1'), 640);
    assert.equal(freshSession.getHeight('q_2'), 1120);
    assert.equal(freshSession.getHeight('q_3'), 240);
    assert.equal(store.summaries.get(toAnnotationDocId('q_1'))?.areaHeightPx, 640);
    assert.equal(store.summaries.get(toAnnotationDocId('q_2'))?.areaHeightPx, 1120);
    assert.equal(store.summaries.get(toAnnotationDocId('q_3'))?.areaHeightPx, 240);
  });

  await test('5. Enforce minimum height (220 px) on both client clamp and server validation', async () => {
    assert.equal(MIN_SOLUTION_HEIGHT_PX, 220);
    assert.equal(computeManualResizeHeight(360, 500, 100, 1), MIN_SOLUTION_HEIGHT_PX);
    assert.equal(clampSolutionHeight(50), MIN_SOLUTION_HEIGHT_PX);
    assert.equal(clampSolutionHeight(-100), MIN_SOLUTION_HEIGHT_PX);

    const store = new InMemoryServerStore();
    // Server rejects < 220 with HTTP 400
    const badRes = await store.saveViaServerEndpoint({
      questionKey: 'q_min',
      strokes: [],
      areaHeightPx: 219,
      minHeightPx: 219,
    });
    assert.equal(badRes.statusCode, 400);
    assert.equal(badRes.body.ok, false);

    // Server accepts exact 220 px even when shrinking from an older higher minHeightPx
    const okRes = await store.saveViaServerEndpoint({
      questionKey: 'q_min',
      strokes: [],
      areaHeightPx: MIN_SOLUTION_HEIGHT_PX,
      minHeightPx: computeSafeMinHeightPx(MIN_SOLUTION_HEIGHT_PX, 320),
    });
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.data?.areaHeightPx, MIN_SOLUTION_HEIGHT_PX);
  });

  await test('6. Enforce maximum height (12,000 px) on both client clamp and server validation', async () => {
    assert.equal(MAX_SOLUTION_HEIGHT_PX, 12000);
    assert.equal(computeManualResizeHeight(11800, 200, 1200, 1), MAX_SOLUTION_HEIGHT_PX);
    assert.equal(clampSolutionHeight(25000), MAX_SOLUTION_HEIGHT_PX);

    const store = new InMemoryServerStore();
    const badRes = await store.saveViaServerEndpoint({
      questionKey: 'q_max',
      strokes: [],
      areaHeightPx: 12001,
    });
    assert.equal(badRes.statusCode, 400);
    assert.equal(badRes.body.ok, false);

    const okRes = await store.saveViaServerEndpoint({
      questionKey: 'q_max',
      strokes: [],
      areaHeightPx: MAX_SOLUTION_HEIGHT_PX,
    });
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.data?.areaHeightPx, MAX_SOLUTION_HEIGHT_PX);
  });

  await test('7. Verify resize gestures do not create handwriting strokes or trigger canvas tools', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    // Perform multiple drag steps + commit on resize handle
    await session.resizeHeight('q_1', 420, false);
    await session.resizeHeight('q_1', 510, false);
    await session.resizeHeight('q_1', 620, true);

    assert.equal(session.getStrokes('q_1').length, 0);
    assert.equal(session.history.getStatus('q_1').canUndo, false);

    // Verify component isolation: resize handle is rendered outside HandwritingCanvas with pointer event isolation
    const sheetSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/correction/QuestionSolutionSheet.tsx'),
      'utf8'
    );
    assert.match(sheetSrc, /data-resize-handle=/);
    assert.match(sheetSrc, /handleResizePointerDown/);
    assert.match(sheetSrc, /e\.stopPropagation\(\)/);
    assert.match(sheetSrc, /touchAction:\s*'none'/);

    const workspaceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/correction/ExamCorrectionWorkspaceView.tsx'),
      'utf8'
    );
    assert.match(workspaceSrc, /\[data-resize-handle\]/);
  });

  // =========================================================================
  // SECTION B: STROKE PRESERVATION (Tests 8 - 12)
  // =========================================================================

  await test('8. Write strokes near bottom, shrink area, then expand it again', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    await session.resizeHeight('q_1', 1200, true);
    const topStroke = makePenStroke('s_top', 40, 120);
    const bottomStroke = makePenStroke('s_bottom', 1040, 1140);

    session.commitStrokes('q_1', [topStroke, bottomStroke]);
    await session.autosave.flushQuestion('q_1');

    // Shrink far below bottomStroke (down to 260 px)
    await session.resizeHeight('q_1', 260, true);
    assert.equal(session.getHeight('q_1'), 260);
    assert.equal(session.getStrokes('q_1').length, 2);

    // Expand back to 1300 px -> bottomStroke is still present and visible again
    await session.resizeHeight('q_1', 1300, true);
    assert.equal(session.getHeight('q_1'), 1300);
    assert.equal(session.getStrokes('q_1').length, 2);
    assert.ok(computeContentMaxY(session.getStrokes('q_1')) >= 1140);
  });

  await test('9. Verify every stroke ID, points, bbox, and logical coordinates remain strictly unchanged after shrink and re-expand', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    await session.resizeHeight('q_1', 1200, true);
    const topStroke = makePenStroke('s_top', 40, 120);
    const bottomStroke = makePenStroke('s_bottom', 1040, 1140);
    const textBottom = createTextAnnotationStroke({
      id: 'txt_bottom',
      x: 100,
      y: 1110,
      text: 'Đáp số: 42',
      color: '#0F172A',
      fontSize: 18,
      createdAtMs: 1700000000100,
    });
    const originalSnapshot = structuredClone([topStroke, bottomStroke, textBottom]);

    session.commitStrokes('q_1', [topStroke, bottomStroke, textBottom]);
    await session.autosave.flushQuestion('q_1');

    await session.resizeHeight('q_1', 260, true);
    assert.deepEqual(session.getStrokes('q_1'), originalSnapshot);

    await session.resizeHeight('q_1', 1300, true);
    assert.deepEqual(session.getStrokes('q_1'), originalSnapshot);
  });

  await test('10. Strokes hidden outside visible area are preserved after save and reload (inline and overflow chunks)', async () => {
    const store = new InMemoryServerStore();
    const strokes = [
      makePenStroke('s_vis', 30, 80),
      makePenStroke('s_hidden_1', 680, 740),
      makePenStroke('s_hidden_2', 1420, 1510),
      makePenStroke('s_hidden_3', 2890, 2950),
    ];
    const expected = structuredClone(strokes);

    // Save shrunk areaHeightPx=240 while strokes live down to y=2950, forcing overflow chunking
    const saveOutcome = await store.saveViaServerEndpoint({
      questionKey: 'q_hidden',
      strokes,
      areaHeightPx: 240,
      partitionOptions: { maxInlineStrokes: 2, maxStrokesPerChunk: 1 },
    });
    assert.equal(saveOutcome.statusCode, 200);
    assert.equal(saveOutcome.body.ok, true);
    assert.equal(saveOutcome.body.data?.areaHeightPx, 240);
    assert.equal(saveOutcome.body.data?.overflowChunkCount, 2);

    // Reload from server store
    const reloaded = store.reloadAllAnnotations()['q_hidden'];
    assert.ok(reloaded);
    assert.equal(reloaded.areaHeightPx, 240);
    assert.equal(reloaded.integrityStatus, 'ok');
    assert.ok(reloaded.contentMaxY >= 2950);
    assert.deepEqual(reloaded.strokes, expected);
  });

  await test('11. Undo and redo remain valid after resizing (shrink and expand) without resetting height', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    await session.resizeHeight('q_1', 1000, true);
    const s1 = makePenStroke('s_1', 100, 180);
    const s2 = makePenStroke('s_2', 820, 910);

    session.commitStrokes('q_1', [s1]);
    session.commitStrokes('q_1', [s1, s2]);

    // Shrink below s2
    await session.resizeHeight('q_1', 280, true);
    assert.equal(session.getHeight('q_1'), 280);

    // Undo removes s2 while keeping shrunk height 280 and preserving s1
    assert.equal(session.undo('q_1'), true);
    assert.equal(session.getHeight('q_1'), 280);
    assert.deepEqual(session.getStrokes('q_1'), [s1]);

    // Expand back and Redo restores s2 at its exact original coordinates y=820..910
    await session.resizeHeight('q_1', 1050, true);
    assert.equal(session.redo('q_1'), true);
    assert.equal(session.getHeight('q_1'), 1050);
    assert.deepEqual(session.getStrokes('q_1'), [s1, s2]);
  });

  await test('12. Resizing does not change stroke rendering coordinates or HiDPI scale stability', () => {
    const stroke = makePenStroke('s_render', 120, 210, 3);
    const hiddenStroke = makePenStroke('s_deep', 950, 1020, 3);

    // Record exact logical canvas drawing commands emitted by renderInkScene across different areaHeightPx values
    const recordRender = (heightPx: number) => {
      const ops: Array<{ op: string; args: number[] }> = [];
      const mockCtx = {
        save() {},
        restore() {},
        clearRect() {},
        beginPath() {},
        stroke() {},
        fill() {},
        setLineDash() {},
        translate() {},
        moveTo(x: number, y: number) {
          ops.push({ op: 'moveTo', args: [x, y] });
        },
        lineTo(x: number, y: number) {
          ops.push({ op: 'lineTo', args: [x, y] });
        },
        quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
          ops.push({ op: 'quadraticCurveTo', args: [cx, cy, x, y] });
        },
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        strokeStyle: '',
        fillStyle: '',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
      } as unknown as CanvasRenderingContext2D;

      renderInkScene(mockCtx, [stroke, hiddenStroke], CORRECTION_LOGICAL_SHEET_WIDTH, heightPx);
      return ops;
    };

    const opsAt1200 = recordRender(1200);
    const opsAt260 = recordRender(260);
    const opsBackAt1200 = recordRender(1200);

    assert.ok(opsAt1200.length > 0);
    assert.deepEqual(opsAt260, opsAt1200);
    assert.deepEqual(opsBackAt1200, opsAt1200);

    // Verify HiDPI pixel scale remains uniform and safe even up to 12,000 px
    const m360 = computeHiDpiCanvasMetrics(900, 360, 900, 360, 2);
    const m1200 = computeHiDpiCanvasMetrics(900, 1200, 900, 1200, 2);
    assert.equal(m360.scaleY, m1200.scaleY);

    const mMax = computeHiDpiCanvasMetrics(900, MAX_SOLUTION_HEIGHT_PX, 900, MAX_SOLUTION_HEIGHT_PX, 3);
    assert.ok(mMax.pixelHeight <= MAX_CANVAS_BACKING_DIMENSION);
    assert.ok(mMax.pixelWidth <= MAX_CANVAS_BACKING_DIMENSION);
    assert.ok(Math.abs(mMax.scaleX - mMax.scaleY) < 0.01);
  });

  // =========================================================================
  // SECTION C: AUTOMATIC EXPANSION (Tests 13 - 23)
  // =========================================================================

  await test('13. New workspace defaults to automatic expansion ON', () => {
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/services/correctionService.ts'),
      'utf8'
    );
    assert.match(serviceSrc, /autoExpandEnabled:\s*true/);
    assert.equal(resolveAutoExpandEnabled({ autoExpandEnabled: true }), true);
  });

  await test('14. Existing workspace with no autoExpandEnabled preference safely defaults to ON', () => {
    const legacyWorkspace = {
      id: WORKSPACE_ID,
      teacherId: 'teacher_a',
      examId: 'exam_phase_d',
    } as Partial<ExamCorrectionWorkspace>;

    assert.equal(resolveAutoExpandEnabled(legacyWorkspace), true);
    assert.equal(resolveAutoExpandEnabled(null), true);
    assert.equal(resolveAutoExpandEnabled(undefined), true);
    assert.equal(resolveAutoExpandEnabled({ autoExpandEnabled: false }), false);
  });

  await test('15. Handwriting near the bottom triggers vertical expansion', () => {
    const triggerThreshold = DEFAULT_SOLUTION_HEIGHT_PX - AUTO_EXPAND_BOTTOM_MARGIN_PX; // 360 - 96 = 264
    const res = computeAutoExpandedHeight({
      autoExpandEnabled: true,
      currentHeightPx: DEFAULT_SOLUTION_HEIGHT_PX,
      contentBottomY: triggerThreshold + 10,
    });
    assert.equal(res.shouldExpand, true);
    assert.equal(res.nextHeightPx, DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);
    assert.equal(res.addedHeightPx, AUTO_EXPAND_STEP_PX);
    assert.equal(res.atMaxHeight, false);
  });

  await test('16. Handwriting far from bottom does not trigger expansion; non-writing tools never trigger expansion', () => {
    const farRes = computeAutoExpandedHeight({
      autoExpandEnabled: true,
      currentHeightPx: 600,
      contentBottomY: 200,
    });
    assert.equal(farRes.shouldExpand, false);
    assert.equal(farRes.nextHeightPx, 600);
    assert.equal(farRes.addedHeightPx, 0);

    // Verify HandwritingCanvas only triggers auto-expand inside active content-producing paths
    // (freehand/shape/text/move_selection) and returns early when idle/pan/eraser/lasso
    const canvasSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/correction/HandwritingCanvas.tsx'),
      'utf8'
    );
    assert.match(canvasSrc, /if \(mode\.kind === 'idle' \|\| mode\.pointerId !== e\.pointerId\) return;/);
    // Ensure eraser & lasso blocks do not invoke maybeTriggerAutoExpand
    const eraserBlock = canvasSrc.slice(
      canvasSrc.indexOf("if (mode.kind === 'eraser')"),
      canvasSrc.indexOf("if (mode.kind === 'lasso')")
    );
    assert.equal(eraserBlock.includes('maybeTriggerAutoExpand'), false);
    const lassoBlock = canvasSrc.slice(
      canvasSrc.indexOf("if (mode.kind === 'lasso')"),
      canvasSrc.indexOf("if (mode.kind === 'move_selection')")
    );
    assert.equal(lassoBlock.includes('maybeTriggerAutoExpand'), false);
  });

  await test('17. Expansion works while a pointer stroke is active without interrupting stroke or jumping logical coordinates', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store);

    // Simulate active pointer stroke starting at y=180 and dragging down past trigger (264) to y=410
    const points: number[] = [];
    let currentHeight = session.getHeight('q_1'); // 360
    const zoom = 1.25;
    const canvasTop = 100;

    // Sample 1: y = 180 (before trigger)
    const pt1 = clientToLogicalPoint(
      200,
      canvasTop + 180 * zoom,
      { left: 0, top: canvasTop, width: CORRECTION_LOGICAL_SHEET_WIDTH * zoom, height: currentHeight * zoom },
      CORRECTION_LOGICAL_SHEET_WIDTH,
      currentHeight,
      0.55
    );
    appendSampledPoint(points, pt1.x, pt1.y, pt1.pressure);
    assert.equal(session.autoExpandIfNeeded('q_1', pt1.y + 1.25), false);

    // Sample 2: y = 290 (crosses bottom safety margin -> triggers live expansion mid-stroke!)
    const pt2 = clientToLogicalPoint(
      230,
      canvasTop + 290 * zoom,
      { left: 0, top: canvasTop, width: CORRECTION_LOGICAL_SHEET_WIDTH * zoom, height: currentHeight * zoom },
      CORRECTION_LOGICAL_SHEET_WIDTH,
      currentHeight,
      0.6
    );
    appendSampledPoint(points, pt2.x, pt2.y, pt2.pressure);
    assert.equal(session.autoExpandIfNeeded('q_1', pt2.y + 1.25), true);
    const expandedHeight = session.getHeight('q_1');
    assert.equal(expandedHeight, DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);

    // Sample 3: right BEFORE DOM updates (laid-out height still 360, rect.height still 360*zoom) -> ZERO coordinate jump!
    const pt3BeforeLayout = clientToLogicalPoint(
      260,
      canvasTop + 340 * zoom,
      { left: 0, top: canvasTop, width: CORRECTION_LOGICAL_SHEET_WIDTH * zoom, height: currentHeight * zoom },
      CORRECTION_LOGICAL_SHEET_WIDTH,
      currentHeight,
      0.6
    );
    assert.equal(pt3BeforeLayout.y, 340);

    // Sample 4: right AFTER DOM commits expanded height (laid-out height now 580, rect.height 580*zoom) -> ZERO coordinate jump!
    currentHeight = expandedHeight;
    const pt4AfterLayout = clientToLogicalPoint(
      290,
      canvasTop + 410 * zoom,
      { left: 0, top: canvasTop, width: CORRECTION_LOGICAL_SHEET_WIDTH * zoom, height: currentHeight * zoom },
      CORRECTION_LOGICAL_SHEET_WIDTH,
      currentHeight,
      0.6
    );
    assert.equal(pt4AfterLayout.y, 410);
    appendSampledPoint(points, pt3BeforeLayout.x, pt3BeforeLayout.y, pt3BeforeLayout.pressure);
    appendSampledPoint(points, pt4AfterLayout.x, pt4AfterLayout.y, pt4AfterLayout.pressure);

    // Commit the uninterrupted stroke
    const stroke = createFreehandStroke({
      id: 's_live_expand',
      tool: 'pen',
      color: '#1D4ED8',
      width: 2.5,
      points,
    });
    session.commitStrokes('q_1', [stroke]);
    await session.autosave.flushQuestion('q_1');

    assert.equal(stroke.points.length, 12); // all 4 samples preserved continuously
    assert.equal(stroke.bbox.minY, 180);
    assert.equal(stroke.bbox.maxY, 410);
    assert.equal(store.reloadAllAnnotations()['q_1'].areaHeightPx, expandedHeight);
  });

  await test('18. Automatic expansion works in Focus mode', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, {
      viewMode: 'focus',
      autoExpandEnabled: true,
    });
    const expanded = session.autoExpandIfNeeded('q_focus', 310);
    assert.equal(expanded, true);
    assert.equal(session.getHeight('q_focus'), DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);
  });

  await test('19. Automatic expansion works in Continuous Notebook mode without altering sibling questions', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, {
      viewMode: 'notebook',
      autoExpandEnabled: true,
    });
    await session.resizeHeight('q_2', 450, true);

    const expanded = session.autoExpandIfNeeded('q_1', 310);
    assert.equal(expanded, true);
    assert.equal(session.getHeight('q_1'), DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);
    assert.equal(session.getHeight('q_2'), 450);
    assert.equal(session.getHeight('q_3'), DEFAULT_SOLUTION_HEIGHT_PX);
  });

  await test('20. Turning automatic expansion OFF prevents automatic height changes while keeping manual resize & strokes intact', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, { autoExpandEnabled: true });

    const s1 = makePenStroke('s_keep', 80, 160);
    session.commitStrokes('q_1', [s1]);
    await session.resizeHeight('q_1', 500, true);

    // Switch OFF
    session.autoExpandEnabled = false;
    assert.equal(session.getHeight('q_1'), 500);
    assert.deepEqual(session.getStrokes('q_1'), [s1]);

    // Handwriting near bottom must NOT trigger automatic expansion
    assert.equal(session.autoExpandIfNeeded('q_1', 490), false);
    assert.equal(session.getHeight('q_1'), 500);

    // Manual resizing MUST still work when OFF
    await session.resizeHeight('q_1', 720, true);
    assert.equal(session.getHeight('q_1'), 720);
    assert.deepEqual(session.getStrokes('q_1'), [s1]);
  });

  await test('21. Turning automatic expansion back ON restores automatic expansion without losing data', () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, { autoExpandEnabled: false });

    const s1 = makePenStroke('s_existing', 100, 200);
    session.commitStrokes('q_1', [s1]);
    assert.equal(session.autoExpandIfNeeded('q_1', 320), false);
    assert.equal(session.getHeight('q_1'), DEFAULT_SOLUTION_HEIGHT_PX);

    // Switch back ON
    session.autoExpandEnabled = true;
    assert.equal(session.autoExpandIfNeeded('q_1', 320), true);
    assert.equal(session.getHeight('q_1'), DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);
    assert.deepEqual(session.getStrokes('q_1'), [s1]);
  });

  await test('22. Maximum height (12,000 px) prevents further expansion without deleting content', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, { autoExpandEnabled: true });

    await session.resizeHeight('q_1', 11920, true);
    const deepStroke = makePenStroke('s_near_max', 11850, 11960);
    session.commitStrokes('q_1', [deepStroke]);

    // Expands up to exact ceiling 12,000
    assert.equal(session.autoExpandIfNeeded('q_1', computeStrokeRenderedBottomY(deepStroke)), true);
    assert.equal(session.getHeight('q_1'), MAX_SOLUTION_HEIGHT_PX);

    // Further writing near/at 12,000 does NOT exceed max and never deletes strokes
    const evenDeeper = makePenStroke('s_at_max', 11950, 12010);
    session.commitStrokes('q_1', [deepStroke, evenDeeper]);
    assert.equal(session.autoExpandIfNeeded('q_1', computeStrokeRenderedBottomY(evenDeeper)), false);
    assert.equal(session.getHeight('q_1'), MAX_SOLUTION_HEIGHT_PX);
    assert.equal(session.getStrokes('q_1').length, 2);
  });

  await test('23. Automatic expansion is idempotent and never enters a repeated/infinite expansion loop', () => {
    let height = DEFAULT_SOLUTION_HEIGHT_PX; // 360
    let expandCount = 0;

    // Repeated evaluations at the same Y=300 must expand AT MOST ONCE
    for (let i = 0; i < 50; i++) {
      const calc = computeAutoExpandedHeight({
        autoExpandEnabled: true,
        currentHeightPx: height,
        contentBottomY: 300,
      });
      if (calc.shouldExpand) {
        assert.ok(calc.nextHeightPx > height);
        height = calc.nextHeightPx;
        expandCount += 1;
      }
    }
    assert.equal(expandCount, 1);
    assert.equal(height, DEFAULT_SOLUTION_HEIGHT_PX + AUTO_EXPAND_STEP_PX);

    // At max height, 50 repeated evaluations trigger 0 expansions
    let maxExpandCount = 0;
    for (let i = 0; i < 50; i++) {
      const calc = computeAutoExpandedHeight({
        autoExpandEnabled: true,
        currentHeightPx: MAX_SOLUTION_HEIGHT_PX,
        contentBottomY: MAX_SOLUTION_HEIGHT_PX + 50,
      });
      if (calc.shouldExpand) maxExpandCount += 1;
    }
    assert.equal(maxExpandCount, 0);
  });

  // =========================================================================
  // SECTION D: PERSISTENCE & CONCURRENCY (Tests 24 - 30)
  // =========================================================================

  await test('24. Height changes survive full workspace reload', async () => {
    const store = new InMemoryServerStore();
    const session1 = new WorkspaceSessionHarness(store);

    session1.commitStrokes('q_1', [makePenStroke('s_a', 50, 140)]);
    await session1.resizeHeight('q_1', 780, true);

    const session2 = new WorkspaceSessionHarness(store);
    session2.reloadFromServer();
    assert.equal(session2.getHeight('q_1'), 780);
    assert.equal(session2.getStrokes('q_1').length, 1);
    assert.equal(session2.getStrokes('q_1')[0].id, 's_a');
  });

  await test('25. Height changes do not overwrite newer stroke data (interleaved concurrent edits)', async () => {
    const store = new InMemoryServerStore();
    store.saveDelayMs = 45;
    const session = new WorkspaceSessionHarness(store, { debounceMs: 10 });

    const s1 = makePenStroke('s_1', 40, 90);
    const s2 = makePenStroke('s_2', 120, 200);

    // Start saving height=620 while strokes=[s1]
    session.commitStrokes('q_1', [s1]);
    const inFlightFlush = session.resizeHeight('q_1', 620, true);

    // While rev 1 is in flight, user draws newer stroke s2 AND resizes to 740
    await delay(15);
    session.commitStrokes('q_1', [s1, s2]);
    await session.resizeHeight('q_1', 740, false);

    await inFlightFlush;
    await session.autosave.flushQuestion('q_1');

    // Final persisted server record MUST have BOTH s1+s2 AND height=740
    const reloaded = store.reloadAllAnnotations()['q_1'];
    assert.equal(reloaded.areaHeightPx, 740);
    assert.deepEqual(
      reloaded.strokes.map((s) => s.id),
      ['s_1', 's_2']
    );
    // Local UI height was NEVER reverted to 620 when earlier save completed
    assert.equal(session.getHeight('q_1'), 740);
  });

  await test('26. Rapid resize operations are debounced during drag and never cause stale-write regressions', async () => {
    const store = new InMemoryServerStore();
    store.saveDelayMs = 20;
    const session = new WorkspaceSessionHarness(store, { debounceMs: 120 });

    // Simulate 40 rapid drag pixels in quick succession
    for (let px = 365; px <= 560; px += 5) {
      await session.resizeHeight('q_1', px, false);
    }
    // Zero network requests fired during rapid drag
    assert.equal(store.saveCalls.length, 0);

    // Release handle commits final height immediately in 1 request
    await session.resizeHeight('q_1', 560, true);
    assert.equal(store.saveCalls.length, 1);
    assert.equal(store.saveCalls[0].areaHeightPx, 560);
    assert.equal(store.reloadAllAnnotations()['q_1'].areaHeightPx, 560);
  });

  await test('27. Switching questions flushes pending height and stroke changes safely', async () => {
    const store = new InMemoryServerStore();
    const session = new WorkspaceSessionHarness(store, {
      activeQuestionKey: 'q_1',
      debounceMs: 5000, // Long debounce ensures only switchQuestion flush triggers persistence
    });

    session.commitStrokes('q_1', [makePenStroke('s_q1', 40, 120)]);
    await session.resizeHeight('q_1', 690, false);
    assert.equal(store.annotations.size, 0);

    await session.switchQuestion('q_2');
    assert.equal(session.activeQuestionKey, 'q_2');

    const persistedQ1 = store.reloadAllAnnotations()['q_1'];
    assert.ok(persistedQ1);
    assert.equal(persistedQ1.areaHeightPx, 690);
    assert.equal(persistedQ1.strokes.length, 1);
    assert.equal(session.autosave.getQuestionState('q_1').status, 'saved');
  });

  await test('28. Failed requests preserve local unsaved height and strokes without falsely reporting saved', async () => {
    const store = new InMemoryServerStore();
    store.failNextSaves = 1;
    const session = new WorkspaceSessionHarness(store, { debounceMs: 20 });

    const s1 = makePenStroke('s_fail_keep', 60, 180);
    session.commitStrokes('q_1', [s1]);
    await session.resizeHeight('q_1', 840, true);

    const failedState = session.autosave.getQuestionState('q_1');
    assert.equal(failedState.status, 'error');
    assert.equal(session.autosave.hasPendingChanges(), true);
    assert.equal(session.getHeight('q_1'), 840);
    assert.deepEqual(session.getStrokes('q_1'), [s1]);
    assert.equal(store.annotations.size, 0);
  });

  await test('29. Retry after failure successfully persists the latest revision (height and strokes)', async () => {
    const store = new InMemoryServerStore();
    store.failNextSaves = 1;
    const session = new WorkspaceSessionHarness(store, { debounceMs: 20 });

    const s1 = makePenStroke('s_retry', 60, 180);
    session.commitStrokes('q_1', [s1]);
    await session.resizeHeight('q_1', 840, true);
    assert.equal(session.autosave.getQuestionState('q_1').status, 'error');

    // User makes one more height tweak before retrying
    await session.resizeHeight('q_1', 910, false);

    // Retry succeeds and persists the LATEST revision (910 + s1)
    const retryRes = await session.autosave.retryQuestion('q_1');
    assert.equal(retryRes?.ok, true);
    assert.equal(session.autosave.getQuestionState('q_1').status, 'saved');
    assert.equal(session.autosave.hasPendingChanges(), false);

    const reloaded = store.reloadAllAnnotations()['q_1'];
    assert.equal(reloaded.areaHeightPx, 910);
    assert.deepEqual(reloaded.strokes, [s1]);
  });

  await test('30. Annotation height & stroke persistence enforces strict validation and uses direct Client SDK OCC + hardened Firestore Rules', async () => {
    const store = new InMemoryServerStore();

    // Unauthenticated caller rejected (401)
    const unauth = await store.saveViaServerEndpoint({
      caller: null,
      questionKey: 'q_sec',
      strokes: [],
      areaHeightPx: 500,
    });
    assert.equal(unauth.statusCode, 401);

    // Student rejected (403)
    const studentRes = await store.saveViaServerEndpoint({
      caller: studentA,
      questionKey: 'q_sec',
      strokes: [],
      areaHeightPx: 500,
    });
    assert.equal(studentRes.statusCode, 403);

    // Cross-teacher rejected (403)
    const otherTeacherRes = await store.saveViaServerEndpoint({
      caller: teacherB,
      questionKey: 'q_sec',
      strokes: [],
      areaHeightPx: 500,
    });
    assert.equal(otherTeacherRes.statusCode, 403);

    // Unknown/shadow request keys rejected (400)
    const rogueKey = validateCorrectionAnnotationSaveRequest({
      workspaceId: WORKSPACE_ID,
      questionDocIdParam: toAnnotationDocId('q_sec'),
      body: {
        examId: 'exam_phase_d',
        questionKey: 'q_sec',
        strokes: [],
        areaHeightPx: 500,
        bypassDirectWrite: true,
      },
    });
    assert.equal(rogueKey.valid, false);

    // Static architecture verification (Phase E.3B): client service persists via Firestore Client SDK runTransaction + hardened Rules
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/services/correctionService.ts'),
      'utf8'
    );
    assert.equal(serviceSrc.includes('/api/correction/workspaces/'), false);
    assert.equal(serviceSrc.includes('runTransaction('), true);
    assert.equal(serviceSrc.includes('createClientFirestoreCorrectionAdapter'), true);

    // Hardened Firestore Rules OCC, immutable chunks, and physical workspace delete lock remain intact
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const wsBlock = rulesSrc.slice(rulesSrc.indexOf('match /exam_correction_workspaces/{workspaceId}'));
    assert.match(wsBlock, /isAtomicCorrectionSummarySync\(workspaceId\)/);
    assert.match(wsBlock, /allow delete: if false;/);
    const annBlock = rulesSrc.slice(rulesSrc.indexOf('match /question_annotations/{questionDocId}'));
    assert.match(annBlock, /request\.resource\.data\.revision == 1/);
    assert.match(annBlock, /match \/stroke_chunks\/\{chunkId\}[\s\S]*allow update: if false;/);
  });

  console.log(`\nAll ${passed} Phase D tests passed.`);
}

runTests().catch((err) => {
  console.error('Phase D test failure:', err);
  process.exit(1);
});
