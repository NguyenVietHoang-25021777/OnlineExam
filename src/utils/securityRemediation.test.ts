import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  authorizeAdminBootstrap,
  authorizeAnswerKeyAccess,
  authorizeExtractionJobAccess,
  authorizeLearningAnalysis,
  authorizeStorageDelete,
  authorizeStorageDownload,
  isPublicSafeImageObjectPath,
  type AuthContext,
} from './serverAuthPolicy';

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

// 13. Firestore rules static hardening verification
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
}

console.log('ALL SECURITY REMEDIATION TESTS PASSED');
