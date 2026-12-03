import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  mergeAuthoritativeAttempts,
  type AuthoritativeAttemptRecord,
} from './authoritativeAttemptStore.js';
import {
  authorizeStorageDelete,
  authorizeStorageDownload,
  isPathTraversalAttempt,
  type AuthContext,
} from './serverAuthPolicy.js';
import {
  fromFirestoreRestValue,
  parseServiceAccountFromEnv,
  toFirestoreRestValue,
} from './firestoreAdminClient.js';

const rootDir = process.cwd();

const teacherA: AuthContext = { uid: 'teacher_a', email: 'ta@example.com', role: 'teacher' };
const studentA: AuthContext = { uid: 'student_a', email: 'sa@example.com', role: 'student' };

// 1. mergeAuthoritativeAttempts: newer terminal attempt MUST NOT be overwritten by older cached serverPersisted attempt
{
  const newerManualGrade: AuthoritativeAttemptRecord = {
    id: 'att_merge_1',
    examId: 'exam_1',
    studentId: 'student_a',
    status: 'graded',
    score: 9.5,
    serverPersisted: true,
    gradedAt: '2026-12-03T10:10:00.000Z',
    updatedAt: '2026-12-03T10:10:00.000Z',
  };
  const olderCachedServerCopy: AuthoritativeAttemptRecord = {
    id: 'att_merge_1',
    examId: 'exam_1',
    studentId: 'student_a',
    status: 'graded',
    score: 7.0,
    serverPersisted: true,
    gradedAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  };

  const merged = mergeAuthoritativeAttempts([newerManualGrade], [olderCachedServerCopy]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].score, 9.5, 'Newer manual grade must win over older cached Supabase record');

  // When updatedAt is newer than gradedAt on the second record, the newer updatedAt wins
  const updatedFeedbackCopy: AuthoritativeAttemptRecord = {
    ...olderCachedServerCopy,
    score: 9.75,
    updatedAt: '2026-12-03T10:15:00.000Z',
  };
  const merged2 = mergeAuthoritativeAttempts([newerManualGrade], [updatedFeedbackCopy]);
  assert.equal(merged2[0].score, 9.75, 'Newer updatedAt timestamp must win even when gradedAt is older');

  // On exact timestamp tie, serverPersisted === true wins
  const tieNonServer: AuthoritativeAttemptRecord = {
    id: 'att_tie',
    examId: 'exam_1',
    studentId: 'student_a',
    status: 'graded',
    score: 5.0,
    updatedAt: '2026-12-03T10:00:00.000Z',
  };
  const tieServer: AuthoritativeAttemptRecord = {
    id: 'att_tie',
    examId: 'exam_1',
    studentId: 'student_a',
    status: 'graded',
    score: 8.5,
    serverPersisted: true,
    updatedAt: '2026-12-03T10:00:00.000Z',
  };
  const mergedTie = mergeAuthoritativeAttempts([tieNonServer], [tieServer]);
  assert.equal(mergedTie[0].score, 8.5, 'Server-persisted record must win timestamp ties');
}

