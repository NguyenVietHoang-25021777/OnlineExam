import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Examination } from '../types';
import type {
  CorrectionSaveResult,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
} from '../types/correction';
import {
  classifyCorrectionLoadError,
  CorrectionSelectorLoader,
  loadCorrectionSourceExaminationsWithAdapter,
  openCorrectionWorkspaceSafe,
  WORKSPACE_PERMISSION_WARNING_MESSAGE,
  type RawFirestoreDocRecord,
} from './correctionExamLoader';

// ============================================================================
// PHASE E.1 AUTOMATED TESTS (SECTION 6A: CASES 1–7, SECTION 6B: CASES 8–15)
// ============================================================================

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeRawExamDoc(
  id: string,
  teacherId: string,
  updatedAt: string,
  includeSecrets: boolean = false
): RawFirestoreDocRecord {
  return {
    id,
    data: {
      id,
      teacherId,
      title: `Đề thi ${id}`,
      description: 'Mô tả đề thi',
      subjectId: 'sub_phys',
      subjectName: 'Vật lý 12',
      status: 'draft',
      durationMinutes: 50,
      createdAt: updatedAt,
      updatedAt,
      questions: [
        {
          id: `${id}_q1`,
          type: 'multiple_choice',
          content: 'Công thức định luật II Newton là gì?',
          options: ['F = ma', 'F = mv', 'F = m/a', 'F = a/m'],
          ...(includeSecrets
            ? {
                correctAnswer: 'A',
                correctAnswers: ['A'],
                explanation: 'Đáp án bí mật không được lộ',
                solution: 'Lời giải gốc từ answer key',
                rubric: 'Thang điểm bí mật',
                gradingNotes: 'Ghi chú chấm điểm',
              }
            : {}),
        },
      ],
      ...(includeSecrets
        ? {
            answerKey: { [`${id}_q1`]: 'A' },
            studentScores: [{ studentId: 'student_1', score: 9.5 }],
            attempts: [{ id: 'att_1', studentId: 'student_1' }],
            secretField: 'must-be-stripped',
          }
        : {}),
    },
  };
}

function makeExam(id: string, teacherId: string): Examination {
  return {
    id,
    teacherId,
    title: `Đề thi ${id}`,
    subjectId: 'sub_phys',
    subjectName: 'Vật lý 12',
    classIds: [],
    durationMinutes: 50,
    totalQuestions: 1,
    totalPoints: 10,
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions: [
      {
        id: `${id}_q1`,
        subjectId: 'sub_phys',
        questionType: 'single_choice',
        type: 'single_choice',
        questionText: 'Câu hỏi mẫu',
        content: 'Câu hỏi mẫu',
        difficulty: 'medium',
        points: 10,
        createdAt: '2026-04-01T10:00:00.000Z',
        options: [
          { id: 'a', label: 'A', text: 'Phương án A', content: 'Phương án A' },
          { id: 'b', label: 'B', text: 'Phương án B', content: 'Phương án B' },
        ],
      },
    ],
    status: 'published',
    createdAt: '2026-04-01T10:00:00.000Z',
    updatedAt: '2026-04-01T10:00:00.000Z',
  };
}

function makeWorkspace(id: string, examId: string, teacherId: string): ExamCorrectionWorkspace {
  return {
    id,
    teacherId,
    examId,
    sessionKey: 'default',
    examTitleSnapshot: `Đề thi ${examId}`,
    subjectId: 'sub_phys',
    subjectName: 'Vật lý 12',
    sourceQuestionCount: 1,
    sourceQuestionKeys: [`${examId}_q1`],
    viewMode: 'focus',
    defaultPaperStyle: 'blank',
    autoExpandEnabled: true,
    palmRejectionEnabled: false,
    zoomLevel: 1,
    questionSummaries: {},
    schemaVersion: 1,
    createdAt: '2026-04-01T10:00:00.000Z',
    updatedAt: '2026-04-01T11:00:00.000Z',
  };
}

