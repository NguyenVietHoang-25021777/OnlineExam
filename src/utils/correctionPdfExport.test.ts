import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Examination, Question, SharedStimulusGroup } from '../types/index.js';
import type {
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
} from '../types/correction.js';
import type { QuestionAutosaveState } from './correctionAutosave.js';
import {
  buildCorrectionWorkspaceId,
  CORRECTION_LOGICAL_SHEET_WIDTH,
  reconcileWorkspaceWithSourceExam,
  toAnnotationDocId,
} from './correctionWorkspace.js';
import {
  createFreehandStroke,
  createShapeStroke,
  createTextAnnotationStroke,
} from './inkEngine.js';
import {
  serializeInkSliceToSvg,
  serializeInkStrokeToSvg,
} from './inkSvgSerializer.js';
import {
  A4_LANDSCAPE_PX_96DPI,
  A4_PORTRAIT_PX_96DPI,
  assessExportIntegrity,
  authorizeCorrectionPdfExport,
  computeEffectiveExportHeight,
  createDefaultPdfExportConfig,
  getA4PageGeometry,
  MAX_EXPORT_WRITING_HEIGHT_PX,
  type MeasuredExportQuestion,
  paginateExportDocument,
  preloadExportAssets,
  prepareExportQuestions,
  sliceWritingAreaForPages,
  validatePdfExportConfig,
} from './correctionPdfExport.js';

function makePen(
  id: string,
  yStart: number,
  yEnd: number,
  options?: { width?: number; pressureVarying?: boolean; xStart?: number; xEnd?: number }
): InkStroke {
  const x0 = options?.xStart ?? 80;
  const x1 = options?.xEnd ?? 420;
  const midX = (x0 + x1) / 2;
  const midY = (yStart + yEnd) / 2;
  const points = options?.pressureVarying
    ? [x0, yStart, 0.25, midX, midY, 0.85, x1, yEnd, 0.35]
    : [x0, yStart, 0.5, midX, midY, 0.5, x1, yEnd, 0.5];

  return createFreehandStroke({
    id,
    tool: 'pen',
    color: '#1D4ED8',
    width: options?.width ?? 2.5,
    points,
    createdAtMs: 1700000000000,
  });
}

function makeMockExam(questionCount: number = 4, stimulusGroups?: SharedStimulusGroup[]): Examination {
  const questions: Question[] = [];
  for (let i = 0; i < questionCount; i++) {
    const num = i + 1;
    const group = stimulusGroups?.find((g) => g.linkedQuestionIds.includes(`q_${num}`));
    questions.push({
      id: `q_${num}`,
      questionText: `Câu hỏi ${num}: Tính động năng $W_d = \\frac{1}{2}mv^2$ với vật khối lượng m_${num}.`,
      content: `Câu hỏi ${num}: Tính động năng $W_d = \\frac{1}{2}mv^2$ với vật khối lượng m_${num}.`,
      subjectId: 'phy_12',
      questionType: 'single_choice',
      type: 'single_choice',
      options: [
        { id: `o_${num}_a`, label: 'A', text: '10 J', content: '10 J', isCorrect: true } as any,
        { id: `o_${num}_b`, label: 'B', text: '20 J', content: '20 J', isCorrect: false } as any,
      ],
      correctAnswer: 'A',
      explanation: 'Secret answer explanation must NEVER leak!',
      difficulty: 'medium',
      points: 0.25,
      createdAt: '2026-01-01T00:00:00.000Z',
      ...(group ? { stimulusGroupId: group.id } : {}),
    } as any);
  }

  return {
    id: 'exam_phase_e',
    teacherId: 'teacher_a',
    title: 'Đề kiểm tra Vật lí 12 — Nhiệt học & Từ trường',
    classIds: ['cls_1'],
    subjectId: 'phy_12',
    subjectName: 'Vật lí 12',
    durationMinutes: 45,
    totalQuestions: questionCount,
    totalPoints: 10,
    status: 'published',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions,
    ...(stimulusGroups ? { stimulusGroups } : {}),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };
}