// 2. serverAuthPolicy: case-insensitive private/protected path blocking & encoded traversal defense
{
  assert.equal(isPathTraversalAttempt('%2e./private/key.json'), true);
  assert.equal(isPathTraversalAttempt('.%2e/private/key.json'), true);
  assert.equal(isPathTraversalAttempt('attachments/a%5cb.pdf'), true);
  assert.equal(isPathTraversalAttempt('attachments/a%00.pdf'), true);

  assert.equal(
    authorizeStorageDownload({ caller: teacherA, objectPath: 'PRIVATE/exam-answer-keys/exam_1.json' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: teacherA, objectPath: 'Private/Exam-Attempts/exam_1/att_1.json' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'EXAM-DOCUMENTS/teacher_a/test.pdf' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'Submissions/asg_1/student_b/work.pdf' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDelete({ caller: teacherA, objectPath: 'PRIVATE/exam-attempts/exam_1/att_1.json' }).statusCode,
    403
  );
}

// 3. firestoreAdminClient: env var parity (FIREBASE_DATABASE_ID) & safe numeric/Date serialization
{
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const cfg = parseServiceAccountFromEnv({
    FIREBASE_PROJECT_ID: 'proj-test',
    FIREBASE_CLIENT_EMAIL: 'sa@proj-test.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: privateKey,
    FIREBASE_DATABASE_ID: 'custom-db-id',
  });
  assert.ok(cfg);
  assert.equal(cfg.databaseId, 'custom-db-id');

  // Non-safe integer (e.g. 1e21) must serialize as doubleValue, not invalid integerValue "1e+21"
  const hugeVal = toFirestoreRestValue(1e21);
  assert.equal('doubleValue' in hugeVal, true);
  assert.equal('integerValue' in hugeVal, false);

  // Safe integer still serializes as integerValue
  const safeInt = toFirestoreRestValue(42);
  assert.deepEqual(safeInt, { integerValue: '42' });

  // Date serializes as ISO stringValue, not empty mapValue
  const sampleDate = new Date('2026-12-03T07:00:00.000Z');
  const encodedDate = toFirestoreRestValue(sampleDate);
  assert.deepEqual(encodedDate, { stringValue: '2026-12-03T07:00:00.000Z' });
  assert.equal(fromFirestoreRestValue(encodedDate), '2026-12-03T07:00:00.000Z');
}

// 4. server.ts regression checks for fixed serverless, RBAC, storage, cache, and concurrency bugs
{
  const serverSource = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');

  // 4a. All /api/admin/* endpoints must use requireAdminCaller (Firestore-backed on Vercel cold starts)
  const adminRoutes = [
    "app.get('/api/admin/users'",
    "app.post('/api/admin/teachers/:uid/approve'",
    "app.post('/api/admin/teachers/:uid/reject'",
    "app.post('/api/admin/teachers/:uid/revoke'",
    "app.post('/api/admin/reconcile-teachers'",
    "app.post('/api/admin/users/:uid/status'",
    "app.get('/api/admin/stats'",
  ];
  for (const routeSig of adminRoutes) {
    const idx = serverSource.indexOf(routeSig);
    assert.ok(idx > 0, `Route must exist: ${routeSig}`);
    const slice = serverSource.slice(idx, idx + 300);
    assert.ok(
      slice.includes('requireAdminCaller(req, res)'),
      `${routeSig} must use requireAdminCaller(req, res) so Firestore admins work on cold starts`
    );
  }

  // 4b. Class request management routes must use requireTeacherOrAdmin
  for (const routeSig of [
    "app.get('/api/classes/requests'",
    "app.post('/api/classes/requests/:id/approve'",
    "app.post('/api/classes/requests/:id/reject'",
  ]) {
    const idx = serverSource.indexOf(routeSig);
    assert.ok(idx > 0, `Route must exist: ${routeSig}`);
    const slice = serverSource.slice(idx, idx + 250);
    assert.ok(
      slice.includes('requireTeacherOrAdmin(req, res)'),
      `${routeSig} must use requireTeacherOrAdmin(req, res)`
    );
  }

  // 4c. syncTeacherApprovalToFirestore must never write 'revoked' to /teacher_applications (violates firestore.rules)
  const syncStart = serverSource.indexOf('async function syncTeacherApprovalToFirestore(');
  const syncEnd = serverSource.indexOf('// --- API ROUTES ---', syncStart);
  const syncSlice = serverSource.slice(syncStart, syncEnd);
  const appPatchIdx = syncSlice.lastIndexOf('Patch matching /teacher_applications');
  assert.ok(appPatchIdx > 0, 'revoke/reject teacher_applications patch block must exist');
  const appPatchSlice = syncSlice.slice(appPatchIdx);
  assert.equal(
    appPatchSlice.includes('revoked'),
    false,
    'teacher_applications status must use rejected (allowed by firestore.rules), not revoked'
  );
  assert.ok(
    appPatchSlice.includes("status: { stringValue: 'rejected' }"),
    'teacher_applications reject/revoke sync must write status rejected'
  );

  // 4d. verify-and-save & direct-upload must not emit dead /uploads/ downloadUrl and must preserve localFilePath
  const verifyStart = serverSource.indexOf("app.post('/api/storage/verify-and-save'");
  const verifyEnd = serverSource.indexOf("app.post('/api/storage/signed-download-url'", verifyStart);
  const verifySlice = serverSource.slice(verifyStart, verifyEnd);
  assert.equal(
    verifySlice.includes('/uploads/attachments/'),
    false,
    'verify-and-save must not emit removed /uploads/ URLs'
  );
  assert.ok(
    verifySlice.includes('preservedLocalFilePath'),
    'verify-and-save must preserve localFilePath in server fallback mode'
  );

  // 4e. Answer key durable persistence fails closed (503) and uses short-TTL cache
  assert.ok(serverSource.includes('ANSWER_KEY_CACHE_TTL_MS'));
  assert.ok(serverSource.includes('ANSWER_KEY_PERSISTENCE_FAILED'));

  // 4f. finalize-attempt holds a single lock across durable checks + grading + persistence, and uses effectiveExamConfig.teacherId
  const finStart = serverSource.indexOf("app.post('/api/exams/finalize-attempt'");
  const finEnd = serverSource.indexOf("app.get('/api/exams/:examId/attempts'", finStart);
  const finSlice = serverSource.slice(finStart, finEnd);
  const lockCalls = finSlice.match(/withAttemptOperationLock\(/g) || [];
  assert.equal(
    lockCalls.length,
    1,
    'finalize-attempt must hold a single withAttemptOperationLock across check, grading, and persistence'
  );
  assert.ok(
    finSlice.includes('listAuthoritativeAttemptsForExamFromSupabase(resolvedExamId'),
    'finalize-attempt must count durable Supabase attempts when enforcing maxAttempts'
  );
  assert.equal(
    finSlice.includes('teacherId: examSnapshot?.teacherId'),
    false,
    'finalize-attempt must use authoritative effectiveExamConfig.teacherId, not untrusted examSnapshot.teacherId'
  );

  // 4g. /api/ai/extraction-jobs active job resume must be scoped to caller's teacherId or admin
  const extStart = serverSource.indexOf("app.post('/api/ai/extraction-jobs'");
  const extEnd = serverSource.indexOf("app.get('/api/ai/extraction-jobs'", extStart);
  const extSlice = serverSource.slice(extStart, extEnd);
  assert.ok(
    extSlice.includes("caller.role === 'admin' || j.teacherId === callerUid"),
    'extraction-jobs active resume must enforce teacher ownership'
  );

  // 4h. /api/grading/auto-grade must use durable answer-key loader
  const autoGradeStart = serverSource.indexOf("app.post('/api/grading/auto-grade'");
  const autoGradeEnd = serverSource.indexOf("app.post('/api/grading/essay-ai-suggestion'", autoGradeStart);
  const autoGradeSlice = serverSource.slice(autoGradeStart, autoGradeEnd);
  assert.ok(
    autoGradeSlice.includes('await loadProtectedAnswerKeyDurable(examId)'),
    '/api/grading/auto-grade must load answer keys durably across cold starts'
  );
}

console.log('ALL API BUG FIX REGRESSION TESTS PASSED');
