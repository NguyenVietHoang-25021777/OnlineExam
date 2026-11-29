/**
 * End-to-end Firestore Security Rules test suite executed against the real Firebase Firestore Emulator.
 *
 * Zero external test dependencies required — uses the Firestore Emulator REST API directly
 * with emulator-accepted unsigned Firebase Auth JWTs and `Bearer owner` for fixture seeding.
 *
 * Run via:
 *   npx firebase-tools@latest emulators:exec --only firestore "npx tsx scripts/firestore-rules-emulator.test.ts"
 */
import assert from 'node:assert/strict';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'noted-coast-bv4kj';
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e';
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const BASE_URL = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const CLEAR_URL = `http://${EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;

function base64Url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function makeEmulatorToken(uid: string, email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'none', typ: 'JWT' };
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: true,
    firebase: { sign_in_provider: 'password' },
  };
  return `${base64Url(header)}.${base64Url(payload)}.`;
}

function toFirestoreValue(val: any): any {
  if (val === null) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreDoc(data: Record<string, any>) {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

async function reqDoc(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  docPath: string,
  token: string | null,
  body?: Record<string, any>,
  updateMask?: string[]
): Promise<Response> {
  const cleanPath = docPath.replace(/^\/+/, '');
  let url = `${BASE_URL}/${cleanPath}`;
  if (updateMask && updateMask.length > 0) {
    const params = updateMask.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&');
    url += `?${params}`;
  }
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(toFirestoreDoc(body)) : undefined,
  });
}

async function listCollection(col: string, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${BASE_URL}/${col}`, { method: 'GET', headers });
}

async function seedDoc(docPath: string, data: Record<string, any>) {
  const res = await reqDoc('PATCH', docPath, 'owner', data);
  assert.equal(res.ok, true, `Failed to seed ${docPath}: HTTP ${res.status} ${await res.text()}`);
}

async function clearEmulator() {
  const res = await fetch(CLEAR_URL, { method: 'DELETE' });
  assert.equal(res.ok, true, `Failed to clear emulator: HTTP ${res.status}`);
}

async function expectAllow(label: string, promise: Promise<Response>) {
  const res = await promise;
  if (!res.ok) {
    const txt = await res.text();
    assert.fail(`[EXPECTED ALLOW] ${label} failed with HTTP ${res.status}: ${txt}`);
  }
  console.log(`  ✓ ALLOW: ${label}`);
}

async function expectDeny(label: string, promise: Promise<Response>) {
  const res = await promise;
  if (res.status !== 403) {
    const txt = await res.text();
    assert.fail(`[EXPECTED DENY 403] ${label} returned HTTP ${res.status}: ${txt}`);
  }
  console.log(`  ✓ DENY:  ${label}`);
}

