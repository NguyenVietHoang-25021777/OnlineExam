import assert from 'node:assert/strict';
import type { Examination, Question } from '../types/index.js';
import type {
  CorrectionQuestionSummary,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import {
  buildCorrectionWorkspaceId,
  buildStrokeChunkId,
  clampSolutionHeight,
  computeContentMaxY,
  computePointsBBox,
  computeQuestionStemFingerprint,
  getReadOnlyTrueFalseStatements,
  hydrateQuestionAnnotation,
  isValidFirestoreDocId,
  measureSerializedPayloadBytes,
  partitionStrokesForStorage,
  reconcileWorkspaceWithSourceExam,
  resolveStableQuestionKey,
  resolveStableQuestionKeysForExam,
  sanitizeExaminationForCorrection,
  toAnnotationDocId,
  validateInkStroke,
  validateStrokesList,
} from './correctionWorkspace.js';
import {
  type CorrectionPersistenceAdapter,
  persistQuestionAnnotationWithAdapter,
} from './correctionPersistence.js';

function makeStroke(id: string, pointCount: number = 6, maxY: number = 120): InkStroke {
  const points: number[] = [];
  for (let i = 0; i < pointCount; i++) {
    const t = pointCount > 1 ? i / (pointCount - 1) : 0;
    points.push(Math.round((10 + t * 200) * 10) / 10);
    points.push(Math.round((20 + t * (maxY - 20)) * 10) / 10);
    points.push(0.5);
  }
  const bbox = computePointsBBox(points);
  return {
    id,
    tool: 'pen',
    color: '#1e293b',
    width: 2.5,
    opacity: 1,
    points,
    bbox,
    createdAtMs: 1700000000000,
  };
}

/**
 * In-memory fault-injectable storage adapter mirroring Firestore semantics
 * (including atomic writeBatch rollback and subcollection chunk storage).
 */
class FakeCorrectionStore {
  annotations = new Map<string, QuestionAnnotationDoc>();
  summaries = new Map<string, CorrectionQuestionSummary>();
  chunks = new Map<string, StrokeChunkDoc>();

  failWriteChunkAtIndex: number | null = null;
  failParentWrite = false;
  failSummaryWrite = false;
  failDeleteChunk = false;
  failListChunksOnCleanup = false;
  writeChunkCallCount = 0;

  resetFaults() {
    this.failWriteChunkAtIndex = null;
    this.failParentWrite = false;
    this.failSummaryWrite = false;
    this.failDeleteChunk = false;
    this.failListChunksOnCleanup = false;
    this.writeChunkCallCount = 0;
  }

  createAdapter(): CorrectionPersistenceAdapter {
    return {
      writeStrokeChunk: async (_wsId, _qDocId, chunkDoc) => {
        const callIdx = this.writeChunkCallCount++;
        if (this.failWriteChunkAtIndex !== null && callIdx === this.failWriteChunkAtIndex) {
          throw new Error(`Simulated chunk write failure at chunk call #${callIdx}`);
        }
        this.chunks.set(chunkDoc.id, structuredClone(chunkDoc));
      },
      commitAnnotationAndSummaryAtomic: async (_wsId, annotationDoc, summary) => {
        // Atomic batch: either BOTH commit or NEITHER commits
        if (this.failParentWrite) {
          throw new Error('Simulated parent annotation write failure inside atomic batch');
        }
        if (this.failSummaryWrite) {
          throw new Error('Simulated workspace summary update failure inside atomic batch');
        }
        this.annotations.set(annotationDoc.id, structuredClone(annotationDoc));
        this.summaries.set(annotationDoc.id, structuredClone(summary));
      },
      listStrokeChunks: async () => {
        if (this.failListChunksOnCleanup) {
          throw new Error('Simulated stale chunk listing failure');
        }
        return Array.from(this.chunks.values()).map((c) => structuredClone(c));
      },
      deleteStrokeChunk: async (_wsId, _qDocId, chunkId) => {
        if (this.failDeleteChunk) {
          throw new Error(`Simulated stale chunk delete failure for ${chunkId}`);
        }
        this.chunks.delete(chunkId);
      },
    };
  }

  reloadAnnotation(questionDocId: string): HydratedQuestionAnnotation | null {
    const doc = this.annotations.get(questionDocId);
    if (!doc) return null;
    const allChunks = Array.from(this.chunks.values()).filter(
      (c) => c.questionDocId === questionDocId
    );
    return hydrateQuestionAnnotation(structuredClone(doc), structuredClone(allChunks));
  }
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  };

  console.log('Running Chữa đề (correctionWorkspace + persistence + allowlist) tests...');

  // =========================================================================
  // 1. DETERMINISTIC IDS & MULTI-SESSION ISOLATION
  // =========================================================================
  await test('buildCorrectionWorkspaceId is deterministic, collision-safe, and supports distinct sessions', () => {
    const id1 = buildCorrectionWorkspaceId('teacher_a', 'exam_1');
    const id2 = buildCorrectionWorkspaceId('teacher_a', 'exam_1', 'default');
    assert.equal(id1, id2);
    assert.equal(isValidFirestoreDocId(id1), true);

    const idA = buildCorrectionWorkspaceId('t:1', 'exam/a');
    const idB = buildCorrectionWorkspaceId('t_1', 'exam_a');
    assert.notEqual(idA, idB);
    assert.equal(isValidFirestoreDocId(idA), true);
    assert.equal(isValidFirestoreDocId(idB), true);

    const session1 = buildCorrectionWorkspaceId('teacher_a', 'exam_1', 'class_12a1');
    const session2 = buildCorrectionWorkspaceId('teacher_a', 'exam_1', 'class_12a2');
    assert.notEqual(session1, session2);
    assert.notEqual(session1, id1);
    assert.equal(isValidFirestoreDocId(session1), true);
    assert.equal(isValidFirestoreDocId(session2), true);
  });

  // =========================================================================
  // 2. STABLE QUESTION KEYS & SOURCE RECONCILIATION (READ-ONLY SOURCE)
  // =========================================================================
  await test('resolveStableQuestionKey prioritizes id -> questionId -> content fingerprint (never index)', () => {
    assert.equal(resolveStableQuestionKey({ id: 'q_primary', questionId: 'q_alias' }), 'q_primary');
    assert.equal(resolveStableQuestionKey({ questionId: 'q_alias_only' }), 'q_alias_only');

    const legacyA = resolveStableQuestionKey({
      content: 'Tính tốc độ góc của con lắc đơn.',
      questionType: 'single_choice',
    });
    const legacyB = resolveStableQuestionKey({
      content: 'Tính tốc độ góc của con lắc đơn.',
      questionType: 'single_choice',
    });
    assert.equal(legacyA, legacyB);
    assert.equal(legacyA.startsWith('legacy_'), true);

    const questions = [
      { id: 'q_dup', content: 'Q1' },
      { id: 'q_dup', content: 'Q2' },
      { id: 'q_unique', content: 'Q3' },
    ] as Question[];
    assert.deepEqual(resolveStableQuestionKeysForExam(questions), [
      'q_dup',
      'q_dup__dup2',
      'q_unique',
    ]);

    const docA = toAnnotationDocId('q/1:a');
    const docB = toAnnotationDocId('q_1_a');
    assert.notEqual(docA, docB);
    assert.equal(isValidFirestoreDocId(docA), true);
    assert.equal(isValidFirestoreDocId(docB), true);
  });

  await test('reconcileWorkspaceWithSourceExam preserves annotations on reorder, preserves orphans, detects edits, and never mutates source exam', () => {
    const q1 = {
      id: 'q_101',
      questionText: 'Câu hỏi về nhiệt nóng chảy $Q = \\lambda m$',
      content: 'Câu hỏi về nhiệt nóng chảy $Q = \\lambda m$',
      subjectId: 'sub_phy',
      difficulty: 'medium',
      points: 0.25,
      questionType: 'single_choice',
      stimulusGroupId: 'stim_1',
      options: [{ id: 'A', label: 'A', text: '10 s', content: '10 s' }],
      createdAt: '2026-01-01T00:00:00.000Z',
    } as Question;
    const q2 = {
      id: 'q_102',
      questionText: 'Câu hỏi về hóa hơi $Q = L m$',
      content: 'Câu hỏi về hóa hơi $Q = L m$',
      subjectId: 'sub_phy',
      difficulty: 'medium',
      points: 0.25,
      questionType: 'single_choice',
      stimulusGroupId: 'stim_1',
      options: [{ id: 'A', label: 'A', text: '20 g', content: '20 g' }],
      createdAt: '2026-01-01T00:00:00.000Z',
    } as Question;
    const q3 = {
      id: 'q_103',
      questionText: 'Câu hỏi mới thêm vào đề',
      content: 'Câu hỏi mới thêm vào đề',
      subjectId: 'sub_phy',
      difficulty: 'easy',
      points: 0.25,
      questionType: 'short_answer',
      createdAt: '2026-01-01T00:00:00.000Z',
    } as Question;

    const exam: Examination = {
      id: 'exam_phy_1',
      teacherId: 'teacher_a',
      title: 'Đề ôn tập Nhiệt học',
      subjectId: 'sub_phy',
      subjectName: 'Vật lý 12',
      classIds: ['cls_1'],
      durationMinutes: 50,
      totalQuestions: 3,
      totalPoints: 10,
      shuffleQuestions: false,
      shuffleOptions: false,
      allowNavigation: true,
      status: 'published',
      questions: [q2, q1, q3],
      stimulusGroups: [
        {
          id: 'stim_1',
          title: 'Dùng thông tin sau cho câu 1 và câu 2',
          content: 'Cung cấp nhiệt lượng cho nước đá ở $0^\\circ C$...',
          linkedQuestionIds: ['q_101', 'q_102'],
        },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-02-01T00:00:00.000Z',
    };
    const originalExamSnapshot = JSON.stringify(exam);

    const workspace: ExamCorrectionWorkspace = {
      id: buildCorrectionWorkspaceId('teacher_a', 'exam_phy_1'),
      teacherId: 'teacher_a',
      examId: 'exam_phy_1',
      sessionKey: 'default',
      examTitleSnapshot: 'Đề ôn tập Nhiệt học',
      subjectId: 'sub_phy',
      subjectName: 'Vật lý 12',
      sourceExamUpdatedAt: '2026-01-15T00:00:00.000Z',
      sourceQuestionCount: 3,
      sourceQuestionKeys: ['q_101', 'q_102', 'q_removed_999'],
      viewMode: 'notebook',
      defaultPaperStyle: 'blank',
      autoExpandEnabled: true,
      palmRejectionEnabled: false,
      zoomLevel: 1,
      questionSummaries: {},
      schemaVersion: 1,
      createdAt: '2026-01-15T00:00:00.000Z',
      updatedAt: '2026-01-15T00:00:00.000Z',
    };

    const annQ1: HydratedQuestionAnnotation = {
      id: toAnnotationDocId('q_101'),
      workspaceId: workspace.id,
      teacherId: 'teacher_a',
      examId: 'exam_phy_1',
      questionKey: 'q_101',
      sourceQuestionId: 'q_101',
      questionStemFingerprint: 'different_fp',
      areaHeightPx: 480,
      minHeightPx: 220,
      overflowChunkCount: 0,
      chunkGeneration: 'none',
      strokeCount: 1,
      inlineByteSizeEstimate: 400,
      totalByteSizeEstimate: 400,
      contentMaxY: 140,
      strokes: [makeStroke('s1')],
      schemaVersion: 1,
      updatedAt: '2026-01-20T00:00:00.000Z',
    };

    const annOrphan: HydratedQuestionAnnotation = {
      id: toAnnotationDocId('q_removed_999'),
      workspaceId: workspace.id,
      teacherId: 'teacher_a',
      examId: 'exam_phy_1',
      questionKey: 'q_removed_999',
      sourceQuestionId: 'q_removed_999',
      areaHeightPx: 360,
      minHeightPx: 220,
      overflowChunkCount: 0,
      chunkGeneration: 'none',
      strokeCount: 2,
      inlineByteSizeEstimate: 600,
      totalByteSizeEstimate: 600,
      contentMaxY: 200,
      strokes: [makeStroke('s_o1'), makeStroke('s_o2')],
      schemaVersion: 1,
      updatedAt: '2026-01-20T00:00:00.000Z',
    };

    const reconciled = reconcileWorkspaceWithSourceExam(
      exam,
      { q_101: annQ1, q_removed_999: annOrphan },
      workspace
    );

    // Original source exam object is strictly untouched
    assert.equal(JSON.stringify(exam), originalExamSnapshot);

    assert.equal(reconciled.items.length, 3);
    assert.equal(reconciled.items[0].questionKey, 'q_102');
    assert.equal(reconciled.items[0].displayNumber, 1);
    assert.equal(reconciled.items[0].isFirstInStimulusGroup, true);
    assert.deepEqual(reconciled.items[0].stimulusDisplayNumbers, [1, 2]);

    // q_101 moved to index 1 (displayNumber 2), still maps stably to annQ1
    assert.equal(reconciled.items[1].questionKey, 'q_101');
    assert.equal(reconciled.items[1].displayNumber, 2);
    assert.equal(reconciled.items[1].isFirstInStimulusGroup, false);
    assert.equal(reconciled.items[1].sourceStemChanged, true);

    assert.equal(reconciled.orphanedAnnotations.length, 1);
    assert.equal(reconciled.orphanedAnnotations[0].questionKey, 'q_removed_999');

    assert.equal(reconciled.sourceExamChanged, true);
    assert.deepEqual(reconciled.changeSummary.addedQuestionKeys, ['q_103']);
    assert.deepEqual(reconciled.changeSummary.removedQuestionKeys, ['q_removed_999']);
    assert.equal(reconciled.changeSummary.reordered, true);
    assert.equal(reconciled.changeSummary.updatedTimestampChanged, true);

    const matchingAnn: HydratedQuestionAnnotation = {
      ...annQ1,
      questionStemFingerprint: computeQuestionStemFingerprint(q1),
    };
    const reconciled2 = reconcileWorkspaceWithSourceExam(exam, { q_101: matchingAnn }, workspace);
    assert.equal(reconciled2.items[1].sourceStemChanged, false);
  });

  // =========================================================================
  // 3. EXPLICIT ALLOWLIST ANSWER-KEY ISOLATION (LEGACY & UNEXPECTED VARIANTS)
  // =========================================================================
  await test('sanitizeExaminationForCorrection allowlist blocks all known, legacy, and unexpected answer/score/student fields', () => {
    const poisonedRawExam = {
      id: 'exam_poisoned_1',
      teacherId: 'teacher_a',
      title: 'Đề thi thử Vật lý THPTQG',
      description: 'Đề chuẩn cấu trúc 2025',
      subjectId: 'sub_phy',
      subjectName: 'Vật lý 12',
      practiceCategory: 'thptqg',
      durationMinutes: 50,
      totalQuestions: 2,
      totalPoints: 10,
      status: 'published',
      // Sensitive exam-level fields that MUST NOT leak
      studentIds: ['stu_1', 'stu_2'],
      classIds: ['cls_secret'],
      submissionsCount: 42,
      averageScore: 8.75,
      resultsPublished: true,
      answerKeyMap: { q_mcq: 'B' },
      embeddedAnswerKeys: [{ qId: 'q_mcq', key: 'B' }],
      officialScoreKey: 'SECRET_KEY',
      studentSubmissions: [{ studentId: 'stu_1', score: 9.5 }],
      stimulusGroups: [
        {
          id: 'stim_1',
          title: 'Dữ kiện thí nghiệm',
          content: 'Cho $m = 0.5\\text{ kg}$, $c = 4200\\text{ J/(kg.K)}$.',
          linkedQuestionIds: ['q_mcq'],
          tables: [{ id: 't1', caption: 'Bảng số liệu', headers: ['t (s)', 'T (K)'], rows: [['0', '273']] }],
          // Unexpected sensitive fields on stimulus group
          teacherHint: 'Dùng công thức Q = mcΔT',
          answerKey: '4200 J',
        },
      ],
      questions: [
        {
          id: 'q_mcq',
          questionText: 'Tính nhiệt lượng cần thiết $Q$?',
          content: 'Tính nhiệt lượng cần thiết $Q$?',
          latexSource: 'Q = m c \\Delta T',
          subjectId: 'sub_phy',
          difficulty: 'medium',
          points: 0.25,
          questionType: 'single_choice',
          stimulusGroupId: 'stim_1',
          diagrams: [
            {
              id: 'diag_1',
              sourceType: 'uploaded_image',
              imageUrl: '/api/storage/download/f1',
              caption: 'Hình 1',
              status: 'rendered',
              // Unexpected sensitive field on diagram
              secretAnswerNote: 'Peak is at B',
            },
          ],
          // Known + legacy + unexpected answer/grading fields on question
          correctAnswer: 'B',
          acceptedAnswers: ['B', '2100'],
          explanation: 'Vì Q = 0.5 * 4200 * 1 = 2100 J',
          answerKey: 'B',
          correctOption: 'B',
          correctOptionId: 'B',
          correctIndex: 1,
          solution: 'Lời giải chi tiết ẩn',
          detailedSolution: 'Bước 1 -> Bước 2',
          gradingRubric: 'Đúng công thức 0.25đ',
          markingScheme: { full: 0.25 },
          teacherNote: 'Học sinh hay nhầm đơn vị',
          modelAnswer: '2100 J',
          officialScore: 0.25,
          options: [
            {
              id: 'A',
              label: 'A',
              text: '$1050\\text{ J}$',
              content: '$1050\\text{ J}$',
              isCorrect: false,
              correct: false,
              isAnswer: false,
              feedback: 'Sai hệ số 2',
            },
            {
              id: 'B',
              label: 'B',
              text: '$2100\\text{ J}$',
              content: '$2100\\text{ J}$',
              isCorrect: true,
              correct: true,
              isAnswer: true,
              scoreWeight: 1,
              feedback: 'Chính xác',
            },
          ],
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'q_tf',
          questionText: 'Xét các mệnh đề Đúng/Sai sau:',
          content: 'Xét các mệnh đề Đúng/Sai sau:',
          subjectId: 'sub_phy',
          difficulty: 'hard',
          points: 1,
          questionType: 'true_false',
          statementAnswers: { a: true, b: false, c: true, d: false },
          trueFalseAnswers: ['T', 'F', 'T', 'F'],
          rubric: '1đ nếu đúng cả 4 ý',
          options: [
            { id: 'a', label: 'a', text: 'Mệnh đề a', content: 'Mệnh đề a', isCorrect: true, answer: true },
            { id: 'b', label: 'b', text: 'Mệnh đề b', content: 'Mệnh đề b', isCorrect: false, answer: false },
          ],
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    };

    const sanitized = sanitizeExaminationForCorrection(poisonedRawExam);
    const serialized = JSON.stringify(sanitized);

    // Legitimate rendering content MUST be preserved
    assert.equal(sanitized.id, 'exam_poisoned_1');
    assert.equal(sanitized.title, 'Đề thi thử Vật lý THPTQG');
    assert.equal(sanitized.questions.length, 2);
    assert.equal(sanitized.questions[0].content, 'Tính nhiệt lượng cần thiết $Q$?');
    assert.equal(sanitized.questions[0].latexSource, 'Q = m c \\Delta T');
    assert.equal(sanitized.questions[0].diagrams?.[0].imageUrl, '/api/storage/download/f1');
    assert.equal(sanitized.stimulusGroups?.[0].tables?.[0].caption, 'Bảng số liệu');
    assert.equal(sanitized.questions[0].options?.[1].text, '$2100\\text{ J}$');

    // Sensitive exam/question/option/stimulus/diagram fields MUST NOT appear anywhere
    const forbiddenTokens = [
      'SECRET_KEY',
      'answerKeyMap',
      'embeddedAnswerKeys',
      'studentSubmissions',
      'submissionsCount',
      'averageScore',
      'resultsPublished',
      'stu_1',
      'cls_secret',
      'teacherHint',
      'secretAnswerNote',
      'correctAnswer',
      'acceptedAnswers',
      'explanation',
      'answerKey',
      'correctOption',
      'correctOptionId',
      'correctIndex',
      'detailedSolution',
      'gradingRubric',
      'markingScheme',
      'teacherNote',
      'modelAnswer',
      'officialScore',
      'statementAnswers',
      'trueFalseAnswers',
      'rubric',
      'isCorrect',
      'isAnswer',
      'scoreWeight',
      'Chính xác',
      'Sai hệ số 2',
      'Lời giải chi tiết ẩn',
    ];
    for (const token of forbiddenTokens) {
      assert.equal(
        serialized.includes(token),
        false,
        `Sensitive token "${token}" leaked into sanitized correction exam!`
      );
    }

    // Verify getReadOnlyTrueFalseStatements produces 4 statements with NO isCorrect property
    const tfStatements = getReadOnlyTrueFalseStatements(sanitized.questions[1].options);
    assert.equal(tfStatements.length, 4);
    assert.deepEqual(
      tfStatements.map((s) => s.label),
      ['a', 'b', 'c', 'd']
    );
    for (const stmt of tfStatements) {
      assert.equal('isCorrect' in stmt, false, 'isCorrect must not exist on read-only TF statement');
    }

    // Verify reconcileWorkspaceWithSourceExam also defensively sanitizes raw exams
    const reconciled = reconcileWorkspaceWithSourceExam(
      poisonedRawExam as unknown as Examination,
      {},
      null
    );
    const reconciledJson = JSON.stringify(reconciled);
    assert.equal(reconciledJson.includes('correctAnswer'), false);
    assert.equal(reconciledJson.includes('isCorrect'), false);
    assert.equal(reconciledJson.includes('gradingRubric'), false);
    assert.equal(reconciledJson.includes('studentSubmissions'), false);
  });

  // =========================================================================
  // 4. STROKE VALIDATION & BYTE-AWARE CHUNKING
  // =========================================================================
  await test('validateInkStroke accepts valid strokes and rejects malformed inputs', () => {
    const good = makeStroke('stroke_1', 12, 300);
    assert.equal(validateInkStroke(good).valid, true);
    assert.equal(validateStrokesList([good]).valid, true);

    assert.equal(validateInkStroke({ ...good, color: 'javascript:alert(1)' }).valid, false);
    assert.equal(validateInkStroke({ ...good, points: [10, 20] }).valid, false);
    assert.equal(validateInkStroke({ ...good, points: [10, 20, 1.8] }).valid, false);
    assert.equal(validateInkStroke({ ...good, points: [Number.NaN, 20, 0.5] }).valid, false);
    assert.equal(validateInkStroke({ ...good, width: 0 }).valid, false);
  });

  await test('partitionStrokesForStorage splits dense strokes by UTF-8 bytes and flags maxChunks overflow', () => {
    const strokes = Array.from({ length: 12 }, (_, i) => makeStroke(`dense_${i}`, 60, 100 + i * 35));
    const totalBytes = measureSerializedPayloadBytes(strokes);
    assert.ok(totalBytes > 6000);

    const partitioned = partitionStrokesForStorage(strokes, {
      inlineByteLimit: 4000,
      chunkByteLimit: 3500,
      maxInlineStrokes: 100,
      maxStrokesPerChunk: 100,
      maxChunks: 16,
    });

    assert.equal(partitioned.exceededMaxChunks, false);
    assert.ok(partitioned.inlineStrokes.length > 0);
    assert.ok(partitioned.overflowChunks.length >= 2);
    assert.ok(partitioned.inlineBytes <= 4000);
    for (const sz of partitioned.overflowByteSizes) {
      assert.ok(sz <= 3500);
    }

    const overflowRes = partitionStrokesForStorage(strokes, {
      inlineByteLimit: 2000,
      chunkByteLimit: 2000,
      maxChunks: 1,
    });
    assert.equal(overflowRes.exceededMaxChunks, true);
  });

  // =========================================================================
  // 5. CHUNKED PERSISTENCE FAILURE-SAFETY (ALL 7 REQUIRED SCENARIOS)
  // =========================================================================
  const tightPartition = {
    inlineByteLimit: 2600,
    chunkByteLimit: 2400,
    maxInlineStrokes: 50,
    maxStrokesPerChunk: 50,
    maxChunks: 16,
  };
  const wsId = buildCorrectionWorkspaceId('teacher_a', 'exam_1');
  const qKey = 'q_101';
  const qDocId = toAnnotationDocId(qKey);

  // Scenario 1: All chunks save successfully
  await test('Chunked Persistence Scenario 1: All chunks save cleanly and rehydrate intact', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 25));

    const res = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      areaHeightPx: 480,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });

    assert.equal(res.ok, true);
    assert.equal(res.staleCleanupFailed, undefined);
    assert.ok((res.data?.overflowChunkCount || 0) >= 2);
    assert.equal(res.data?.chunkGeneration, 'g_rev1');
    assert.equal(res.data?.integrityStatus, 'ok');
    assert.equal(store.summaries.get(qDocId)?.strokeCount, 10);

    const reloaded = store.reloadAnnotation(qDocId);
    assert.ok(reloaded);
    assert.equal(reloaded.integrityStatus, 'ok');
    assert.deepEqual(
      reloaded.strokes.map((s) => s.id),
      v1Strokes.map((s) => s.id)
    );
  });

  // Scenario 2: One chunk write fails midway -> previous valid revision & chunks untouched
  await test('Chunked Persistence Scenario 2: Mid-save chunk write failure preserves previous revision and rolls back partial chunks', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const v2Strokes = Array.from({ length: 12 }, (_, i) => makeStroke(`v2_${i}`, 55, 100 + i * 20));

    const r1 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });
    assert.equal(r1.ok, true);
    const v1ChunkCount = store.chunks.size;

    // Fail on the 2nd chunk write (index 1) of v2
    store.resetFaults();
    store.failWriteChunkAtIndex = 1;

    const r2 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2',
      partitionOptions: tightPartition,
    });

    assert.equal(r2.ok, false);
    assert.equal(r2.retryable, true);
    // Partial g_rev2 chunk was rolled back; only v1 chunks remain
    assert.equal(store.chunks.size, v1ChunkCount);
    assert.equal(store.annotations.get(qDocId)?.chunkGeneration, 'g_rev1');

    // Reload recovers exact v1 strokes with zero corruption
    const reloaded = store.reloadAnnotation(qDocId);
    assert.ok(reloaded);
    assert.equal(reloaded.integrityStatus, 'ok');
    assert.deepEqual(
      reloaded.strokes.map((s) => s.id),
      v1Strokes.map((s) => s.id)
    );
  });

  // Scenario 3: Parent annotation write fails after all new chunks were written
  await test('Chunked Persistence Scenario 3: Parent write failure leaves previous revision intact and rolls back uncommitted chunks', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const v2Strokes = Array.from({ length: 12 }, (_, i) => makeStroke(`v2_${i}`, 55, 100 + i * 20));

    await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });

    store.resetFaults();
    store.failParentWrite = true;

    const r2 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2',
      partitionOptions: tightPartition,
    });

    assert.equal(r2.ok, false);
    assert.equal(r2.retryable, true);
    assert.equal(store.annotations.get(qDocId)?.chunkGeneration, 'g_rev1');
    assert.equal(store.summaries.get(qDocId)?.strokeCount, 10);
    // All uncommitted g_rev2 chunks cleaned up
    assert.equal(
      Array.from(store.chunks.values()).some((c) => c.generation === 'g_rev2'),
      false
    );

    const reloaded = store.reloadAnnotation(qDocId);
    assert.deepEqual(
      reloaded?.strokes.map((s) => s.id),
      v1Strokes.map((s) => s.id)
    );
  });

  // Scenario 4: Workspace summary update fails inside atomic batch -> parent + summary both stay at v1
  await test('Chunked Persistence Scenario 4: Workspace summary failure atomically rolls back parent & summary', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const v2Strokes = Array.from({ length: 12 }, (_, i) => makeStroke(`v2_${i}`, 55, 100 + i * 20));

    await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });

    store.resetFaults();
    store.failSummaryWrite = true;

    const r2 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2',
      partitionOptions: tightPartition,
    });

    assert.equal(r2.ok, false);
    assert.equal(r2.retryable, true);
    assert.equal(store.annotations.get(qDocId)?.chunkGeneration, 'g_rev1');
    assert.equal(store.summaries.get(qDocId)?.strokeCount, 10);

    const reloaded = store.reloadAnnotation(qDocId);
    assert.deepEqual(
      reloaded?.strokes.map((s) => s.id),
      v1Strokes.map((s) => s.id)
    );
  });

  // Scenario 5: Stale chunk cleanup fails after commit -> reload stays strictly consistent & warning surfaced
  await test('Chunked Persistence Scenario 5: Stale chunk cleanup failure surfaces warning without corrupting reload', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const v2Strokes = Array.from({ length: 8 }, (_, i) => makeStroke(`v2_${i}`, 55, 100 + i * 20));

    await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });

    store.resetFaults();
    store.failDeleteChunk = true;

    const r2 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2',
      partitionOptions: tightPartition,
    });

    assert.equal(r2.ok, true);
    assert.equal(r2.staleCleanupFailed, true);
    assert.ok((r2.warnings?.length || 0) > 0);
    // Stale v1 chunks still physically exist in store right now
    assert.equal(
      Array.from(store.chunks.values()).some((c) => c.generation === 'g_rev1'),
      true
    );

    // Reload strictly filters by chunkGeneration === 'g_rev2' -> ZERO v1 strokes resurrected or duplicated!
    const reloaded = store.reloadAnnotation(qDocId);
    assert.ok(reloaded);
    assert.equal(reloaded.integrityStatus, 'ok');
    assert.deepEqual(
      reloaded.strokes.map((s) => s.id),
      v2Strokes.map((s) => s.id)
    );
  });

  // Scenario 6: Retry after partial failure succeeds cleanly & sweeps all stale/uncommitted chunks
  await test('Chunked Persistence Scenario 6: Retry after partial failure creates zero duplicate/conflicting chunks and sweeps leftovers', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const v2Strokes = Array.from({ length: 12 }, (_, i) => makeStroke(`v2_${i}`, 55, 100 + i * 20));

    await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });

    // Simulate interrupted save where chunk #1 fails AND rollback delete also fails (leaving orphaned g_rev2_failed chunk)
    store.resetFaults();
    store.failWriteChunkAtIndex = 1;
    store.failDeleteChunk = true;
    const failedAttempt = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2_failed',
      partitionOptions: tightPartition,
    });
    assert.equal(failedAttempt.ok, false);
    assert.equal(
      Array.from(store.chunks.values()).some((c) => c.generation === 'g_rev2_failed'),
      true
    );

    // Now network recovers and user retries save
    store.resetFaults();
    const retryRes = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v2Strokes,
      generationOverride: 'g_rev2_retry',
      partitionOptions: tightPartition,
    });

    assert.equal(retryRes.ok, true);
    assert.equal(retryRes.staleCleanupFailed, undefined);
    // Only g_rev2_retry chunks remain; BOTH g_rev1 and g_rev2_failed were swept cleanly!
    const remainingGens = new Set(Array.from(store.chunks.values()).map((c) => c.generation));
    assert.deepEqual(Array.from(remainingGens), ['g_rev2_retry']);
    assert.equal(store.chunks.size, retryRes.data?.overflowChunkCount);

    const reloaded = store.reloadAnnotation(qDocId);
    assert.deepEqual(
      reloaded?.strokes.map((s) => s.id),
      v2Strokes.map((s) => s.id)
    );
  });

  // Scenario 7: Reload after interrupted save + missing-chunk integrity detection
  await test('Chunked Persistence Scenario 7: Reload recovers cleanly after interrupted save and detects missing-chunk corruption', async () => {
    const store = new FakeCorrectionStore();
    const v1Strokes = Array.from({ length: 10 }, (_, i) => makeStroke(`v1_${i}`, 55, 100 + i * 20));
    const r1 = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      generationOverride: 'g_rev1',
      partitionOptions: tightPartition,
    });
    assert.equal(r1.ok, true);

    // Inject uncommitted partial g_interrupted chunk directly (simulating browser crash mid-save before batch commit)
    const bogusChunk: StrokeChunkDoc = {
      id: buildStrokeChunkId(0, 'g_interrupted'),
      workspaceId: wsId,
      teacherId: 'teacher_a',
      questionDocId: qDocId,
      generation: 'g_interrupted',
      chunkIndex: 0,
      strokes: [makeStroke('uncommitted_stroke', 10, 80)],
      strokeCount: 1,
      byteSizeEstimate: 200,
      schemaVersion: 1,
      updatedAt: '2026-02-01T00:00:00.000Z',
    };
    store.chunks.set(bogusChunk.id, bogusChunk);

    // Reload ignores uncommitted chunk and restores exact v1
    const cleanReload = store.reloadAnnotation(qDocId);
    assert.ok(cleanReload);
    assert.equal(cleanReload.integrityStatus, 'ok');
    assert.deepEqual(
      cleanReload.strokes.map((s) => s.id),
      v1Strokes.map((s) => s.id)
    );

    // Now simulate external corruption: delete committed chunk #1 of g_rev1
    const chunk1Id = buildStrokeChunkId(1, 'g_rev1');
    store.chunks.delete(chunk1Id);
    const corruptedReload = store.reloadAnnotation(qDocId);
    assert.ok(corruptedReload);
    assert.equal(corruptedReload.integrityStatus, 'incomplete_chunks');
    assert.deepEqual(corruptedReload.missingChunkIndices, [1]);

    // Also verify doc byte cap rejection BEFORE any write occurs
    const oversizedDocRes = await persistQuestionAnnotationWithAdapter(store.createAdapter(), {
      teacherId: 'teacher_a',
      workspaceId: wsId,
      examId: 'exam_1',
      questionKey: qKey,
      strokes: v1Strokes,
      docByteLimits: { maxAnnotationDocBytes: 100 },
    });
    assert.equal(oversizedDocRes.ok, false);
    assert.equal(oversizedDocRes.code, 'payload_too_large');
  });

  console.log(`\nALL ${passed} CHỮA ĐỀ UNIT & FAILURE-SAFETY TESTS PASSED!`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
