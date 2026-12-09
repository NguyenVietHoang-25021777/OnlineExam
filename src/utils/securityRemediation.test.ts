import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createServiceAccountJwt,
  fromFirestoreRestDocument,
  parseServiceAccountFromEnv,
  persistFinalizedAttemptFailClosed,
  toFirestoreRestDocument,
} from './firestoreAdminClient';
import {
  authorizeTeacherManualGrade,
  filterAttemptsForCaller,
  getSupabaseAttemptObjectPath,
  mergeAuthoritativeAttempts,
  persistFinalizedAttemptUnified,
  type AuthoritativeAttemptRecord,
} from './authoritativeAttemptStore';
import {
  authorizeAdminBootstrap,
  authorizeAnswerKeyAccess,
  authorizeAttemptFinalization,
  authorizeExtractionJobAccess,
  authorizeLearningAnalysis,
  authorizeStorageDelete,
  authorizeStorageDownload,
  isPublicSafeImageObjectPath,
  isValidAttemptIdFormat,
  type AuthContext,
} from './serverAuthPolicy';
import {
  buildProtectedAnswerKeyDocument,
  gradeExaminationSubmission,
  mergeAnswerKeysIntoExamination,
  stripAnswerKeysFromExamination,
} from './examStandard';
import type { Examination } from '../types';

const rootDir = process.cwd();

const adminUser: AuthContext = { uid: 'admin_1', email: 'admin@example.com', role: 'admin' };
const teacherA: AuthContext = { uid: 'teacher_a', email: 'ta@example.com', role: 'teacher' };
const teacherB: AuthContext = { uid: 'teacher_b', email: 'tb@example.com', role: 'teacher' };
const studentA: AuthContext = { uid: 'student_a', email: 'sa@example.com', role: 'student' };

// 1. Unauthenticated answer-key access is denied
{
  const res = authorizeAnswerKeyAccess({ caller: null, examTeacherId: 'teacher_a' });
  assert.equal(res.allowed, false);
  assert.equal(res.statusCode, 401);
}

// 2. Student answer-key read/write access is denied before release
{
  const res = authorizeAnswerKeyAccess({ caller: studentA, examTeacherId: 'teacher_a' });
  assert.equal(res.allowed, false);
  assert.equal(res.statusCode, 403);
}

// 3. Cross-teacher answer-key access/overwrite is denied; owner teacher and admin allowed
{
  const crossTeacher = authorizeAnswerKeyAccess({ caller: teacherB, examTeacherId: 'teacher_a' });
  assert.equal(crossTeacher.allowed, false);
  assert.equal(crossTeacher.statusCode, 403);

  const owner = authorizeAnswerKeyAccess({ caller: teacherA, examTeacherId: 'teacher_a' });
  assert.equal(owner.allowed, true);

  const admin = authorizeAnswerKeyAccess({ caller: adminUser, examTeacherId: 'teacher_a' });
  assert.equal(admin.allowed, true);
}

// 4 & 5. Unauthenticated admin bootstrap and student admin escalation are denied
{
  const anon = authorizeAdminBootstrap({ caller: null, bootstrapLocked: false });
  assert.equal(anon.allowed, false);
  assert.equal(anon.statusCode, 401);

  const stu = authorizeAdminBootstrap({ caller: studentA, bootstrapLocked: false });
  assert.equal(stu.allowed, false);
  assert.equal(stu.statusCode, 403);

  const teacher = authorizeAdminBootstrap({ caller: teacherA, bootstrapLocked: false });
  assert.equal(teacher.allowed, false);
  assert.equal(teacher.statusCode, 403);

  const locked = authorizeAdminBootstrap({ caller: adminUser, bootstrapLocked: true });
  assert.equal(locked.allowed, false);
  assert.equal(locked.statusCode, 403);
}