async function main() {
  console.log(`Running Firestore Rules Emulator Suite against ${EMULATOR_HOST} (${PROJECT_ID}/${DATABASE_ID})...`);
  await clearEmulator();

  const adminToken = makeEmulatorToken('admin_1', 'admin@example.com');
  const teacherAToken = makeEmulatorToken('teacher_a', 'ta@example.com');
  const teacherBToken = makeEmulatorToken('teacher_b', 'tb@example.com');
  const studentAToken = makeEmulatorToken('student_a', 'sa@example.com');
  const studentBToken = makeEmulatorToken('student_b', 'sb@example.com');

  const now = new Date().toISOString();

  // Seed fixtures using Emulator admin bypass (`Bearer owner`)
  await seedDoc('test/connection', { ok: true });
  await seedDoc('system/bootstrap', { locked: true });
  await seedDoc('admins/admin_1', { uid: 'admin_1', email: 'admin@example.com', createdAt: now });
  await seedDoc('teachers/teacher_a', { uid: 'teacher_a', email: 'ta@example.com', createdAt: now });
  await seedDoc('teachers/teacher_b', { uid: 'teacher_b', email: 'tb@example.com', createdAt: now });
  await seedDoc('users/student_a', { uid: 'student_a', email: 'sa@example.com', role: 'student', status: 'active', createdAt: now });
  await seedDoc('users/student_b', { uid: 'student_b', email: 'sb@example.com', role: 'student', status: 'active', createdAt: now });
  await seedDoc('students/student_a', {
    id: 'student_a',
    userId: 'student_a',
    teacherId: 'teacher_a',
    fullName: 'Student A',
    classIds: ['cls_1'],
    status: 'active',
    averageScore: 7.5,
    createdAt: now,
  });
  await seedDoc('classes/cls_1', {
    id: 'cls_1',
    teacherId: 'teacher_a',
    name: '12A1',
    code: '12A1',
    studentIds: ['student_a'],
    status: 'active',
    createdAt: now,
  });
  await seedDoc('examinations/exam_1', {
    id: 'exam_1',
    teacherId: 'teacher_a',
    title: 'Math Test 1',
    status: 'published',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });
  await seedDoc('exam_answer_keys/exam_1', {
    examId: 'exam_1',
    teacherId: 'teacher_a',
    totalPoints: 10,
    entries: { q1: { correctAnswer: 'B' } },
    updatedAt: now,
  });
  await seedDoc('uploaded_files/file_public_att', {
    fileId: 'file_public_att',
    originalName: 'hw.pdf',
    uploadedBy: 'teacher_a',
    uploadedByRole: 'teacher',
    objectPath: 'attachments/asg_1/teacher_a/hw.pdf',
    createdAt: now,
  });
  await seedDoc('uploaded_files/file_private_exam', {
    fileId: 'file_private_exam',
    originalName: 'raw_exam.pdf',
    uploadedBy: 'teacher_a',
    uploadedByRole: 'teacher',
    objectPath: 'exam-documents/teacher_a/raw_exam.pdf',
    createdAt: now,
  });
  await seedDoc('student_topic_stats/stat_a', {
    id: 'stat_a',
    studentId: 'student_a',
    subjectId: 'sub_1',
    topicId: 'top_1',
    accuracyRate: 80,
    updatedAt: now,
  });

  // 1. Anonymous access checks
  await expectAllow('Anonymous GET /test/connection', reqDoc('GET', 'test/connection', null));
  await expectDeny('Anonymous LIST /users', listCollection('users', null));
  await expectDeny('Anonymous GET /exam_answer_keys/exam_1', reqDoc('GET', 'exam_answer_keys/exam_1', null));
  await expectDeny('Anonymous GET /examinations/exam_1', reqDoc('GET', 'examinations/exam_1', null));

  // 2. PII & System List Lockdown
  await expectDeny('Student LIST /users', listCollection('users', studentAToken));
  await expectDeny('Teacher LIST /users (Phase 2)', listCollection('users', teacherAToken));
  await expectAllow('Admin LIST /users', listCollection('users', adminToken));
  await expectDeny('Student LIST /system', listCollection('system', studentAToken));
  await expectAllow('Student GET /system/bootstrap', reqDoc('GET', 'system/bootstrap', studentAToken));
  await expectAllow('Admin LIST /system', listCollection('system', adminToken));

  // 3. Anti-Privilege Escalation & Anti-Self-Enrollment
  await expectDeny(
    'Student self-escalate role -> admin in /users',
    reqDoc('PATCH', 'users/student_a', studentAToken, {
      uid: 'student_a',
      email: 'sa@example.com',
      role: 'admin',
      status: 'active',
      createdAt: now,
    })
  );
  await expectDeny(
    'Student self-modify classIds / averageScore in /students',
    reqDoc('PATCH', 'students/student_a', studentAToken, {
      id: 'student_a',
      userId: 'student_a',
      teacherId: 'teacher_a',
      fullName: 'Student A',
      classIds: ['cls_1', 'cls_secret'],
      status: 'active',
      averageScore: 100,
      createdAt: now,
    })
  );

  // 4. Answer Keys & Teacher Isolation
  await expectDeny('Student GET /exam_answer_keys/exam_1', reqDoc('GET', 'exam_answer_keys/exam_1', studentAToken));
  await expectDeny('Other Teacher GET /exam_answer_keys/exam_1', reqDoc('GET', 'exam_answer_keys/exam_1', teacherBToken));
  await expectAllow('Owner Teacher GET /exam_answer_keys/exam_1', reqDoc('GET', 'exam_answer_keys/exam_1', teacherAToken));
  await expectDeny(
    'Other Teacher overwrite /classes/cls_1',
    reqDoc('PATCH', 'classes/cls_1', teacherBToken, {
      id: 'cls_1',
      teacherId: 'teacher_a',
      name: 'Hijacked',
      code: '12A1',
      status: 'active',
      createdAt: now,
    })
  );

  // 5. Uploaded Files Prefix Scoping (Phase 2)
  await expectAllow(
    'Student GET teacher attachment metadata',
    reqDoc('GET', 'uploaded_files/file_public_att', studentAToken)
  );
  await expectDeny(
    'Student GET teacher exam-documents metadata',
    reqDoc('GET', 'uploaded_files/file_private_exam', studentAToken)
  );

  // 6. Student Analytics Delete Lockdown (Phase 2)
  await expectDeny('Teacher DELETE /student_topic_stats/stat_a', reqDoc('DELETE', 'student_topic_stats/stat_a', teacherAToken));
  await expectAllow('Admin DELETE /student_topic_stats/stat_a', reqDoc('DELETE', 'student_topic_stats/stat_a', adminToken));

  // 7. Exam Attempts Lifecycle & SEC-005 Strict No-Student-Grading Enforcement (Phase 6)
  await expectDeny(
    'Student CREATE attempt with pre-injected score',
    reqDoc('PATCH', 'exam_attempts/att_forged_1', studentAToken, {
      id: 'att_forged_1',
      examId: 'exam_1',
      studentId: 'student_a',
      studentUid: 'student_a',
      userId: 'student_a',
      teacherId: 'teacher_a',
      status: 'in_progress',
      score: 10,
      createdAt: now,
    })
  );

  await expectDeny(
    'Student CREATE attempt with pre-injected serverPersisted / graded status',
    reqDoc('PATCH', 'exam_attempts/att_forged_2', studentAToken, {
      id: 'att_forged_2',
      examId: 'exam_1',
      studentId: 'student_a',
      studentUid: 'student_a',
      userId: 'student_a',
      teacherId: 'teacher_a',
      status: 'graded',
      serverPersisted: true,
      createdAt: now,
    })
  );

  await expectAllow(
    'Student CREATE valid in_progress attempt (#1)',
    reqDoc('PATCH', 'exam_attempts/att_valid_1', studentAToken, {
      id: 'att_valid_1',
      examId: 'exam_1',
      studentId: 'student_a',
      studentUid: 'student_a',
      userId: 'student_a',
      teacherId: 'teacher_a',
      attemptNumber: 1,
      startTime: now,
      status: 'in_progress',
      answers: {},
      createdAt: now,
      updatedAt: now,
    })
  );

  await expectDeny('Student B GET Student A attempt', reqDoc('GET', 'exam_attempts/att_valid_1', studentBToken));

  await expectAllow(
    'Student autosave answers while in_progress',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { answers: { q1: 'B' }, lastSavedAt: now, updatedAt: now },
      ['answers', 'lastSavedAt', 'updatedAt']
    )
  );

  await expectDeny(
    'Student inject score during in_progress autosave',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { answers: { q1: 'B' }, score: 10, updatedAt: now },
      ['answers', 'score', 'updatedAt']
    )
  );

  await expectDeny(
    'Student inject serverPersisted during in_progress autosave',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { answers: { q1: 'B' }, serverPersisted: true, updatedAt: now },
      ['answers', 'serverPersisted', 'updatedAt']
    )
  );

  await expectDeny(
    'Student directly transition attempt to submitted (SEC-005)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { status: 'submitted', submitTime: now, updatedAt: now },
      ['status', 'submitTime', 'updatedAt']
    )
  );

  await expectDeny(
    'Student directly transition attempt to graded with forged score (SEC-005)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      {
        status: 'graded',
        submitTime: now,
        submittedAt: now,
        score: 8,
        totalScore: 8,
        maxScore: 10,
        percentage: 80,
        passed: true,
        completionTimeSeconds: 300,
        updatedAt: now,
      },
      [
        'status',
        'submitTime',
        'submittedAt',
        'score',
        'totalScore',
        'maxScore',
        'percentage',
        'passed',
        'completionTimeSeconds',
        'updatedAt',
      ]
    )
  );

  await expectDeny(
    'Student directly transition attempt to timeout (SEC-005)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { status: 'timeout', submitTime: now, updatedAt: now },
      ['status', 'submitTime', 'updatedAt']
    )
  );

  // Trusted server (Service Account / Admin credentials) authoritatively finalizes the attempt
  await expectAllow(
    'Trusted server finalizes attempt with authoritative score & serverPersisted=true',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      'owner',
      {
        status: 'graded',
        submitTime: now,
        submittedAt: now,
        score: 8,
        totalScore: 8,
        maxScore: 10,
        percentage: 80,
        passed: true,
        completionTimeSeconds: 300,
        serverPersisted: true,
        updatedAt: now,
      },
      [
        'status',
        'submitTime',
        'submittedAt',
        'score',
        'totalScore',
        'maxScore',
        'percentage',
        'passed',
        'completionTimeSeconds',
        'serverPersisted',
        'updatedAt',
      ]
    )
  );

  // Student can immediately read their own finalized score
  await expectAllow(
    'Student GET own finalized attempt immediately after server persistence',
    reqDoc('GET', 'exam_attempts/att_valid_1', studentAToken)
  );

  // Student cannot alter score or answers after server finalization
  await expectDeny(
    'Student modify score AFTER server finalization (immutability)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { score: 10, totalScore: 10, updatedAt: now },
      ['score', 'totalScore', 'updatedAt']
    )
  );
  await expectDeny(
    'Student modify answers AFTER server finalization (immutability)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      studentAToken,
      { answers: { q1: 'A' }, updatedAt: now },
      ['answers', 'updatedAt']
    )
  );

  // Teacher manual grading of essay / manually graded questions still works for owner teacher ONLY
  await expectDeny(
    'Other Teacher B manually grade Teacher A student attempt',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      teacherBToken,
      { score: 10, totalScore: 10, feedback: 'Spoofed', gradedAt: now, updatedAt: now },
      ['score', 'totalScore', 'feedback', 'gradedAt', 'updatedAt']
    )
  );
  await expectAllow(
    'Owner Teacher A manually grade student attempt (essay / review)',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_1',
      teacherAToken,
      {
        score: 9.5,
        totalScore: 9.5,
        percentage: 95,
        passed: true,
        status: 'graded',
        gradingPending: false,
        hasPendingEssayGrading: false,
        feedback: 'Trình bày tự luận tốt',
        gradedAt: now,
        updatedAt: now,
      },
      [
        'score',
        'totalScore',
        'percentage',
        'passed',
        'status',
        'gradingPending',
        'hasPendingEssayGrading',
        'feedback',
        'gradedAt',
        'updatedAt',
      ]
    )
  );

  // Retake workflow: Student starts a brand-new attempt #2 and autosaves without touching attempt #1
  await expectAllow(
    'Student CREATE retake attempt #2 (in_progress, zero score fields)',
    reqDoc('PATCH', 'exam_attempts/att_valid_2', studentAToken, {
      id: 'att_valid_2',
      examId: 'exam_1',
      studentId: 'student_a',
      studentUid: 'student_a',
      userId: 'student_a',
      teacherId: 'teacher_a',
      attemptNumber: 2,
      startTime: now,
      status: 'in_progress',
      answers: {},
      createdAt: now,
      updatedAt: now,
    })
  );
  await expectAllow(
    'Student autosave answers on retake attempt #2',
    reqDoc(
      'PATCH',
      'exam_attempts/att_valid_2',
      studentAToken,
      { answers: { q1: 'C' }, lastSavedAt: now, updatedAt: now },
      ['answers', 'lastSavedAt', 'updatedAt']
    )
  );

  // 8. Class Messages Membership & Immutability
  await expectAllow(
    'Class member student CREATE message in cls_1',
    reqDoc('PATCH', 'class_messages/msg_1', studentAToken, {
      id: 'msg_1',
      classId: 'cls_1',
      senderId: 'student_a',
      senderRole: 'student',
      content: 'Hello class',
      createdAt: now,
    })
  );
  await expectDeny(
    'Non-member student B READ message in cls_1',
    reqDoc('GET', 'class_messages/msg_1', studentBToken)
  );
  await expectDeny(
    'Student UPDATE message (must be immutable)',
    reqDoc('PATCH', 'class_messages/msg_1', studentAToken, { content: 'Edited' }, ['content'])
  );

  console.log('\nALL FIRESTORE RULES EMULATOR TESTS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