function makeMockWorkspace(overrides?: Partial<ExamCorrectionWorkspace>): ExamCorrectionWorkspace {
  return {
    id: buildCorrectionWorkspaceId('teacher_a', 'exam_phase_e'),
    teacherId: 'teacher_a',
    examId: 'exam_phase_e',
    sessionKey: 'default',
    examTitleSnapshot: 'Đề kiểm tra Vật lí 12',
    subjectId: 'phy_12',
    subjectName: 'Vật lí 12',
    sourceQuestionCount: 4,
    sourceQuestionKeys: ['q_1', 'q_2', 'q_3', 'q_4'],
    viewMode: 'focus',
    defaultPaperStyle: 'lined',
    autoExpandEnabled: true,
    palmRejectionEnabled: false,
    zoomLevel: 1,
    questionSummaries: {},
    schemaVersion: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

function makeHydratedAnnotation(
  questionKey: string,
  strokes: InkStroke[],
  areaHeightPx: number = 360,
  overrides?: Partial<HydratedQuestionAnnotation>
): HydratedQuestionAnnotation {
  return {
    id: toAnnotationDocId(questionKey),
    workspaceId: buildCorrectionWorkspaceId('teacher_a', 'exam_phase_e'),
    teacherId: 'teacher_a',
    examId: 'exam_phase_e',
    questionKey,
    sourceQuestionId: questionKey,
    areaHeightPx,
    minHeightPx: 220,
    strokes,
    overflowChunkCount: 0,
    chunkGeneration: 'none',
    strokeCount: strokes.length,
    inlineByteSizeEstimate: 1000,
    totalByteSizeEstimate: 1000,
    contentMaxY: strokes.reduce((m, s) => Math.max(m, s.bbox.maxY), 0),
    schemaVersion: 1,
    updatedAt: '2026-01-02T00:00:00.000Z',
    integrityStatus: 'ok',
    ...overrides,
  };
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('Running SmartExam Phase E (Multi-Page Vector PDF Export) automated tests...');

  // =========================================================================
  // SECTION A: SVG SERIALIZER (ALL 7 INK TYPES + 4 PAPER STYLES + LAYERS)
  // =========================================================================

  await test('A1. Serializes all 7 ink types (pen, highlighter, line, arrow, rect, ellipse, text) with exact geometry and styling', () => {
    const penUniform = makePen('st_pen_u', 40, 80, { width: 3, pressureVarying: false });
    const penPressure = makePen('st_pen_p', 90, 140, { width: 3, pressureVarying: true });
    const hl = createFreehandStroke({
      id: 'st_hl',
      tool: 'highlighter',
      color: '#FDE047',
      width: 18,
      opacity: 0.34,
      points: [50, 60, 0.5, 200, 62, 0.5, 340, 60, 0.5],
    });
    const line = createShapeStroke({
      id: 'st_line',
      tool: 'line',
      color: '#0F172A',
      width: 2.5,
      x0: 40,
      y0: 160,
      x1: 300,
      y1: 160,
    });
    const arrow = createShapeStroke({
      id: 'st_arrow',
      tool: 'arrow',
      color: '#DC2626',
      width: 3,
      x0: 60,
      y0: 190,
      x1: 280,
      y1: 220,
    });
    const rect = createShapeStroke({
      id: 'st_rect',
      tool: 'rect',
      color: '#059669',
      width: 2,
      x0: 100,
      y0: 240,
      x1: 260,
      y1: 310,
    });
    const ellipse = createShapeStroke({
      id: 'st_ellipse',
      tool: 'ellipse',
      color: '#7C3AED',
      width: 2,
      x0: 320,
      y0: 240,
      x1: 460,
      y1: 320,
    });
    const text = createTextAnnotationStroke({
      id: 'st_text',
      x: 500,
      y: 120,
      text: 'Định luật bảo toàn\nCơ năng W = Wđ + Wt',
      color: '#0F172A',
      fontSize: 20,
    });

    const allStrokes = [text, penUniform, hl, penPressure, line, arrow, rect, ellipse];
    const snapshotBefore = structuredClone(allStrokes);

    const out = serializeInkSliceToSvg(allStrokes, {
      sliceUid: 'qa_1_s0',
      yStart: 0,
      sliceHeight: 400,
      paperStyle: 'lined',
    });

    assert.equal(out.viewBox, '0 0 900 400');
    assert.equal(out.renderedStrokeCount, allStrokes.length);
    // Original strokes never mutated
    assert.deepEqual(allStrokes, snapshotBefore);

    // Verify all 7 stroke types present with color, width, opacity, coordinates
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_pen_u"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_pen_p"'));
    assert.ok(out.svgMarkup.includes('data-pressure-variable="true"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_hl"'));
    assert.ok(out.svgMarkup.includes('stroke="#FDE047"'));
    assert.ok(out.svgMarkup.includes('stroke-opacity="0.34"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_line"'));
    assert.ok(out.svgMarkup.includes('x1="40" y1="160" x2="300" y2="160"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_arrow"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_rect"'));
    assert.ok(out.svgMarkup.includes('x="100" y="240" width="160" height="70"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_ellipse"'));
    assert.ok(out.svgMarkup.includes('cx="390" cy="280" rx="70" ry="40"'));
    assert.ok(out.svgMarkup.includes('data-stroke-id="st_text"'));
    assert.ok(out.svgMarkup.includes('font-size="20"'));
    assert.ok(out.svgMarkup.includes('Định luật bảo toàn'));
    assert.ok(out.svgMarkup.includes('Cơ năng W = Wđ + Wt'));
    // Second tspan line spacing = 120 + 20 * 1.38 = 147.6
    assert.ok(out.svgMarkup.includes('y="147.6"'));

    // Verify strict 4-layer ordering: paper -> highlighters -> ink-and-shapes -> text
    const idxPaper = out.svgMarkup.indexOf('data-svg-layer="paper"');
    const idxHl = out.svgMarkup.indexOf('data-svg-layer="highlighters"');
    const idxInk = out.svgMarkup.indexOf('data-svg-layer="ink-and-shapes"');
    const idxText = out.svgMarkup.indexOf('data-svg-layer="text"');
    assert.ok(idxPaper > 0 && idxPaper < idxHl && idxHl < idxInk && idxInk < idxText);
    assert.ok(out.svgMarkup.indexOf('st_hl') > idxHl && out.svgMarkup.indexOf('st_hl') < idxInk);
    assert.ok(out.svgMarkup.indexOf('st_text') > idxText);
  });

  await test('A2. Generates unique foreground SVG pattern IDs across slices & supports blank, lined, grid, dot paper styles', () => {
    const styles: PaperBackgroundStyle[] = ['blank', 'lined', 'grid', 'dot'];
    const patternIds = new Set<string>();

    for (const style of styles) {
      const s0 = serializeInkSliceToSvg([], {
        sliceUid: `q1_${style}_s0`,
        yStart: 0,
        sliceHeight: 360,
        paperStyle: style,
      });
      const s1 = serializeInkSliceToSvg([], {
        sliceUid: `q1_${style}_s1`,
        yStart: 360,
        sliceHeight: 360,
        paperStyle: style,
      });

      if (style === 'blank') {
        assert.equal(s0.patternId, null);
        assert.equal(s0.svgMarkup.includes('<pattern'), false);
      } else {
        assert.ok(s0.patternId);
        assert.ok(s1.patternId);
        assert.notEqual(s0.patternId, s1.patternId);
        assert.equal(patternIds.has(s0.patternId!), false);
        assert.equal(patternIds.has(s1.patternId!), false);
        patternIds.add(s0.patternId!);
        patternIds.add(s1.patternId!);
        assert.ok(s0.svgMarkup.includes(`patternUnits="userSpaceOnUse"`));
        assert.ok(s0.svgMarkup.includes(`fill="url(#${s0.patternId})"`));
      }
    }

    // Verify single-point pen dot renders cleanly as circle
    const dotStroke = createFreehandStroke({
      id: 'st_dot',
      tool: 'pen',
      color: '#0F172A',
      width: 4,
      points: [125, 250, 0.5],
    });
    const dotSvg = serializeInkStrokeToSvg(dotStroke);
    assert.ok(dotSvg.includes('<circle'));
    assert.ok(dotSvg.includes('cx="125" cy="250"'));
  });

  // =========================================================================
  // SECTION B: HIDDEN-STROKE PRESERVATION (INCLUDING > 12,000 PX VALID STROKES)
  // =========================================================================

  await test('B1. Hidden strokes at y=1140 below areaHeightPx=260 are preserved in export without mutating saved areaHeightPx or strokes', () => {
    const topStroke = makePen('s_top', 40, 120);
    const hiddenStroke = makePen('s_hidden', 1050, 1140);
    const strokes = [topStroke, hiddenStroke];
    const originalStrokesClone = structuredClone(strokes);

    const ann = makeHydratedAnnotation('q_1', strokes, 260);
    const originalAnnClone = structuredClone(ann);

    const heightRes = computeEffectiveExportHeight(260, strokes);
    assert.equal(heightRes.valid, true);
    assert.equal(heightRes.visibleAreaHeightPx, 260);
    assert.equal(heightRes.hasHiddenStrokesBelow, true);
    assert.ok(heightRes.effectiveExportHeightPx >= 1140 + 28);

    // Zero mutation of strokes or persisted annotation
    assert.deepEqual(strokes, originalStrokesClone);
    assert.equal(ann.areaHeightPx, 260);
    assert.deepEqual(ann, originalAnnClone);
  });

  await test('B2. Valid hidden strokes beyond interactive 12,000 px (e.g. y=12,650) are exported without truncation; invalid out-of-range strokes are rejected', () => {
    const deepValidStroke = makePen('s_deep_12650', 12400, 12650);
    const resValid = computeEffectiveExportHeight(12000, [deepValidStroke]);
    assert.equal(resValid.valid, true);
    assert.equal(resValid.hasHiddenStrokesBelow, true);
    assert.ok(resValid.effectiveExportHeightPx >= 12650 + 28);
    assert.ok(resValid.effectiveExportHeightPx <= MAX_EXPORT_WRITING_HEIGHT_PX);

    // Stroke exceeding validator ceiling (> 14,000 px) is rejected rather than silently clipped
    const invalidStroke: InkStroke = {
      ...makePen('s_corrupt', 100, 200),
      points: [50, 14500, 0.5, 100, 14800, 0.5],
      bbox: { minX: 50, minY: 14500, maxX: 100, maxY: 14800 },
    };
    const resInvalid = computeEffectiveExportHeight(360, [invalidStroke]);
    assert.equal(resInvalid.valid, false);
    assert.ok(resInvalid.error);
  });

  // =========================================================================
  // SECTION C: PAGINATION & A4 GEOMETRY (PORTRAIT & LANDSCAPE)
  // =========================================================================

  await test('C1. A4 Portrait & Landscape geometry at 96 DPI and multiple short questions pack onto one page cleanly', () => {
    const portrait = getA4PageGeometry('portrait', true);
    assert.equal(portrait.pageWidthPx, A4_PORTRAIT_PX_96DPI.width);
    assert.equal(portrait.pageHeightPx, A4_PORTRAIT_PX_96DPI.height);
    assert.equal(portrait.pageWidthMm, 210);
    assert.equal(portrait.pageHeightMm, 297);
    assert.ok(portrait.usableContentHeightPx > 900 && portrait.usableContentHeightPx < 1050);

    const landscape = getA4PageGeometry('landscape', false);
    assert.equal(landscape.pageWidthPx, A4_LANDSCAPE_PX_96DPI.width);
    assert.equal(landscape.pageHeightPx, A4_LANDSCAPE_PX_96DPI.height);
    assert.equal(landscape.footerReservedPx, 0);
    assert.equal(landscape.inkPrintWidthPx, CORRECTION_LOGICAL_SHEET_WIDTH);
    assert.equal(landscape.inkPrintScale, 1);

    const exam = makeMockExam(3);
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, makeMockWorkspace());
    const config = createDefaultPdfExportConfig(exam.title, ['q_1', 'q_2', 'q_3']);
    const prepared = prepareExportQuestions({
      reconciledItems: reconciled.items,
      config,
      strokesByKey: {},
      heightsByKey: { q_1: 220, q_2: 220, q_3: 220 },
      annotationsByKey: {},
      defaultPaperStyle: 'blank',
    });

    const measured: MeasuredExportQuestion[] = prepared.map((pq) => ({
      prepared: pq,
      stimulusHeightPx: 0,
      compactStimulusRefHeightPx: 0,
      questionStemHeightPx: 60,
      questionDiagramsHeightPx: 0,
      questionOptionsHeightPx: 50,
    }));

    const doc = paginateExportDocument({
      geometry: portrait,
      config,
      documentHeaderHeightPx: 54,
      measuredQuestions: measured,
    });

    // At least 2 short questions pack onto Page 1; zero blank pages; exact numbering
    assert.ok(doc.totalPages >= 1 && doc.totalPages <= 2);
    const page1Questions = new Set(
      doc.pages[0].blocks
        .filter((b): b is Extract<typeof b, { questionKey: string }> => 'questionKey' in b)
        .map((b) => b.questionKey)
    );
    assert.ok(page1Questions.size >= 2, 'Expected multiple short questions on Page 1');

    // Verify exact question order preserved & zero empty pages
    const seenOrder: string[] = [];
    for (let i = 0; i < doc.pages.length; i++) {
      const p = doc.pages[i];
      assert.ok(p.blocks.length > 0, `Page ${i + 1} must not be empty`);
      assert.equal(p.pageNumber, i + 1);
      assert.equal(p.totalPages, doc.totalPages);
      for (const b of p.blocks) {
        if (b.kind === 'question_stem_group') seenOrder.push(b.questionKey);
      }
    }
    assert.deepEqual(seenOrder, ['q_1', 'q_2', 'q_3']);
  });

  await test('C2. Avoids orphaned question headings and safely constrains oversized non-splittable diagrams', () => {
    const portrait = getA4PageGeometry('portrait', true);
    const exam = makeMockExam(2);
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, makeMockWorkspace());
    const config = createDefaultPdfExportConfig(exam.title, ['q_1', 'q_2']);
    const prepared = prepareExportQuestions({
      reconciledItems: reconciled.items,
      config,
      strokesByKey: {},
      heightsByKey: { q_1: 360, q_2: 360 },
      annotationsByKey: {},
      defaultPaperStyle: 'blank',
    });

    const measured: MeasuredExportQuestion[] = [
      {
        prepared: prepared[0],
        stimulusHeightPx: 0,
        compactStimulusRefHeightPx: 0,
        questionStemHeightPx: 500,
        questionDiagramsHeightPx: 0,
        questionOptionsHeightPx: 100,
      },
      {
        prepared: prepared[1],
        stimulusHeightPx: 0,
        compactStimulusRefHeightPx: 0,
        questionStemHeightPx: 90,
        // Oversized diagram taller than entire usable page height
        questionDiagramsHeightPx: portrait.usableContentHeightPx + 300,
        questionOptionsHeightPx: 60,
      },
    ];

    const doc = paginateExportDocument({
      geometry: portrait,
      config,
      documentHeaderHeightPx: 50,
      measuredQuestions: measured,
    });

    // Q2 stem should NOT be stranded at the bottom of Page 1 without room
    const page1HasQ2 = doc.pages[0].blocks.some(
      (b) => 'questionKey' in b && b.questionKey === 'q_2'
    );
    assert.equal(page1HasQ2, false);

    // Oversized diagram is constrained to usableContentHeightPx without looping or empty pages
    const diagBlock = doc.pages
      .flatMap((p) => p.blocks)
      .find((b) => b.kind === 'question_diagrams');
    assert.ok(diagBlock && diagBlock.kind === 'question_diagrams');
    assert.equal(diagBlock.constrainedMaxHeightPx, portrait.usableContentHeightPx);
    assert.ok(doc.pages.every((p) => p.blocks.length > 0));
  });

  // =========================================================================
  // SECTION D: TALL WRITING-AREA SPLITTING (2k, 6k, 12k, >12k + BOUNDARY STROKES)
  // =========================================================================

  await test('D1. Splits tall writing areas (2,000 / 6,000 / 12,000 / 13,200 px) cleanly with strict forward progress', () => {
    const portrait = getA4PageGeometry('portrait', true);
    for (const heightPx of [2000, 6000, 12000, 13200]) {
      const strokes = [
        makePen(`s_start_${heightPx}`, 60, 160),
        makePen(`s_mid_${heightPx}`, Math.floor(heightPx / 2), Math.floor(heightPx / 2) + 90),
        makePen(`s_end_${heightPx}`, heightPx - 120, heightPx - 40),
      ];
      const slices = sliceWritingAreaForPages({
        questionDocId: `qa_${heightPx}`,
        strokes,
        effectiveExportHeightPx: heightPx,
        printScale: portrait.inkPrintScale,
        firstPageAvailablePrintHeightPx: 600,
        continuationPageAvailablePrintHeightPx: portrait.usableContentHeightPx,
      });

      assert.ok(slices.length >= 2, `Expected multiple slices for height ${heightPx}`);
      assert.equal(slices[0].yStart, 0);
      assert.equal(slices[0].isContinuation, false);
      assert.ok(
        slices[slices.length - 1].yEnd >= heightPx - 64 &&
          slices[slices.length - 1].yEnd <= heightPx,
        `Final slice yEnd (${slices[slices.length - 1].yEnd}) should cover full content up to ${heightPx} without blank sliver`
      );

      for (let i = 0; i < slices.length; i++) {
        assert.ok(slices[i].sliceHeight > 0);
        if (i > 0) {
          assert.equal(slices[i].isContinuation, true);
          assert.equal(slices[i].yStart, slices[i - 1].yEnd);
        }
      }
      // Deep end stroke must appear in final slice
      assert.ok(
        slices[slices.length - 1].strokes.some((s) => s.id === `s_end_${heightPx}`),
        `End stroke missing for height ${heightPx}`
      );
    }
  });

  await test('D2. Whitespace-gap heuristic avoids slicing through strokes when a clean gap exists, and boundary-crossing strokes clip cleanly across both SVG slices without mutating coordinates', () => {
    // Part 1: Clean gap exists between line 1 (y=100..260) and line 2 (y=320..480)
    // Tentative cut at y=360 should snap cleanly into the gap (~290) instead of slicing line 2!
    const line1 = makePen('line_1', 100, 260);
    const line2 = makePen('line_2', 320, 480);
    const gapSlices = sliceWritingAreaForPages({
      questionDocId: 'qa_gap',
      strokes: [line1, line2],
      effectiveExportHeightPx: 700,
      printScale: 1,
      firstPageAvailablePrintHeightPx: 360,
      continuationPageAvailablePrintHeightPx: 500,
    });
    assert.equal(gapSlices.length, 2);
    assert.equal(gapSlices[0].snappedToGap, true);
    assert.ok(gapSlices[0].yEnd > 260 && gapSlices[0].yEnd < 320);
    assert.deepEqual(gapSlices[0].strokes.map((s) => s.id), ['line_1']);
    assert.deepEqual(gapSlices[1].strokes.map((s) => s.id), ['line_2']);

    // Part 2: Tall continuous stroke spans y=50..950 (cannot fit in look-back gap -> forced boundary cut at y=400)
    const crossingStroke = makePen('s_cross', 50, 950);
    const originalCopy = structuredClone(crossingStroke);
    const forcedSlices = sliceWritingAreaForPages({
      questionDocId: 'qa_cross',
      strokes: [crossingStroke],
      effectiveExportHeightPx: 1000,
      printScale: 1,
      firstPageAvailablePrintHeightPx: 400,
      continuationPageAvailablePrintHeightPx: 700,
    });

    assert.equal(forcedSlices.length, 2);
    assert.equal(forcedSlices[0].yStart, 0);
    assert.equal(forcedSlices[0].yEnd, 400);
    assert.equal(forcedSlices[1].yStart, 400);
    assert.equal(forcedSlices[1].yEnd, 1000);

    // Same unmodified stroke object appears in both slices with exact original coordinates
    assert.equal(forcedSlices[0].strokes.length, 1);
    assert.equal(forcedSlices[1].strokes.length, 1);
    assert.deepEqual(crossingStroke, originalCopy);

    const svg1 = serializeInkSliceToSvg(forcedSlices[0].strokes, {
      sliceUid: forcedSlices[0].sliceUid,
      yStart: forcedSlices[0].yStart,
      sliceHeight: forcedSlices[0].sliceHeight,
      paperStyle: 'blank',
    });
    const svg2 = serializeInkSliceToSvg(forcedSlices[1].strokes, {
      sliceUid: forcedSlices[1].sliceUid,
      yStart: forcedSlices[1].yStart,
      sliceHeight: forcedSlices[1].sliceHeight,
      paperStyle: 'blank',
    });
    assert.equal(svg1.viewBox, '0 0 900 400');
    assert.equal(svg2.viewBox, '0 400 900 600');
    assert.ok(svg1.svgMarkup.includes('data-stroke-id="s_cross"'));
    assert.ok(svg2.svgMarkup.includes('data-stroke-id="s_cross"'));
    // Original coordinates M 80 50 ... L 420 950 preserved identically in both SVG viewports
    assert.ok(svg1.svgMarkup.includes('M 80 50'));
    assert.ok(svg2.svgMarkup.includes('M 80 50'));
    assert.ok(svg2.svgMarkup.includes('L 420 950'));
  });

  // =========================================================================
  // SECTION E: SHARED-STIMULUS FILTERING & RECOMPUTATION
  // =========================================================================

  await test('E1. Recomputes shared-stimulus visibility across full, first-only, second-only, non-contiguous, and multi-group selections', () => {
    const stimA: SharedStimulusGroup = {
      id: 'stim_A',
      title: 'Thí nghiệm nhiệt dung riêng',
      content: 'Cho nhiệt lượng $Q = mc\\Delta T$.',
      linkedQuestionIds: ['q_1', 'q_2', 'q_3'],
    };
    const stimB: SharedStimulusGroup = {
      id: 'stim_B',
      title: 'Mạch điện xoay chiều',
      content: 'Cho điện áp $u = U_0\\cos(\\omega t)$.',
      linkedQuestionIds: ['q_5', 'q_6'],
    };

    const exam = makeMockExam(6, [stimA, stimB]);
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, makeMockWorkspace());

    const runWithSelection = (keys: string[], scope: 'all' | 'selected' = 'selected') =>
      prepareExportQuestions({
        reconciledItems: reconciled.items,
        config: {
          ...createDefaultPdfExportConfig(exam.title, keys),
          scope,
          selectedQuestionKeys: keys,
        },
        strokesByKey: {},
        heightsByKey: {},
        annotationsByKey: {},
        defaultPaperStyle: 'blank',
      });

    // 1. Full exam: Q1 gets stimA, Q2/Q3 get compact ref; Q5 gets stimB, Q6 gets compact ref
    const full = runWithSelection([], 'all');
    assert.equal(full[0].renderFullStimulus, true);
    assert.equal(full[1].renderFullStimulus, false);
    assert.equal(full[1].renderCompactStimulusRef, true);
    assert.equal(full[1].firstExportedStimulusDisplayNumber, 1);
    assert.equal(full[4].renderFullStimulus, true);
    assert.equal(full[5].renderFullStimulus, false);
    assert.equal(full[5].renderCompactStimulusRef, true);

    // 2. Only Q1 selected
    const onlyQ1 = runWithSelection(['q_1']);
    assert.equal(onlyQ1.length, 1);
    assert.equal(onlyQ1[0].renderFullStimulus, true);
    assert.equal(onlyQ1[0].renderCompactStimulusRef, false);

    // 3. Only Q2 selected (even though Q2.isFirstInStimulusGroup === false in full exam!)
    const onlyQ2 = runWithSelection(['q_2']);
    assert.equal(onlyQ2.length, 1);
    assert.equal(onlyQ2[0].item.isFirstInStimulusGroup, false);
    assert.equal(onlyQ2[0].renderFullStimulus, true);
    assert.equal(onlyQ2[0].renderCompactStimulusRef, false);

    // 4. Non-contiguous reversed click order: [q_6, q_3, q_2] -> exported in exam order [q_2, q_3, q_6]
    const nonContig = runWithSelection(['q_6', 'q_3', 'q_2']);
    assert.deepEqual(
      nonContig.map((x) => x.questionKey),
      ['q_2', 'q_3', 'q_6']
    );
    assert.equal(nonContig[0].renderFullStimulus, true); // Q2 gets full stimA
    assert.equal(nonContig[1].renderFullStimulus, false); // Q3 gets compact ref to Q2
    assert.equal(nonContig[1].firstExportedStimulusDisplayNumber, 2);
    assert.equal(nonContig[2].renderFullStimulus, true); // Q6 gets full stimB (Q5 not selected!)
  });

  // =========================================================================
  // SECTION F: EXPORT OPTIONS & INTEGRITY VALIDATION
  // =========================================================================

  await test('F1. Validates export options (both disabled rejected, empty selection rejected, content toggles, integrity gates)', () => {
    const keys = ['q_1', 'q_2', 'q_3'];
    const base = createDefaultPdfExportConfig('Đề thi mẫu', keys);
    assert.equal(validatePdfExportConfig(base, keys).valid, true);

    // Reject disabling both original questions and handwriting
    assert.equal(
      validatePdfExportConfig(
        { ...base, includeOriginalQuestions: false, includeHandwriting: false },
        keys
      ).valid,
      false
    );

    // Reject empty selected list
    assert.equal(
      validatePdfExportConfig({ ...base, scope: 'selected', selectedQuestionKeys: [] }, keys)
        .valid,
      false
    );

    // Exclude handwriting -> pagination produces 0 writing slices
    const exam = makeMockExam(2);
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, makeMockWorkspace());
    const noInkCfg = { ...base, includeHandwriting: false };
    const prepNoInk = prepareExportQuestions({
      reconciledItems: reconciled.items,
      config: noInkCfg,
      strokesByKey: { q_1: [makePen('s1', 40, 100)] },
      heightsByKey: {},
      annotationsByKey: {},
      defaultPaperStyle: 'blank',
    });
    const docNoInk = paginateExportDocument({
      geometry: getA4PageGeometry('portrait', true),
      config: noInkCfg,
      documentHeaderHeightPx: 40,
      measuredQuestions: prepNoInk.map((p) => ({
        prepared: p,
        stimulusHeightPx: 0,
        compactStimulusRefHeightPx: 0,
        questionStemHeightPx: 80,
        questionDiagramsHeightPx: 0,
        questionOptionsHeightPx: 60,
      })),
    });
    assert.equal(docNoInk.totalWritingSlices, 0);

    // Exclude original questions -> pagination produces ONLY solution slices (+ optional header)
    const inkOnlyCfg = { ...base, includeOriginalQuestions: false, includeHandwriting: true };
    const docInkOnly = paginateExportDocument({
      geometry: getA4PageGeometry('portrait', true),
      config: inkOnlyCfg,
      documentHeaderHeightPx: 40,
      measuredQuestions: prepNoInk.map((p) => ({
        prepared: p,
        stimulusHeightPx: 200,
        compactStimulusRefHeightPx: 30,
        questionStemHeightPx: 80,
        questionDiagramsHeightPx: 100,
        questionOptionsHeightPx: 60,
      })),
    });
    assert.equal(
      docInkOnly.pages
        .flatMap((p) => p.blocks)
        .some(
          (b) =>
            b.kind === 'question_stem_group' ||
            b.kind === 'question_diagrams' ||
            b.kind === 'question_options' ||
            b.kind === 'shared_stimulus'
        ),
      false
    );
    assert.equal(docInkOnly.totalWritingSlices, 2);

    // Integrity assessment blocks incomplete_chunks and failed saves
    const incompleteAnn = makeHydratedAnnotation('q_1', [makePen('s1', 40, 100)], 360, {
      integrityStatus: 'incomplete_chunks',
      missingChunkIndices: [1],
    });
    const incompleteCheck = assessExportIntegrity({
      preparedQuestions: prepNoInk,
      annotationsByKey: { q_1: incompleteAnn },
      saveStatesByKey: {},
      includeHandwriting: true,
    });
    assert.equal(incompleteCheck.canProceed, false);
    assert.equal(incompleteCheck.incompleteChunkQuestions.length, 1);

    const failedSaveState: QuestionAutosaveState = {
      status: 'error',
      localRevision: 2,
      savedRevision: 1,
      inFlightRevision: null,
      lastError: 'Mất kết nối mạng',
      retryable: true,
      warnings: [],
      lastSavedAt: null,
    };
    const failedSaveCheck = assessExportIntegrity({
      preparedQuestions: prepNoInk,
      annotationsByKey: {},
      saveStatesByKey: { q_2: failedSaveState },
      includeHandwriting: true,
    });
    assert.equal(failedSaveCheck.canProceed, false);
    assert.equal(failedSaveCheck.failedSaveQuestions.length, 1);
  });

  // =========================================================================
  // SECTION G: IMAGE & FONT READINESS (REFRESH, DEDUP, TIMEOUT, RECOVERY)
  // =========================================================================

  await test('G1. Preloads images & KaTeX fonts, refreshes expired signed URLs with deduplication, enforces bounded timeout, and never hangs on broken assets', async () => {
    let fontsResolved = false;
    const fontsReadyPromise = new Promise<void>((resolve) =>
      setTimeout(() => {
        fontsResolved = true;
        resolve();
      }, 15)
    );

    const refreshCalls: string[] = [];
    const result = await preloadExportAssets({
      timeoutMs: 80,
      fontsReadyPromise,
      assets: [
        { assetKey: 'img_ok', url: 'https://cdn.example/ok.png' },
        { assetKey: 'img_delayed', url: 'https://cdn.example/delayed.png' },
        {
          assetKey: 'img_expired_1',
          url: 'https://cdn.example/expired1.png',
          storagePath: 'question-images/shared.png',
        },
        {
          assetKey: 'img_expired_2',
          url: 'https://cdn.example/expired2.png',
          storagePath: 'question-images/shared.png', // Duplicate storagePath -> must dedup refresh!
        },
        {
          assetKey: 'img_refresh_fail',
          url: 'https://cdn.example/broken.png',
          storagePath: 'question-images/broken.png',
        },
        { assetKey: 'img_timeout', url: 'https://cdn.example/hangs.png' },
      ],
      loadImage: async (url, timeoutMs) => {
        if (url.endsWith('/ok.png') || url.endsWith('/fresh-shared.png')) return 'loaded';
        if (url.endsWith('/delayed.png')) {
          await new Promise((r) => setTimeout(r, 20));
          return 'loaded';
        }
        if (url.endsWith('/hangs.png')) {
          await new Promise((r) => setTimeout(r, timeoutMs));
          return 'timeout';
        }
        return 'error';
      },
      refreshSignedUrl: async (storagePath) => {
        refreshCalls.push(storagePath);
        if (storagePath === 'question-images/shared.png') {
          return 'https://cdn.example/fresh-shared.png';
        }
        return null;
      },
    });

    assert.equal(fontsResolved, true);
    assert.equal(result.fontsReady, true);
    assert.equal(result.resolvedUrlsByAssetKey['img_ok'], 'https://cdn.example/ok.png');
    assert.equal(result.resolvedUrlsByAssetKey['img_delayed'], 'https://cdn.example/delayed.png');
    assert.equal(
      result.resolvedUrlsByAssetKey['img_expired_1'],
      'https://cdn.example/fresh-shared.png'
    );
    assert.equal(
      result.resolvedUrlsByAssetKey['img_expired_2'],
      'https://cdn.example/fresh-shared.png'
    );
    // Deduplication verified: 'question-images/shared.png' refreshed only ONCE
    assert.equal(
      refreshCalls.filter((p) => p === 'question-images/shared.png').length,
      1
    );
    assert.equal(result.refreshedCount, 2);
    assert.equal(result.failedCount, 1);
    assert.equal(result.timedOutCount, 1);
  });

  // =========================================================================
  // SECTION H: SECURITY, AUTHORIZATION & ZERO-MUTATION / NO-FORBIDDEN-API CHECKS
  // =========================================================================

  await test('H1. Enforces teacher/admin authorization, workspace ownership, exam binding, zero answer-key leakage, and architectural boundaries', () => {
    const exam = makeMockExam(2);
    const ws = makeMockWorkspace();

    // Unauthenticated rejected
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: null,
        callerRole: null,
        workspace: ws,
        selectedExam: exam,
      }).allowed,
      false
    );

    // Student rejected
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: 'student_1',
        callerRole: 'student',
        workspace: ws,
        selectedExam: exam,
      }).allowed,
      false
    );

    // Cross-teacher rejected
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: 'teacher_b',
        callerRole: 'teacher',
        workspace: ws,
        selectedExam: exam,
      }).allowed,
      false
    );

    // Mismatched examId rejected
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: 'teacher_a',
        callerRole: 'teacher',
        workspace: ws,
        selectedExam: { ...exam, id: 'exam_other' },
      }).allowed,
      false
    );

    // Owner teacher and admin allowed
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: 'teacher_a',
        callerRole: 'teacher',
        workspace: ws,
        selectedExam: exam,
      }).allowed,
      true
    );
    assert.equal(
      authorizeCorrectionPdfExport({
        callerUid: 'admin_1',
        callerRole: 'admin',
        isAdmin: true,
        workspace: ws,
        selectedExam: exam,
      }).allowed,
      true
    );

    // Sanitized questions prepared for export contain ZERO answer-key/explanation/isCorrect fields
    const originalExamClone = structuredClone(exam);
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, ws);
    const prepared = prepareExportQuestions({
      reconciledItems: reconciled.items,
      config: createDefaultPdfExportConfig(exam.title, ['q_1', 'q_2']),
      strokesByKey: {},
      heightsByKey: {},
      annotationsByKey: {},
      defaultPaperStyle: 'blank',
    });
    assert.deepEqual(exam, originalExamClone); // Original exam untouched
    const serializedPrepared = JSON.stringify(prepared);
    assert.equal(serializedPrepared.includes('correctAnswer'), false);
    assert.equal(serializedPrepared.includes('isCorrect'), false);
    assert.equal(serializedPrepared.includes('Secret answer explanation'), false);

    // Static architecture verification across all Phase E files
    const phaseEFiles = [
      'src/utils/inkSvgSerializer.ts',
      'src/utils/correctionPdfExport.ts',
      'src/components/correction/CorrectionPdfExportModal.tsx',
      'src/components/correction/CorrectionPdfPrintPortal.tsx',
    ];
    for (const rel of phaseEFiles) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.equal(/html2canvas|jspdf|pdf-lib|puppeteer/i.test(src), false, `Forbidden lib in ${rel}`);
      assert.equal(/<iframe\b/i.test(src), false, `Forbidden iframe in ${rel}`);
      assert.equal(/exam_answer_keys|answer-key|exam_attempts|homework_submissions/i.test(src), false, `Forbidden collection access in ${rel}`);
      assert.equal(/setDoc\(|updateDoc\(|deleteDoc\(|writeBatch\(|uploadBytes/i.test(src), false, `Forbidden direct write/upload in ${rel}`);
    }
  });

  // =========================================================================
  // SECTION I: PERFORMANCE STRESS TEST (50 QUESTIONS, 10,000+ STROKES, TALL SHEETS)
  // =========================================================================

  await test('I1. Stress test: 50 questions, 10,500 strokes, multiple 12,000 px sheets, and shared stimuli paginate & serialize cleanly with per-slice culling', () => {
    const groups: SharedStimulusGroup[] = [
      { id: 'sg_1', title: 'Nhóm 1', content: 'Nội dung 1', linkedQuestionIds: ['q_1', 'q_2', 'q_3'] },
      { id: 'sg_2', title: 'Nhóm 2', content: 'Nội dung 2', linkedQuestionIds: ['q_20', 'q_21'] },
    ];
    const exam = makeMockExam(50, groups);
    const ws = makeMockWorkspace({
      sourceQuestionCount: 50,
      sourceQuestionKeys: exam.questions.map((q) => q.id),
    });

    const strokesByKey: Record<string, InkStroke[]> = {};
    const heightsByKey: Record<string, number> = {};
    let totalStrokes = 0;

    for (let q = 1; q <= 50; q++) {
      const qKey = `q_${q}`;
      // Questions 5, 25, 45 have 12,000 px tall writing areas with 500 strokes each
      const isUltraTall = q === 5 || q === 25 || q === 45;
      const areaH = isUltraTall ? 12000 : 480;
      const count = isUltraTall ? 500 : 192;
      heightsByKey[qKey] = areaH;

      const list: InkStroke[] = [];
      for (let s = 0; s < count; s++) {
        const y = 20 + Math.floor((s / count) * (areaH - 80));
        list.push(makePen(`q${q}_s${s}`, y, y + 18));
      }
      strokesByKey[qKey] = list;
      totalStrokes += list.length;
    }
    assert.ok(totalStrokes >= 10000, `Expected >= 10,000 strokes, got ${totalStrokes}`);

    const t0 = performance.now();
    const reconciled = reconcileWorkspaceWithSourceExam(exam, {}, ws);
    const config = createDefaultPdfExportConfig(exam.title, exam.questions.map((q) => q.id));
    const prepared = prepareExportQuestions({
      reconciledItems: reconciled.items,
      config,
      strokesByKey,
      heightsByKey,
      annotationsByKey: {},
      defaultPaperStyle: 'lined',
    });

    const geometry = getA4PageGeometry('portrait', true);
    const doc = paginateExportDocument({
      geometry,
      config,
      documentHeaderHeightPx: 60,
      measuredQuestions: prepared.map((pq) => ({
        prepared: pq,
        stimulusHeightPx: pq.renderFullStimulus ? 180 : 0,
        compactStimulusRefHeightPx: pq.renderCompactStimulusRef ? 34 : 0,
        questionStemHeightPx: 75,
        questionDiagramsHeightPx: 0,
        questionOptionsHeightPx: 55,
      })),
    });

    let serializedSlices = 0;
    let totalRenderedStrokeRefs = 0;
    for (const page of doc.pages) {
      for (const block of page.blocks) {
        if (block.kind === 'solution_slice') {
          const svg = serializeInkSliceToSvg(block.slice.strokes, {
            sliceUid: block.slice.sliceUid,
            yStart: block.slice.yStart,
            sliceHeight: block.slice.sliceHeight,
            paperStyle: block.paperStyle,
          });
          serializedSlices += 1;
          totalRenderedStrokeRefs += svg.renderedStrokeCount;
        }
      }
    }
    const elapsedMs = Math.round((performance.now() - t0) * 10) / 10;

    assert.ok(doc.totalPages >= 40);
    assert.equal(serializedSlices, doc.totalWritingSlices);
    // Per-slice stroke culling verified: total rendered stroke refs is near-linear (<= 1.15x totalStrokes),
    // proving unrelated strokes are NEVER emitted onto every slice!
    assert.ok(
      totalRenderedStrokeRefs >= totalStrokes &&
        totalRenderedStrokeRefs <= Math.ceil(totalStrokes * 1.15),
      `Expected culled stroke count near ${totalStrokes}, got ${totalRenderedStrokeRefs}`
    );

    console.log(
      `    [PERF] 50 questions, ${totalStrokes} strokes, ${doc.totalPages} A4 pages, ${serializedSlices} SVG slices completed in ${elapsedMs} ms (culled stroke refs: ${totalRenderedStrokeRefs})`
    );
  });

  console.log(`\nALL ${passed}/${passed} PHASE E PDF EXPORT TESTS PASSED!`);
}

runTests().catch((err) => {
  console.error('Phase E test failure:', err);
  process.exit(1);
});