// 6. Unauthorized signed downloads are denied (private answer keys, cross-student submissions, exam-documents, traversal)
{
  assert.equal(
    authorizeStorageDownload({ caller: null, objectPath: 'attachments/a1/teacher_a/f.pdf' }).statusCode,
    401
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'private/exam-answer-keys/exam_1.json' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: teacherA, objectPath: 'private/exam-answer-keys/exam_1.json' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'exam-documents/teacher_a/raw_exam.pdf' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'submissions/asg_1/student_b/work.pdf' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'submissions/asg_1/student_a/work.pdf' }).allowed,
    true
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: 'attachments/asg_1/teacher_a/hw.pdf' }).allowed,
    true
  );
  assert.equal(
    authorizeStorageDownload({ caller: teacherB, objectPath: 'exam-documents/teacher_a/raw_exam.pdf' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDownload({ caller: studentA, objectPath: '../private/exam-answer-keys/exam_1.json' }).statusCode,
    400
  );
  // Public-safe image check for <img> rendering
  assert.equal(isPublicSafeImageObjectPath('question-images/teacher_a/q1.png'), true);
  assert.equal(isPublicSafeImageObjectPath('private/exam-answer-keys/exam_1.json'), false);
  assert.equal(isPublicSafeImageObjectPath('submissions/asg_1/student_a/img.png'), false);
}

// 7. Unauthorized file deletions are denied
{
  assert.equal(
    authorizeStorageDelete({ caller: null, objectPath: 'attachments/a1/teacher_a/hw.pdf' }).statusCode,
    401
  );
  assert.equal(
    authorizeStorageDelete({ caller: studentA, objectPath: 'attachments/a1/teacher_a/hw.pdf', recordUploadedBy: 'teacher_a' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDelete({ caller: studentA, objectPath: 'submissions/a1/student_b/hw.pdf', recordUploadedBy: 'student_b' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDelete({ caller: teacherA, objectPath: 'private/exam-answer-keys/exam_1.json' }).statusCode,
    403
  );
  assert.equal(
    authorizeStorageDelete({ caller: studentA, objectPath: 'submissions/a1/student_a/hw.pdf', recordUploadedBy: 'student_a' }).allowed,
    true
  );
}

// 8. AI extraction job & learning analysis cross-user / unauthenticated access denied
{
  assert.equal(authorizeExtractionJobAccess({ caller: null, jobTeacherId: 'teacher_a' }).statusCode, 401);
  assert.equal(authorizeExtractionJobAccess({ caller: studentA, jobTeacherId: 'teacher_a' }).statusCode, 403);
  assert.equal(authorizeExtractionJobAccess({ caller: teacherB, jobTeacherId: 'teacher_a' }).statusCode, 403);
  assert.equal(authorizeExtractionJobAccess({ caller: teacherA, jobTeacherId: 'teacher_a' }).allowed, true);

  assert.equal(authorizeLearningAnalysis({ caller: null, targetStudentId: 'student_a' }).statusCode, 401);
  assert.equal(authorizeLearningAnalysis({ caller: studentA, targetStudentId: 'student_b' }).statusCode, 403);
  assert.equal(authorizeLearningAnalysis({ caller: studentA, targetStudentId: 'student_a' }).allowed, true);
  assert.equal(authorizeLearningAnalysis({ caller: teacherA, targetStudentId: 'student_a' }).allowed, true);
}

// 9. Static verification of server.ts security posture
{
  const serverSource = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
  assert.equal(
    serverSource.includes("app.use('/uploads', express.static"),
    false,
    'Private UPLOADS_ROOT must not be statically served at /uploads'
  );
  const answerKeyRouteIdx = serverSource.indexOf("app.get('/api/exams/:examId/answer-key'");
  assert.ok(answerKeyRouteIdx > 0, 'Answer key route must exist');
  const answerKeyRouteSlice = serverSource.slice(answerKeyRouteIdx, answerKeyRouteIdx + 1200);
  assert.equal(
    answerKeyRouteSlice.includes('req.query.role'),
    false,
    'Answer key endpoint must never trust req.query.role'
  );
  assert.ok(
    answerKeyRouteSlice.includes('requireTeacherOrAdmin'),
    'Answer key endpoint must enforce requireTeacherOrAdmin'
  );
  assert.equal(
    serverSource.includes("callerUid !== 'teacher_demo_nguyenviethoang'"),
    false,
    'AI extraction endpoints must not allow demo teacher unauthenticated bypass'
  );
  assert.ok(
    serverSource.includes('stripAnswerKeysFromExamination'),
    'finalize-attempt must strip client-supplied answer keys from examSnapshot'
  );
  assert.ok(
    serverSource.includes("path.resolve(__dirname, '.smartexam-runtime')"),
    'Non-Vercel runtime directory must live outside public/'
  );
}

// 10. Private runtime files removed from public/ & excluded in .gitignore
{
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public', 'uploads')),
    false,
    'public/uploads must not exist in working tree'
  );
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf-8');
  for (const requiredEntry of ['public/uploads/', '.smartexam-runtime/', '.env*', '*.pem', '*.key', '*service-account*.json']) {
    assert.ok(gitignore.includes(requiredEntry), `.gitignore missing required entry: ${requiredEntry}`);
  }
}

// 11. Vercel security headers configured
{
  const vercelJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf-8'));
  assert.ok(Array.isArray(vercelJson.headers) && vercelJson.headers.length >= 2);
  const flatHeaders = vercelJson.headers.flatMap((h: any) => h.headers || []);
  assert.ok(flatHeaders.some((h: any) => h.key === 'X-Content-Type-Options' && h.value === 'nosniff'));
  assert.ok(flatHeaders.some((h: any) => h.key === 'X-Frame-Options' && h.value === 'DENY'));
  assert.ok(flatHeaders.some((h: any) => h.key === 'Cache-Control' && String(h.value).includes('no-store')));
}

// 12. Storage rules deny private paths
{
  const storageRules = fs.readFileSync(path.join(rootDir, 'storage.rules'), 'utf-8');
  assert.ok(storageRules.includes('match /private/{allPaths=**}'));
  assert.equal(storageRules.includes('nguyenviethoang474@gmail.com'), false);
}

// 13. Firestore rules static hardening verification (Phase 1 + Phase 2)
{
  const fsRules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf-8');
  assert.equal(
    fsRules.includes('teacher_demo_nguyenviethoang'),
    false,
    'Demo teacher write backdoor must be removed from firestore.rules'
  );
  assert.equal(
    fsRules.includes('resource.data.teacherId == request.auth.uid || isTeacher()'),
    false,
    '/classes update tautology must be removed from firestore.rules'
  );
  assert.ok(
    fsRules.includes('allow list: if isAdmin();'),
    '/users and /system list access must be restricted to isAdmin()'
  );
  const usersBlockStart = fsRules.indexOf('match /users/{userId}');
  assert.ok(usersBlockStart > 0);
  const usersBlock = fsRules.slice(usersBlockStart, usersBlockStart + 300);
  assert.ok(
    usersBlock.includes('allow list: if isAdmin();'),
    '/users/{userId} must restrict list to isAdmin()'
  );
  const attemptsBlockStart = fsRules.indexOf('match /exam_attempts/{attemptId}');
  assert.ok(attemptsBlockStart > 0);
  const attemptsBlock = fsRules.slice(attemptsBlockStart, attemptsBlockStart + 4200);
  assert.ok(
    attemptsBlock.includes('request.resource.data.diff(resource.data).affectedKeys().hasOnly(['),
    '/exam_attempts must enforce affectedKeys().hasOnly allowlists for autosave and finalization'
  );
  assert.ok(
    attemptsBlock.includes('request.resource.data.studentId == request.auth.uid'),
    '/exam_attempts student create must lock studentId == request.auth.uid'
  );
  assert.ok(
    fsRules.includes("resource.data.get('objectPath', '').matches('^(attachments|question-images|materials)/.*')"),
    '/uploaded_files and /uploadedFiles must restrict student reads of teacher files to safe prefixes'
  );
  assert.ok(
    fsRules.includes("'teacherId' in request.resource.data &&") &&
      fsRules.includes('request.resource.data.teacherId == request.auth.uid'),
    '/exam_answer_keys must require teacherId == request.auth.uid on teacher writes'
  );
  // Balanced delimiter sanity check on firestore.rules & storage.rules
  for (const rulesFile of ['firestore.rules', 'storage.rules']) {
    const content = fs.readFileSync(path.join(rootDir, rulesFile), 'utf-8');
    let braces = 0;
    let parens = 0;
    let brackets = 0;
    for (const ch of content) {
      if (ch === '{') braces++;
      else if (ch === '}') braces--;
      else if (ch === '(') parens++;
      else if (ch === ')') parens--;
      else if (ch === '[') brackets++;
      else if (ch === ']') brackets--;
    }
    assert.equal(braces, 0, `${rulesFile} must have balanced braces`);
    assert.equal(parens, 0, `${rulesFile} must have balanced parens`);
    assert.equal(brackets, 0, `${rulesFile} must have balanced brackets`);
  }
}

// 14. Phase 2: Attempt finalization authorization (forged attemptId, cross-student, wrong examId, repeated finalization)
{
  assert.equal(isValidAttemptIdFormat('att_exam1_studentA_1'), true);
  assert.equal(isValidAttemptIdFormat('../etc/passwd'), false);
  assert.equal(isValidAttemptIdFormat('ab'), false);
  assert.equal(isValidAttemptIdFormat('has space'), false);

  assert.equal(
    authorizeAttemptFinalization({
      caller: null,
      attemptId: 'att_exam1_student_a_1',
      requestedExamId: 'exam_1',
    }).statusCode,
    401
  );

  assert.equal(
    authorizeAttemptFinalization({
      caller: studentA,
      attemptId: '../forged',
      requestedExamId: 'exam_1',
    }).statusCode,
    400
  );

  // Student tries to submit on behalf of another student
  assert.equal(
    authorizeAttemptFinalization({
      caller: studentA,
      attemptId: 'att_exam1_student_b_1',
      requestedExamId: 'exam_1',
      requestedStudentId: 'student_b',
      requestedStudentUid: 'student_b',
    }).statusCode,
    403
  );

  // Student tries to finalize another student's existing attempt record
  assert.equal(
    authorizeAttemptFinalization({
      caller: studentA,
      attemptId: 'att_exam1_student_b_1',
      requestedExamId: 'exam_1',
      requestedStudentId: 'student_a',
      requestedStudentUid: 'student_a',
      existingAttempt: {
        id: 'att_exam1_student_b_1',
        examId: 'exam_1',
        studentId: 'student_b',
        studentUid: 'student_b',
        status: 'in_progress',
      },
    }).statusCode,
    403
  );

  // Student tries to bind an attempt from exam_1 to exam_2
  assert.equal(
    authorizeAttemptFinalization({
      caller: studentA,
      attemptId: 'att_exam1_student_a_1',
      requestedExamId: 'exam_2',
      requestedStudentId: 'student_a',
      requestedStudentUid: 'student_a',
      existingAttempt: {
        id: 'att_exam1_student_a_1',
        examId: 'exam_1',
        studentId: 'student_a',
        studentUid: 'student_a',
        status: 'in_progress',
      },
    }).statusCode,
    403
  );

  // Repeated / post-finalization submission rejected with 409
  for (const terminalStatus of ['submitted', 'graded', 'timeout']) {
    const res = authorizeAttemptFinalization({
      caller: studentA,
      attemptId: 'att_exam1_student_a_1',
      requestedExamId: 'exam_1',
      requestedStudentId: 'student_a',
      requestedStudentUid: 'student_a',
      existingAttempt: {
        id: 'att_exam1_student_a_1',
        examId: 'exam_1',
        studentId: 'student_a',
        studentUid: 'student_a',
        status: terminalStatus,
      },
    });
    assert.equal(res.allowed, false);
    assert.equal(res.statusCode, 409);
    assert.equal(res.isAlreadyFinalized, true);
  }

  // Valid in_progress finalization allowed
  const validRes = authorizeAttemptFinalization({
    caller: studentA,
    attemptId: 'att_exam1_student_a_1',
    requestedExamId: 'exam_1',
    requestedStudentId: 'student_a',
    requestedStudentUid: 'student_a',
    existingAttempt: {
      id: 'att_exam1_student_a_1',
      examId: 'exam_1',
      studentId: 'student_a',
      studentUid: 'student_a',
      status: 'in_progress',
    },
  });
  assert.equal(validRes.allowed, true);
  assert.equal(validRes.statusCode, 200);
}

// 15. Phase 2: Forged client answer keys cannot award bogus scores & protected key doc carries teacherId
{
  const authoritativeExam = {
    id: 'exam_sec_test',
    teacherId: 'teacher_a',
    title: 'Security Test Exam',
    subjectName: 'Toán',
    durationMinutes: 45,
    totalPoints: 1,
    status: 'published',
    questions: [
      {
        id: 'q1',
        questionId: 'q1',
        questionType: 'multiple_choice',
        type: 'multiple_choice',
        points: 1,
        content: '2 + 2 = ?',
        correctAnswer: 'B',
        options: [
          { id: 'opt_a', label: 'A', text: '3', isCorrect: false },
          { id: 'opt_b', label: 'B', text: '4', isCorrect: true },
        ],
      },
    ],
  } as unknown as Examination;

  const protectedKey = buildProtectedAnswerKeyDocument(authoritativeExam);
  assert.equal(protectedKey.teacherId, 'teacher_a', 'Protected key doc must include teacherId');

  // Attacker forges examSnapshot claiming A is correct and submits A
  const forgedClientExam = {
    ...authoritativeExam,
    questions: [
      {
        ...authoritativeExam.questions[0],
        correctAnswer: 'A',
        options: [
          { id: 'opt_a', label: 'A', text: '3', isCorrect: true },
          { id: 'opt_b', label: 'B', text: '4', isCorrect: false },
        ],
      },
    ],
  } as unknown as Examination;

  const strippedClientExam = stripAnswerKeysFromExamination(forgedClientExam);
  const authoritativeGradingExam = mergeAnswerKeysIntoExamination(strippedClientExam, protectedKey);
  const forgedAnswerResult = gradeExaminationSubmission(authoritativeGradingExam, { q1: 'A' });
  assert.equal(forgedAnswerResult.totalScore, 0, 'Forged client answer key must never award points');

  const genuineAnswerResult = gradeExaminationSubmission(authoritativeGradingExam, { q1: 'B' });
  assert.equal(genuineAnswerResult.totalScore, 1, 'Authoritative server key must grade genuine answer accurately');
}

// 16. Phase 2: Server authoritative attempt verification & read-only admin preflight script
{
  const serverSource = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
  assert.ok(
    serverSource.includes('fetchAuthoritativeAttemptMetadata'),
    'server.ts must verify durable Firestore attempt state on finalization'
  );
  assert.ok(
    serverSource.includes('authorizeAttemptFinalization('),
    'server.ts must enforce authorizeAttemptFinalization before grading'
  );
  assert.ok(
    serverSource.includes('process.env.PRIMARY_ADMIN_EMAIL'),
    'server.ts should support PRIMARY_ADMIN_EMAIL env override'
  );

  const preflightPath = path.join(rootDir, 'scripts', 'verify-admin-preflight.ts');
  assert.equal(fs.existsSync(preflightPath), true, 'Read-only admin preflight script must exist');
  const preflightSource = fs.readFileSync(preflightPath, 'utf-8');
  assert.equal(preflightSource.includes("method: 'PATCH'"), false, 'Preflight script must not mutate Firestore');
  assert.equal(preflightSource.includes("method: 'PUT'"), false, 'Preflight script must not mutate Firestore');
  assert.equal(preflightSource.includes("method: 'DELETE'"), false, 'Preflight script must not mutate Firestore');
  assert.equal(preflightSource.includes('setDoc('), false, 'Preflight script must not write to Firestore');
  assert.equal(preflightSource.includes('updateDoc('), false, 'Preflight script must not write to Firestore');
  assert.equal(preflightSource.includes('deleteDoc('), false, 'Preflight script must not delete from Firestore');
}

// 17. Server-authoritative Firestore Admin client (SEC-005 upgrade) & Phase 2.5 artifacts
{
  // Empty env -> not configured
  assert.equal(parseServiceAccountFromEnv({}), null);

  // Ephemeral test RSA keypair (never persisted, generated in memory solely for JWT verification)
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const sampleSa = {
    project_id: 'noted-coast-bv4kj',
    client_email: 'test-sa@noted-coast-bv4kj.iam.gserviceaccount.com',
    private_key: privateKey,
  };

  // Raw JSON parsing
  const parsedRaw = parseServiceAccountFromEnv({
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sampleSa),
  });
  assert.ok(parsedRaw);
  assert.equal(parsedRaw.projectId, 'noted-coast-bv4kj');
  assert.equal(parsedRaw.clientEmail, sampleSa.client_email);
  assert.equal(parsedRaw.databaseId, 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e');

  // Base64 JSON parsing
  const parsedB64 = parseServiceAccountFromEnv({
    FIREBASE_SERVICE_ACCOUNT_JSON: Buffer.from(JSON.stringify(sampleSa), 'utf-8').toString('base64'),
  });
  assert.ok(parsedB64);
  assert.equal(parsedB64.clientEmail, sampleSa.client_email);

  // RS256 JWT signing & cryptographic signature verification
  const jwt = createServiceAccountJwt(parsedRaw, 1700000000);
  const parts = jwt.split('.');
  assert.equal(parts.length, 3);
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const sigBuf = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  assert.equal(verifier.verify(publicKey, sigBuf), true, 'Service Account JWT signature must verify');

  // Firestore REST value roundtrip
  const sampleAttempt = {
    id: 'att_1',
    score: 8.75,
    attemptNumber: 2,
    passed: true,
    answers: { q1: 'D', q2: { a: true, b: false } },
    randomizedQuestionIds: ['q1', 'q2'],
    feedback: null,
  };
  const encodedDoc = toFirestoreRestDocument(sampleAttempt);
  const decodedDoc = fromFirestoreRestDocument(encodedDoc);
  assert.deepEqual(decodedDoc, sampleAttempt);

  // Server & client fail-closed wiring (Phase 6: ZERO client-side score fallback, Supabase primary + optional Firebase Admin)
  const serverSource = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
  assert.ok(serverSource.includes('persistFinalizedAttemptUnified('));
  const finalizeIdx = serverSource.indexOf("app.post('/api/exams/finalize-attempt'");
  assert.ok(finalizeIdx > 0);
  const finalizeEndIdx = serverSource.indexOf("app.get('/api/exams/:examId/attempts'", finalizeIdx);
  const finalizeSlice = serverSource.slice(finalizeIdx, finalizeEndIdx > 0 ? finalizeEndIdx : finalizeIdx + 20000);
  assert.ok(
    finalizeSlice.indexOf('persistFinalizedAttemptUnified(') > 0 &&
      finalizeSlice.indexOf('persistFinalizedAttemptUnified(') <
        finalizeSlice.indexOf('saveAttemptsRegistry(updatedAttempts)'),
    'server.ts must persist authoritatively to durable store BEFORE saving to local attempts registry'
  );
  assert.ok(serverSource.includes("app.get('/api/exams/:examId/attempts'"));
  assert.ok(serverSource.includes("app.get('/api/exam-attempts'"));
  assert.ok(serverSource.includes("app.get('/api/exam-attempts/:attemptId'"));
  assert.ok(serverSource.includes("app.post('/api/exam-attempts/:attemptId/grade'"));

  const dbServiceSource = fs.readFileSync(path.join(rootDir, 'src', 'services', 'dbService.ts'), 'utf-8');
  const submitFnIdx = dbServiceSource.indexOf('export async function submitExamAttempt(');
  assert.ok(submitFnIdx > 0);
  const nextExportIdx = dbServiceSource.indexOf('export async function ', submitFnIdx + 40);
  const submitFnBody = dbServiceSource.slice(submitFnIdx, nextExportIdx > 0 ? nextExportIdx : submitFnIdx + 6000);
  assert.equal(
    submitFnBody.includes('gradeExaminationSubmission('),
    false,
    'submitExamAttempt must NOT contain client-side grading fallback'
  );
  assert.equal(
    submitFnBody.includes('updateDoc(doc(db, EXAM_ATTEMPTS_COLLECTION'),
    false,
    'submitExamAttempt must NOT mirror scores to Firestore from client'
  );
  assert.equal(
    submitFnBody.includes('setDoc(doc(db, EXAM_ATTEMPTS_COLLECTION'),
    false,
    'submitExamAttempt must NOT write finalized attempt scores to Firestore from client'
  );
  assert.ok(
    submitFnBody.includes('serverPersisted === true'),
    'submitExamAttempt must strictly require serverPersisted === true from backend'
  );

  // Firestore rules must completely remove student finalization mirror (Mode 2)
  const fsRulesSource = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf-8');
  const attemptsRuleStart = fsRulesSource.indexOf('match /exam_attempts/{attemptId}');
  const attemptsRuleEnd = fsRulesSource.indexOf('match /homework_submissions/{submissionId}', attemptsRuleStart);
  const attemptsRuleSlice = fsRulesSource.slice(attemptsRuleStart, attemptsRuleEnd);
  assert.equal(
    attemptsRuleSlice.includes("request.resource.data.status in ['submitted', 'graded', 'timeout']"),
    false,
    'firestore.rules must NOT allow student clients to transition exam_attempts to submitted/graded/timeout'
  );
  assert.ok(
    attemptsRuleSlice.includes("'serverPersisted'"),
    'firestore.rules must forbid student clients from writing serverPersisted'
  );

  // SEC-005 Fail-closed persistence behavior tests (missing creds, malformed JSON, invalid PEM, failed write, valid write)
  async function runFailClosedPersistenceTests() {
    const attemptPayload = { id: 'att_fc_1', examId: 'exam_1', status: 'graded', score: 9.5 };

    // 1. Missing credentials -> fail closed (503), no fallback, non-sensitive message
    const missingRes = await persistFinalizedAttemptFailClosed({
      attemptId: 'att_fc_1',
      finalizedAttempt: attemptPayload,
      env: {},
    });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.statusCode, 503);
    assert.equal(missingRes.serverPersisted, false);
    assert.equal(missingRes.reasonCode, 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE');
    assert.equal(missingRes.error?.includes('PRIVATE KEY'), false);

    // 2. Malformed JSON credentials -> fail closed (503), never echo raw input
    const badJsonRes = await persistFinalizedAttemptFailClosed({
      attemptId: 'att_fc_1',
      finalizedAttempt: attemptPayload,
      env: { FIREBASE_SERVICE_ACCOUNT_JSON: 'SECRET_MALFORMED_TOKEN_XYZ' },
    });
    assert.equal(badJsonRes.ok, false);
    assert.equal(badJsonRes.statusCode, 503);
    assert.equal(badJsonRes.serverPersisted, false);
    assert.equal(badJsonRes.error?.includes('SECRET_MALFORMED_TOKEN_XYZ'), false);

    // 3. Invalid PEM private key -> fail closed (503), never leak private key string
    const badPemRes = await persistFinalizedAttemptFailClosed({
      attemptId: 'att_fc_1',
      finalizedAttempt: attemptPayload,
      env: {
        FIREBASE_PROJECT_ID: 'noted-coast-bv4kj',
        FIREBASE_CLIENT_EMAIL: 'sa@noted-coast-bv4kj.iam.gserviceaccount.com',
        FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nCORRUPT_SECRET_MATERIAL\n-----END PRIVATE KEY-----',
      },
    });
    assert.equal(badPemRes.ok, false);
    assert.equal(badPemRes.statusCode, 503);
    assert.equal(badPemRes.serverPersisted, false);
    assert.equal(badPemRes.error?.includes('CORRUPT_SECRET_MATERIAL'), false);
    assert.equal(badPemRes.error?.includes('BEGIN PRIVATE KEY'), false);

    // 4. Valid credentials + failed Firestore Admin PATCH -> fail closed (503)
    const failedWriteRes = await persistFinalizedAttemptFailClosed({
      attemptId: 'att_fc_1',
      finalizedAttempt: attemptPayload,
      env: { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sampleSa) },
      upsertFn: async () => ({
        persisted: false,
        statusCode: 503,
        reasonCode: 'SERVER_GRADING_PERSISTENCE_FAILED',
        error: 'Firestore Admin PATCH failed (HTTP 500)',
      }),
    });
    assert.equal(failedWriteRes.ok, false);
    assert.equal(failedWriteRes.statusCode, 503);
    assert.equal(failedWriteRes.serverPersisted, false);

    // 5. Valid credentials + successful Firestore Admin PATCH -> allowed (200, serverPersisted=true)
    let persistedPayload: Record<string, unknown> | null = null;
    const okRes = await persistFinalizedAttemptFailClosed({
      attemptId: 'att_fc_1',
      finalizedAttempt: attemptPayload,
      env: { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sampleSa) },
      upsertFn: async (_col, _docId, data) => {
        persistedPayload = data;
        return { persisted: true, statusCode: 200 };
      },
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.serverPersisted, true);
    assert.equal(persistedPayload?.['serverPersisted'], true);
  }
  await runFailClosedPersistenceTests();

  // 18. Supabase Authoritative Exam Attempt Store (no Firebase Service Account required)
  {
    const validPath = getSupabaseAttemptObjectPath('exam_1', 'att_exam1_student_a_1');
    assert.equal(validPath, 'private/exam-attempts/exam_1/att_exam1_student_a_1.json');
    assert.equal(getSupabaseAttemptObjectPath('../evil', 'att_1'), null);
    assert.equal(getSupabaseAttemptObjectPath('exam_1', '../evil'), null);

    // Storage download & delete MUST deny private/exam-attempts/* for students AND teachers
    assert.equal(
      authorizeStorageDownload({ caller: studentA, objectPath: validPath! }).statusCode,
      403
    );
    assert.equal(
      authorizeStorageDownload({ caller: teacherA, objectPath: validPath! }).statusCode,
      403
    );
    assert.equal(
      authorizeStorageDelete({ caller: teacherA, objectPath: validPath! }).statusCode,
      403
    );

    // Deterministic merge: authoritative Supabase finalized attempt supersedes stale Firestore in_progress draft
    const fsDrafts: AuthoritativeAttemptRecord[] = [
      {
        id: 'att_1',
        examId: 'exam_1',
        studentId: 'student_a',
        status: 'in_progress',
        randomizedQuestionIds: ['q2', 'q1'],
        updatedAt: '2026-11-29T10:00:00Z',
      },
      {
        id: 'att_legacy',
        examId: 'exam_0',
        studentId: 'student_a',
        status: 'graded',
        score: 7.5,
        updatedAt: '2026-10-01T10:00:00Z',
      },
    ];
    const supaFinalized: AuthoritativeAttemptRecord[] = [
      {
        id: 'att_1',
        examId: 'exam_1',
        studentId: 'student_a',
        status: 'graded',
        score: 9.0,
        totalScore: 9.0,
        serverPersisted: true,
        persistenceBackend: 'supabase' as const,
        updatedAt: '2026-11-29T10:05:00Z',
      },
    ];
    const merged = mergeAuthoritativeAttempts(fsDrafts, supaFinalized);
    assert.equal(merged.length, 2, 'Historical Firestore attempts must be preserved');
    const att1 = merged.find((a) => a.id === 'att_1')!;
    assert.equal(att1.status, 'graded');
    assert.equal(att1.score, 9.0);
    assert.equal(att1.serverPersisted, true);
    assert.deepEqual(att1.randomizedQuestionIds, ['q2', 'q1']);

    // RBAC read filtering
    const sampleAll = [
      { id: 'a1', examId: 'exam_1', studentId: 'student_a', studentUid: 'student_a', teacherId: 'teacher_a', score: 9 },
      { id: 'a2', examId: 'exam_1', studentId: 'student_b', studentUid: 'student_b', teacherId: 'teacher_a', score: 6 },
      { id: 'a3', examId: 'exam_2', studentId: 'student_a', studentUid: 'student_a', teacherId: 'teacher_b', score: 8 },
    ];
    assert.equal(filterAttemptsForCaller(sampleAll, null).length, 0);
    assert.deepEqual(
      filterAttemptsForCaller(sampleAll, studentA).map((a) => a.id),
      ['a1', 'a3']
    );
    assert.deepEqual(
      filterAttemptsForCaller(sampleAll, teacherA).map((a) => a.id),
      ['a1', 'a2']
    );
    assert.equal(filterAttemptsForCaller(sampleAll, adminUser).length, 3);

    // Teacher manual grading authorization
    assert.equal(authorizeTeacherManualGrade({ caller: null, attemptTeacherId: 'teacher_a' }).statusCode, 401);
    assert.equal(authorizeTeacherManualGrade({ caller: studentA, attemptTeacherId: 'teacher_a' }).statusCode, 403);
    assert.equal(authorizeTeacherManualGrade({ caller: teacherB, attemptTeacherId: 'teacher_a' }).statusCode, 403);
    assert.equal(authorizeTeacherManualGrade({ caller: teacherA, attemptTeacherId: 'teacher_a' }).allowed, true);
    assert.equal(authorizeTeacherManualGrade({ caller: adminUser, attemptTeacherId: 'teacher_a' }).allowed, true);

    // Unified fail-closed persistence: Supabase-only works without Firebase Service Account!
    async function runUnifiedPersistTests() {
      const attempt = { id: 'att_u1', examId: 'exam_1', status: 'graded', score: 8.5 };

      // 1. Supabase-only configured (no FIREBASE_SERVICE_ACCOUNT_JSON) -> PASS with persistenceBackend='supabase'
      let savedPath = '';
      const supaOnly = await persistFinalizedAttemptUnified({
        examId: 'exam_1',
        attemptId: 'att_u1',
        finalizedAttempt: attempt,
        supabaseConfigured: true,
        firestoreConfigured: false,
        persistToSupabase: async (objPath) => {
          savedPath = objPath;
          return { persisted: true };
        },
      });
      assert.equal(supaOnly.ok, true);
      assert.equal(supaOnly.statusCode, 200);
      assert.equal(supaOnly.serverPersisted, true);
      assert.equal(supaOnly.persistenceBackend, 'supabase');
      assert.equal(savedPath, 'private/exam-attempts/exam_1/att_u1.json');

      // 2. Neither Supabase nor Firebase configured -> FAIL CLOSED (503)
      const noneConfigured = await persistFinalizedAttemptUnified({
        examId: 'exam_1',
        attemptId: 'att_u1',
        finalizedAttempt: attempt,
        supabaseConfigured: false,
        firestoreConfigured: false,
      });
      assert.equal(noneConfigured.ok, false);
      assert.equal(noneConfigured.statusCode, 503);
      assert.equal(noneConfigured.serverPersisted, false);
      assert.equal(noneConfigured.reasonCode, 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE');

      // 3. Supabase configured but upload fails (no Firebase) -> FAIL CLOSED (503)
      const supaFailed = await persistFinalizedAttemptUnified({
        examId: 'exam_1',
        attemptId: 'att_u1',
        finalizedAttempt: attempt,
        supabaseConfigured: true,
        firestoreConfigured: false,
        persistToSupabase: async () => ({ persisted: false, error: 'upload failed' }),
      });
      assert.equal(supaFailed.ok, false);
      assert.equal(supaFailed.statusCode, 503);
      assert.equal(supaFailed.serverPersisted, false);
      assert.equal(supaFailed.reasonCode, 'SERVER_GRADING_PERSISTENCE_FAILED');
    }
    await runUnifiedPersistTests();
  }

  // SEC-010: Zero hardcoded personal admin email across rules, server, and frontend auth/UI
  const sec010Files = [
    path.join(rootDir, 'firestore.rules'),
    path.join(rootDir, 'storage.rules'),
    path.join(rootDir, 'server.ts'),
    path.join(rootDir, 'src', 'context', 'AuthContext.tsx'),
    path.join(rootDir, 'src', 'components', 'views', 'AdminDashboard.tsx'),
    path.join(rootDir, 'src', 'components', 'views', 'SecurityPermissionsView.tsx'),
  ];
  for (const filePath of sec010Files) {
    const content = fs.readFileSync(filePath, 'utf-8');
    assert.equal(
      content.toLowerCase().includes('nguyenviethoang474@gmail.com'),
      false,
      `Hardcoded primary admin email must be removed from ${path.basename(filePath)}`
    );
  }

  // Firebase config & Emulator test suite & Production security verifier exist
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase.json'), 'utf-8'));
  assert.equal(firebaseJson.firestore[0].database, '(default)');
  assert.equal(firebaseJson.firestore[0].rules, 'firestore.rules');
  const firebaserc = JSON.parse(fs.readFileSync(path.join(rootDir, '.firebaserc'), 'utf-8'));
  assert.equal(firebaserc.projects.default, 'noted-coast-bv4kj');
  assert.equal(fs.existsSync(path.join(rootDir, 'scripts', 'firestore-rules-emulator.test.ts')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'scripts', 'verify-production-security.ts')), true);
  const prodVerifySrc = fs.readFileSync(path.join(rootDir, 'scripts', 'verify-production-security.ts'), 'utf-8');
  assert.equal(prodVerifySrc.includes("method: 'PATCH'"), false);
  assert.equal(prodVerifySrc.includes("method: 'DELETE'"), false);

  // 19. Vercel Node ESM compatibility guard: every relative import in server.ts and its transitive modules must end in .js
  const serverEsmFiles = [
    path.join(rootDir, 'api', 'index.ts'),
    path.join(rootDir, 'server.ts'),
    path.join(rootDir, 'src', 'utils', 'authoritativeAttemptStore.ts'),
    path.join(rootDir, 'src', 'utils', 'serverAuthPolicy.ts'),
    path.join(rootDir, 'src', 'utils', 'firestoreAdminClient.ts'),
    path.join(rootDir, 'src', 'utils', 'firebaseConfigResolver.ts'),
    path.join(rootDir, 'src', 'utils', 'serverFirebaseConfig.ts'),
    path.join(rootDir, 'src', 'utils', 'examStandard.ts'),
    path.join(rootDir, 'src', 'utils', 'latexParser.ts'),
    path.join(rootDir, 'src', 'utils', 'tikzRenderer.ts'),
    path.join(rootDir, 'src', 'utils', 'clipboardImage.ts'),
    path.join(rootDir, 'src', 'utils', 'sharedStimulus.ts'),
    path.join(rootDir, 'src', 'utils', 'examAttempts.ts'),
  ];
  const relImportRe = /from\s+['"](\.[^'"]+)['"]/g;
  for (const filePath of serverEsmFiles) {
    const src = fs.readFileSync(filePath, 'utf-8');
    let m: RegExpExecArray | null;
    while ((m = relImportRe.exec(src)) !== null) {
      const spec = m[1];
      assert.ok(
        spec.endsWith('.js') || spec.endsWith('.json'),
        `Server ESM relative import missing .js extension in ${path.basename(filePath)}: ${spec}`
      );
    }
  }
}

console.log('ALL SECURITY REMEDIATION TESTS PASSED');