function makeFirestoreError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

let passedTests = 0;

async function runTest(name: string, fn: () => Promise<void> | void) {
  await fn();
  passedTests += 1;
  console.log(`  ✓ ${name}`);
}

async function main() {
  console.log('Running Phase E.1 Automated Tests (Cases 1–15)...\n');

  // --------------------------------------------------------------------------
  // SECTION 6A: EXAMINATION QUERY AND ADMINISTRATOR VERIFICATION (CASES 1–7)
  // --------------------------------------------------------------------------
  console.log('Section 6A — Examination query & administrator verification:');

  // Case 1: Normal teacher queries only teacherId == authenticatedUid
  await runTest('Case 1: Normal teacher queries only teacherId == authenticatedUid', async () => {
    let verifyCalls = 0;
    let ownedQueryUids: string[] = [];
    let allQueryCalls = 0;

    const result = await loadCorrectionSourceExaminationsWithAdapter('teacher_1', false, {
      verifyFirestoreAdminDoc: async () => {
        verifyCalls += 1;
        return true;
      },
      queryOwnedExaminations: async (uid) => {
        ownedQueryUids.push(uid);
        return [
          makeRawExamDoc('exam_old', uid, '2026-04-01T08:00:00.000Z'),
          makeRawExamDoc('exam_new', uid, '2026-04-02T08:00:00.000Z'),
        ];
      },
      queryAllExaminations: async () => {
        allQueryCalls += 1;
        return [];
      },
    });

    assert.equal(verifyCalls, 0, 'Normal teacher must not probe /admins/{uid}');
    assert.equal(allQueryCalls, 0, 'Normal teacher must never run unfiltered /examinations query');
    assert.deepEqual(ownedQueryUids, ['teacher_1']);
    assert.equal(result.queryMode, 'owner_scoped');
    assert.equal(result.fellBackToOwnerScoped, false);
    assert.deepEqual(
      result.examinations.map((e) => e.id),
      ['exam_new', 'exam_old'],
      'Examinations must be sorted newest-first'
    );
  });

  // Case 2: Primary teacher with React isAdmin === true but NO /admins/{uid} document uses owner-scoped query
  await runTest(
    'Case 2: Primary teacher with React isAdmin === true but no /admins/{uid} doc uses owner-scoped query',
    async () => {
      const verifiedUids: string[] = [];
      const ownedQueryUids: string[] = [];
      let allQueryCalls = 0;

      const result = await loadCorrectionSourceExaminationsWithAdapter('primary_teacher_uid', true, {
        verifyFirestoreAdminDoc: async (uid) => {
          verifiedUids.push(uid);
          return false; // No /admins/{uid} document exists
        },
        queryOwnedExaminations: async (uid) => {
          ownedQueryUids.push(uid);
          return [makeRawExamDoc('exam_primary_1', uid, '2026-04-03T10:00:00.000Z')];
        },
        queryAllExaminations: async () => {
          allQueryCalls += 1;
          throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
        },
      });

      assert.deepEqual(verifiedUids, ['primary_teacher_uid']);
      assert.equal(allQueryCalls, 0, 'Must NOT execute unfiltered query when /admins/{uid} is absent');
      assert.deepEqual(ownedQueryUids, ['primary_teacher_uid']);
      assert.equal(result.queryMode, 'owner_scoped');
      assert.equal(result.fellBackToOwnerScoped, true);
      assert.equal(result.examinations.length, 1);
      assert.equal(result.examinations[0].id, 'exam_primary_1');
    }
  );

  // Case 3: A user with /admins/{uid} retains authorized administrator listing behavior
  await runTest(
    'Case 3: Verified admin with /admins/{uid} retains authorized administrator full listing',
    async () => {
      let ownedCalls = 0;
      let allCalls = 0;

      const result = await loadCorrectionSourceExaminationsWithAdapter('verified_admin_uid', true, {
        verifyFirestoreAdminDoc: async (uid) => uid === 'verified_admin_uid',
        queryOwnedExaminations: async () => {
          ownedCalls += 1;
          return [];
        },
        queryAllExaminations: async () => {
          allCalls += 1;
          return [
            makeRawExamDoc('exam_t1', 'teacher_1', '2026-04-01T10:00:00.000Z'),
            makeRawExamDoc('exam_t2', 'teacher_2', '2026-04-02T10:00:00.000Z'),
          ];
        },
      });

      assert.equal(allCalls, 1);
      assert.equal(ownedCalls, 0);
      assert.equal(result.queryMode, 'verified_admin');
      assert.equal(result.fellBackToOwnerScoped, false);
      assert.deepEqual(
        result.examinations.map((e) => e.id),
        ['exam_t2', 'exam_t1']
      );
    }
  );

  // Case 4: Administrator verification failure (and admin query permission-denied) falls back safely to owner-scoped query
  await runTest(
    'Case 4: Admin verification error or admin query permission-denied falls back safely to owner-scoped query',
    async () => {
      // 4a: /admins/{uid} check itself throws permission-denied
      let ownedCallsA = 0;
      let allCallsA = 0;
      const resA = await loadCorrectionSourceExaminationsWithAdapter('teacher_fallback_a', true, {
        verifyFirestoreAdminDoc: async () => {
          throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
        },
        queryOwnedExaminations: async (uid) => {
          ownedCallsA += 1;
          return [makeRawExamDoc('exam_owned_a', uid, '2026-04-01T10:00:00.000Z')];
        },
        queryAllExaminations: async () => {
          allCallsA += 1;
          return [];
        },
      });
      assert.equal(allCallsA, 0);
      assert.equal(ownedCallsA, 1);
      assert.equal(resA.queryMode, 'owner_scoped');
      assert.equal(resA.fellBackToOwnerScoped, true);
      assert.equal(resA.examinations[0].id, 'exam_owned_a');

      // 4b: /admins/{uid} returns true, but full collection query fails with permission-denied
      let ownedCallsB = 0;
      let allCallsB = 0;
      const resB = await loadCorrectionSourceExaminationsWithAdapter('teacher_fallback_b', true, {
        verifyFirestoreAdminDoc: async () => true,
        queryOwnedExaminations: async (uid) => {
          ownedCallsB += 1;
          return [makeRawExamDoc('exam_owned_b', uid, '2026-04-01T10:00:00.000Z')];
        },
        queryAllExaminations: async () => {
          allCallsB += 1;
          throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
        },
      });
      assert.equal(allCallsB, 1);
      assert.equal(ownedCallsB, 1);
      assert.equal(resB.queryMode, 'owner_scoped');
      assert.equal(resB.fellBackToOwnerScoped, true);
      assert.equal(resB.examinations[0].id, 'exam_owned_b');

      // 4c: Non-permission error (e.g. network unavailable) is NOT silently swallowed
      await assert.rejects(
        () =>
          loadCorrectionSourceExaminationsWithAdapter('admin_net_err', true, {
            verifyFirestoreAdminDoc: async () => true,
            queryOwnedExaminations: async () => [],
            queryAllExaminations: async () => {
              throw makeFirestoreError('unavailable', 'The service is currently unavailable.');
            },
          }),
        /unavailable/i
      );
    }
  );

  // Case 5: No unverified client-side role can trigger an unfiltered query
  await runTest(
    'Case 5: No unverified client-side role (PRIMARY_TEACHER_EMAIL, React isAdmin, users.role) can trigger unfiltered query',
    async () => {
      // Even with requestAdminScope = true, unless verifyFirestoreAdminDoc confirms /admins/{uid}, unfiltered query never runs
      let unfilteredCalled = false;
      for (const fakeRoleFlag of [false, true]) {
        const res = await loadCorrectionSourceExaminationsWithAdapter('client_role_admin', fakeRoleFlag, {
          verifyFirestoreAdminDoc: async () => false,
          queryOwnedExaminations: async (uid) => [
            makeRawExamDoc('exam_safe', uid, '2026-04-01T10:00:00.000Z'),
          ],
          queryAllExaminations: async () => {
            unfilteredCalled = true;
            return [];
          },
        });
        assert.equal(res.queryMode, 'owner_scoped');
      }
      assert.equal(unfilteredCalled, false);

      // Static verification of src/services/correctionService.ts (comments stripped)
      const serviceSourceRaw = fs.readFileSync(
        path.resolve('src/services/correctionService.ts'),
        'utf8'
      );
      const serviceCodeOnly = serviceSourceRaw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      assert.ok(
        serviceCodeOnly.includes("doc(db, 'admins', cleanUid)"),
        'correctionService.ts must verify /admins/{uid} directly'
      );
      assert.ok(
        serviceCodeOnly.includes("where('teacherId', '==', ownerUid)"),
        'correctionService.ts must enforce where(teacherId == ownerUid)'
      );
      assert.ok(
        !serviceCodeOnly.includes('PRIMARY_TEACHER_EMAIL'),
        'correctionService.ts must never trust PRIMARY_TEACHER_EMAIL for unfiltered queries'
      );
      assert.ok(
        !serviceCodeOnly.includes("where('createdBy'") && !serviceCodeOnly.includes("where('ownerId'"),
        'correctionService.ts must preserve teacherId schema without inventing createdBy/ownerId fallbacks'
      );
    }
  );

  // Case 6: Returned examination data is sanitized
  await runTest(
    'Case 6: Returned examination data is strictly sanitized (answer keys & extra fields stripped)',
    async () => {
      const res = await loadCorrectionSourceExaminationsWithAdapter('teacher_1', false, {
        verifyFirestoreAdminDoc: async () => false,
        queryOwnedExaminations: async (uid) => [
          makeRawExamDoc('exam_with_secrets', uid, '2026-04-04T10:00:00.000Z', true),
        ],
        queryAllExaminations: async () => [],
      });

      assert.equal(res.examinations.length, 1);
      const exam = res.examinations[0] as unknown as Record<string, unknown>;
      assert.equal(exam.id, 'exam_with_secrets');
      assert.equal(exam.answerKey, undefined, 'Top-level answerKey must be stripped');
      assert.equal(exam.studentScores, undefined, 'Top-level studentScores must be stripped');
      assert.equal(exam.attempts, undefined, 'Top-level attempts must be stripped');
      assert.equal(exam.secretField, undefined, 'Unknown top-level fields must be stripped');

      const q0 = (exam.questions as Array<Record<string, unknown>>)[0];
      assert.equal(q0.id, 'exam_with_secrets_q1');
      assert.equal(q0.correctAnswer, undefined, 'Question correctAnswer must be stripped');
      assert.equal(q0.correctAnswers, undefined, 'Question correctAnswers must be stripped');
      assert.equal(q0.explanation, undefined, 'Question explanation must be stripped');
      assert.equal(q0.solution, undefined, 'Question solution must be stripped');
      assert.equal(q0.rubric, undefined, 'Question rubric must be stripped');
      assert.equal(q0.gradingNotes, undefined, 'Question gradingNotes must be stripped');
    }
  );

  // Case 7: No answer-key or student-submission data is fetched
  await runTest(
    'Case 7: Correction loader never fetches answer keys, exam attempts, or homework submissions',
    () => {
      const filesToAudit = [
        'src/services/correctionService.ts',
        'src/utils/correctionExamLoader.ts',
        'src/components/correction/CorrectionExamSelector.tsx',
      ];
      for (const relPath of filesToAudit) {
        const raw = fs.readFileSync(path.resolve(relPath), 'utf8');
        // Strip single-line and block comments before checking executable code
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\/\/.*$/gm, '');
        assert.ok(
          !codeOnly.includes('exam_answer_keys'),
          `${relPath} must never reference exam_answer_keys in code`
        );
        assert.ok(
          !codeOnly.includes('/api/exams/'),
          `${relPath} must never call /api/exams/* answer-key endpoints`
        );
        assert.ok(
          !codeOnly.includes('exam_attempts'),
          `${relPath} must never reference exam_attempts in code`
        );
        assert.ok(
          !codeOnly.includes('homework_submissions'),
          `${relPath} must never reference homework_submissions in code`
        );
        assert.ok(
          !codeOnly.includes('dbService'),
          `${relPath} must never import/call dbService (e.g. dbService.fetchExaminations)`
        );
      }
    }
  );

  // --------------------------------------------------------------------------
  // SECTION 6B: EXAMINATION AND WORKSPACE LOADING INDEPENDENCE (CASES 8–15)
  // --------------------------------------------------------------------------
  console.log('\nSection 6B — Examination & workspace loading independence:');

  // Case 8: Both queries succeed -> both examination list and workspace metadata render
  await runTest('Case 8: Both queries succeed — examinations and workspaces both populate', async () => {
    const loader = new CorrectionSelectorLoader({
      fetchExaminations: async () => [makeExam('exam_1', 't1'), makeExam('exam_2', 't1')],
      fetchWorkspaces: async () => [makeWorkspace('cw_1', 'exam_1', 't1')],
    });

    await loader.loadAll();
    const state = loader.getState();

    assert.equal(state.examinations.loading, false);
    assert.equal(state.examinations.error, null);
    assert.equal(state.examinations.hasLoadedOnce, true);
    assert.equal(state.examinations.data.length, 2);

    assert.equal(state.workspaces.loading, false);
    assert.equal(state.workspaces.error, null);
    assert.equal(state.workspaces.hasLoadedOnce, true);
    assert.equal(state.workspaces.data.length, 1);
  });

  // Case 9: Examination query succeeds, workspace query returns permission-denied -> exams render & warning shown
  await runTest(
    'Case 9: Exams succeed + workspaces permission-denied — exams remain visible & separate warning shown',
    async () => {
      const loader = new CorrectionSelectorLoader({
        fetchExaminations: async () => [makeExam('exam_1', 't1')],
        fetchWorkspaces: async () => {
          throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
        },
      });

      await loader.loadAll();
      const state = loader.getState();

      assert.equal(state.examinations.loading, false);
      assert.equal(state.examinations.error, null, 'Examination list must NOT be marked failed');
      assert.equal(state.examinations.data.length, 1, 'Sanitized examinations must still be available');
      assert.equal(state.examinations.data[0].id, 'exam_1');

      assert.equal(state.workspaces.loading, false);
      assert.ok(state.workspaces.error, 'Workspace warning must be set');
      assert.equal(state.workspaces.error?.kind, 'permission_denied');
      assert.equal(state.workspaces.error?.message, WORKSPACE_PERMISSION_WARNING_MESSAGE);
      assert.ok(
        !state.workspaces.error?.message.includes('Không thể tải danh sách đề thi'),
        'Workspace warning must never pretend to be an exam-list failure'
      );
    }
  );

  // Case 10: Examination query fails -> examination-list error shown accurately (all error kinds)
  await runTest(
    'Case 10: Examination query failure classifies permission-denied, unauthenticated, network, and unknown errors accurately',
    async () => {
      const scenarios: Array<{
        err: unknown;
        expectedKind: 'permission_denied' | 'unauthenticated' | 'network_or_unavailable' | 'unknown';
      }> = [
        {
          err: makeFirestoreError('permission-denied', 'Missing or insufficient permissions.'),
          expectedKind: 'permission_denied',
        },
        {
          err: makeFirestoreError('unauthenticated', 'Phiên đăng nhập đã hết hạn.'),
          expectedKind: 'unauthenticated',
        },
        {
          err: makeFirestoreError('unavailable', 'Failed to get document because the client is offline.'),
          expectedKind: 'network_or_unavailable',
        },
        {
          err: new Error('Unexpected serialization failure'),
          expectedKind: 'unknown',
        },
      ];

      for (const scenario of scenarios) {
        const loader = new CorrectionSelectorLoader({
          fetchExaminations: async () => {
            throw scenario.err;
          },
          fetchWorkspaces: async () => [makeWorkspace('cw_1', 'exam_1', 't1')],
        });

        await loader.loadAll();
        const state = loader.getState();

        assert.equal(state.examinations.loading, false);
        assert.equal(state.examinations.hasLoadedOnce, false, 'Error must not look like empty loaded list');
        assert.equal(state.examinations.error?.kind, scenario.expectedKind);
        assert.ok(state.examinations.error?.message.length);
        // Workspace channel still loaded independently
        assert.equal(state.workspaces.error, null);
        assert.equal(state.workspaces.data.length, 1);
      }
    }
  );

  // Case 11: Workspace query fails with network/unavailable -> distinct retryable workspace error
  await runTest(
    'Case 11: Workspace query fails with network/unavailable — shows distinct retryable workspace error',
    async () => {
      const loader = new CorrectionSelectorLoader({
        fetchExaminations: async () => [makeExam('exam_1', 't1')],
        fetchWorkspaces: async () => {
          throw makeFirestoreError('unavailable', 'Backend unavailable');
        },
      });

      await loader.loadAll();
      const state = loader.getState();

      assert.equal(state.examinations.error, null);
      assert.equal(state.examinations.data.length, 1);
      assert.equal(state.workspaces.error?.kind, 'network_or_unavailable');
      assert.equal(state.workspaces.error?.retryable, true);
      assert.notEqual(
        state.workspaces.error?.message,
        WORKSPACE_PERMISSION_WARNING_MESSAGE,
        'Network error message must be distinct from permission-denied warning'
      );
    }
  );

  // Case 12: Workspace retry succeeds -> warning disappears, workspaces load, exams are NOT refetched
  await runTest(
    'Case 12: Independent workspace retry succeeds — warning clears & exams are not unnecessarily reloaded',
    async () => {
      let examCalls = 0;
      let workspaceCalls = 0;
      let shouldFailWorkspaces = true;

      const loader = new CorrectionSelectorLoader({
        fetchExaminations: async () => {
          examCalls += 1;
          return [makeExam('exam_1', 't1')];
        },
        fetchWorkspaces: async () => {
          workspaceCalls += 1;
          if (shouldFailWorkspaces) {
            throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
          }
          return [makeWorkspace('cw_1', 'exam_1', 't1')];
        },
      });

      await loader.loadAll();
      assert.equal(examCalls, 1);
      assert.equal(workspaceCalls, 1);
      assert.equal(loader.getState().workspaces.error?.kind, 'permission_denied');

      // Retry ONLY workspaces after permissions are resolved
      shouldFailWorkspaces = false;
      await loader.retryWorkspaces();

      const state = loader.getState();
      assert.equal(examCalls, 1, 'Workspace retry must NOT re-fetch examinations');
      assert.equal(workspaceCalls, 2);
      assert.equal(state.workspaces.error, null, 'Workspace warning must disappear after retry succeeds');
      assert.equal(state.workspaces.data.length, 1);
      assert.equal(state.examinations.data.length, 1);

      // Also verify retryExaminations does NOT re-fetch workspaces
      await loader.retryExaminations();
      assert.equal(examCalls, 2);
      assert.equal(workspaceCalls, 2, 'Exam retry must NOT re-fetch workspaces');
    }
  );

  // Case 13: Opening an examination while workspace permissions are unavailable does not create a false workspace
  await runTest(
    'Case 13: Opening an exam while workspace permissions are unavailable fails cleanly without fabricating a workspace',
    async () => {
      const exam = makeExam('exam_1', 'teacher_1');
      let annotationLoadCalls = 0;

      // 13a: loadOrCreateWorkspace returns permission_denied
      const deniedOpen = await openCorrectionWorkspaceSafe(exam, {
        loadOrCreateWorkspace: async (): Promise<CorrectionSaveResult<ExamCorrectionWorkspace>> => ({
          ok: false,
          error: 'Bạn không có quyền truy cập hoặc lưu vào không gian chữa đề này.',
          code: 'permission_denied',
          retryable: false,
        }),
        loadWorkspaceAnnotations: async () => {
          annotationLoadCalls += 1;
          return {};
        },
      });

      assert.equal(deniedOpen.ok, false);
      assert.equal(annotationLoadCalls, 0);
      if (!deniedOpen.ok) {
        assert.equal(deniedOpen.error.kind, 'permission_denied');
        assert.equal(deniedOpen.error.retryable, true);
        assert.ok(deniedOpen.error.message.includes('exam_correction_workspaces'));
      }

      // 13b: loadOrCreateWorkspace succeeds, then annotation subcollection read fails with permission-denied
      const deniedAnn = await openCorrectionWorkspaceSafe(exam, {
        loadOrCreateWorkspace: async () => ({
          ok: true,
          data: makeWorkspace('cw_1', exam.id, 'teacher_1'),
          retryable: false,
        }),
        loadWorkspaceAnnotations: async () => {
          throw makeFirestoreError('permission-denied', 'Missing or insufficient permissions.');
        },
      });
      assert.equal(deniedAnn.ok, false);
      if (!deniedAnn.ok) {
        assert.equal(deniedAnn.error.kind, 'permission_denied');
      }

      // 13c: Once permissions are available, retry opens persisted workspace normally
      const persistedWs = makeWorkspace('cw_1', exam.id, 'teacher_1');
      const persistedAnns: Record<string, HydratedQuestionAnnotation> = {};
      const okOpen = await openCorrectionWorkspaceSafe(exam, {
        loadOrCreateWorkspace: async () => ({
          ok: true,
          data: persistedWs,
          retryable: false,
        }),
        loadWorkspaceAnnotations: async () => persistedAnns,
      });
      assert.equal(okOpen.ok, true);
      if (okOpen.ok) {
        assert.equal(okOpen.workspace.id, 'cw_1');
      }
    }
  );

  // Case 14: Stale responses do not overwrite newer results
  await runTest('Case 14: Stale responses never overwrite newer examination or workspace state', async () => {
    const staleExams = createDeferred<Examination[]>();
    const freshExams = createDeferred<Examination[]>();
    const staleWorkspaces = createDeferred<ExamCorrectionWorkspace[]>();
    const freshWorkspaces = createDeferred<ExamCorrectionWorkspace[]>();

    let examReqIdx = 0;
    let wsReqIdx = 0;

    const loader = new CorrectionSelectorLoader({
      fetchExaminations: () => {
        examReqIdx += 1;
        return examReqIdx === 1 ? staleExams.promise : freshExams.promise;
      },
      fetchWorkspaces: () => {
        wsReqIdx += 1;
        return wsReqIdx === 1 ? staleWorkspaces.promise : freshWorkspaces.promise;
      },
    });

    // Start request #1 (slow/stale)
    const p1 = loader.loadAll({ invalidateInFlight: true });
    // Role/account updates -> start request #2 (fresh) invalidating #1
    const p2 = loader.loadAll({ invalidateInFlight: true });

    // Request #2 resolves FIRST with fresh data
    freshExams.resolve([makeExam('exam_fresh', 'teacher_2')]);
    freshWorkspaces.resolve([makeWorkspace('cw_fresh', 'exam_fresh', 'teacher_2')]);
    await p2;

    assert.deepEqual(
      loader.getState().examinations.data.map((e) => e.id),
      ['exam_fresh']
    );
    assert.deepEqual(
      loader.getState().workspaces.data.map((w) => w.id),
      ['cw_fresh']
    );

    // Request #1 resolves/rejects LATE -> must be ignored completely
    staleExams.resolve([makeExam('exam_stale_should_not_appear', 'teacher_1')]);
    staleWorkspaces.reject(makeFirestoreError('permission-denied', 'Stale error'));
    await p1;

    assert.deepEqual(
      loader.getState().examinations.data.map((e) => e.id),
      ['exam_fresh'],
      'Stale examination response must not overwrite newer result'
    );
    assert.equal(
      loader.getState().workspaces.error,
      null,
      'Stale workspace rejection must not overwrite newer success state'
    );
    assert.deepEqual(
      loader.getState().workspaces.data.map((w) => w.id),
      ['cw_fresh']
    );

    // Dispose ignores any subsequent in-flight settlement
    const lateAfterDispose = createDeferred<Examination[]>();
    loader.updateDeps({
      fetchExaminations: () => lateAfterDispose.promise,
      fetchWorkspaces: async () => [],
    });
    const p3 = loader.loadExaminations({ invalidateInFlight: true });
    loader.dispose();
    lateAfterDispose.resolve([makeExam('exam_after_unmount', 'teacher_3')]);
    await p3;
    assert.deepEqual(
      loader.getState().examinations.data.map((e) => e.id),
      ['exam_fresh'],
      'Disposed loader must ignore late responses'
    );
  });

  // Case 15: Multiple rapid retries do not create duplicate concurrent requests
  await runTest(
    'Case 15: Multiple rapid retries deduplicate and never spawn duplicate concurrent requests',
    async () => {
      const examDeferred = createDeferred<Examination[]>();
      const wsDeferred = createDeferred<ExamCorrectionWorkspace[]>();
      let examCalls = 0;
      let wsCalls = 0;

      const loader = new CorrectionSelectorLoader({
        fetchExaminations: () => {
          examCalls += 1;
          return examDeferred.promise;
        },
        fetchWorkspaces: () => {
          wsCalls += 1;
          return wsDeferred.promise;
        },
      });

      // Fire 5 rapid concurrent retry/load calls while first requests are in-flight
      const calls = [
        loader.loadAll(),
        loader.loadAll(),
        loader.retryExaminations(),
        loader.retryExaminations(),
        loader.retryWorkspaces(),
        loader.retryWorkspaces(),
      ];

      assert.equal(examCalls, 1, 'Expected exactly 1 in-flight examination query');
      assert.equal(wsCalls, 1, 'Expected exactly 1 in-flight workspace query');

      examDeferred.resolve([makeExam('exam_dedup', 't1')]);
      wsDeferred.resolve([makeWorkspace('cw_dedup', 'exam_dedup', 't1')]);
      await Promise.all(calls);

      assert.equal(examCalls, 1);
      assert.equal(wsCalls, 1);
      assert.equal(loader.getState().examinations.data[0].id, 'exam_dedup');
      assert.equal(loader.getState().workspaces.data[0].id, 'cw_dedup');
    }
  );

  // Bonus sanity check on error classifier directly
  await runTest('Bonus: Error classifier handles Firestore prefixed codes and offline strings', () => {
    assert.equal(
      classifyCorrectionLoadError({ code: 'firestore/permission-denied' }, 'examinations').kind,
      'permission_denied'
    );
    assert.equal(
      classifyCorrectionLoadError({ code: 'auth/user-token-expired' }, 'workspaces').kind,
      'unauthenticated'
    );
    assert.equal(
      classifyCorrectionLoadError(new Error('Failed to fetch'), 'workspaces').kind,
      'network_or_unavailable'
    );
  });

  console.log(`\nALL PHASE E.1 UNIT TESTS PASSED! (${passedTests}/${passedTests} checks passed)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
