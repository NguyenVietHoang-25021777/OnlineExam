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

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'smart-exam-84736';
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || '(default)';
const EMULATOR_HOST = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').trim();
const LOOPBACK_HOST_RE = /^(127\.0\.0\.1|localhost|\[::1\]):\d{2,5}$/i;
if (!LOOPBACK_HOST_RE.test(EMULATOR_HOST)) {
  throw new Error(
    `Refusing to run rules tests against non-loopback host "${EMULATOR_HOST}". Only local Firestore Emulator (default 127.0.0.1:8080) is permitted.`
  );
}
const BASE_URL = `http://${EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const DOC_RESOURCE_PREFIX = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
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

async function runEqualityQuery(
  col: string,
  fieldPath: string,
  value: string,
  token: string | null
): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${BASE_URL}:runQuery`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: col }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
      },
    }),
  });
}

async function commitAtomicBatch(
  writes: Array<{
    docPath: string;
    data: Record<string, any>;
    updateMask?: string[];
  }>,
  token: string | null
): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const formattedWrites = writes.map((w) => {
    const cleanPath = w.docPath.replace(/^\/+/, '');
    const writeObj: Record<string, any> = {
      update: {
        name: `${DOC_RESOURCE_PREFIX}/${cleanPath}`,
        ...toFirestoreDoc(w.data),
      },
    };
    if (w.updateMask && w.updateMask.length > 0) {
      writeObj.updateMask = { fieldPaths: w.updateMask };
    }
    return writeObj;
  });
  return fetch(`${BASE_URL}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes: formattedWrites }),
  });
}

async function seedDoc(docPath: string, data: Record<string, any>) {
  const res = await reqDoc('PATCH', docPath, 'owner', data);
  assert.equal(res.ok, true, `Failed to seed ${docPath}: HTTP ${res.status} ${await res.text()}`);
}

async function clearEmulator() {
  const res = await fetch(CLEAR_URL, { method: 'DELETE' });
  assert.equal(res.ok, true, `Failed to clear emulator: HTTP ${res.status}`);
}

let totalAssertions = 0;
let section9Assertions = 0;
let section10Assertions = 0;
let inSection9 = false;
let inSection10 = false;

async function expectAllow(label: string, promise: Promise<Response>): Promise<Response> {
  const res = await promise;
  if (!res.ok) {
    const txt = await res.text();
    assert.fail(`[EXPECTED ALLOW] ${label} failed with HTTP ${res.status}: ${txt}`);
  }
  totalAssertions += 1;
  if (inSection9) section9Assertions += 1;
  if (inSection10) section10Assertions += 1;
  console.log(`  ✓ ALLOW: ${label}`);
  return res;
}

async function expectAllowNotFound(label: string, promise: Promise<Response>): Promise<Response> {
  const res = await promise;
  if (res.status !== 404) {
    const txt = await res.text();
    assert.fail(`[EXPECTED ALLOWED 404 NOT FOUND] ${label} returned HTTP ${res.status}: ${txt}`);
  }
  totalAssertions += 1;
  if (inSection9) section9Assertions += 1;
  if (inSection10) section10Assertions += 1;
  console.log(`  ✓ ALLOW (404 absent): ${label}`);
  return res;
}

async function expectDeny(label: string, promise: Promise<Response>): Promise<Response> {
  const res = await promise;
  if (res.status !== 403) {
    const txt = await res.text();
    assert.fail(`[EXPECTED DENY 403] ${label} returned HTTP ${res.status}: ${txt}`);
  }
  totalAssertions += 1;
  if (inSection9) section9Assertions += 1;
  if (inSection10) section10Assertions += 1;
  console.log(`  ✓ DENY:  ${label}`);
  return res;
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

  // 9. Chữa đề (Exam Correction Workspaces, Per-Question Annotations & Overflow Stroke Chunks)
  inSection9 = true;
  const validWorkspaceId = 'cw_teacher_a_exam_1_abcdef0123456789';
  const validWorkspaceDoc = {
    id: validWorkspaceId,
    teacherId: 'teacher_a',
    examId: 'exam_1',
    sessionKey: 'default',
    examTitleSnapshot: 'Đề kiểm tra Vật lý',
    subjectId: 'sub_1',
    subjectName: 'Vật lý 12',
    sourceQuestionCount: 2,
    sourceQuestionKeys: ['q_1', 'q_2'],
    viewMode: 'focus',
    defaultPaperStyle: 'blank',
    autoExpandEnabled: true,
    palmRejectionEnabled: false,
    zoomLevel: 1,
    activeQuestionKey: 'q_1',
    questionSummaries: {},
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  };

  // Unauthenticated, Student, and non-owner Teacher B cannot create workspace for Teacher A's exam
  await expectDeny(
    'Unauthenticated CREATE correction workspace',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, null, validWorkspaceDoc)
  );
  await expectDeny(
    'Unauthenticated LIST correction workspaces',
    listCollection('exam_correction_workspaces', null)
  );
  await expectDeny(
    'Student CREATE correction workspace',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, studentAToken, {
      ...validWorkspaceDoc,
      teacherId: 'student_a',
    })
  );
  await expectDeny(
    'Other Teacher B CREATE correction workspace for Teacher A exam_1',
    reqDoc('PATCH', 'exam_correction_workspaces/cw_teacher_b_exam_1_1234567890abcdef', teacherBToken, {
      ...validWorkspaceDoc,
      id: 'cw_teacher_b_exam_1_1234567890abcdef',
      teacherId: 'teacher_b',
    })
  );
  await expectDeny(
    'Owner Teacher A CREATE correction workspace forging teacherId = teacher_b',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, {
      ...validWorkspaceDoc,
      teacherId: 'teacher_b',
    })
  );
  await expectDeny(
    'Owner Teacher A CREATE correction workspace with forged shadow field',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, {
      ...validWorkspaceDoc,
      injectedField: true,
    })
  );
  await expectDeny(
    'Owner Teacher A CREATE correction workspace with invalid zoomLevel = 99',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, {
      ...validWorkspaceDoc,
      zoomLevel: 99,
    })
  );
  await expectDeny(
    'Owner Teacher A CREATE correction workspace with fractional sourceQuestionCount = 2.5',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, {
      ...validWorkspaceDoc,
      sourceQuestionCount: 2.5,
    })
  );

  // Reject forged non-empty questionSummaries on workspace create
  await expectDeny(
    'Owner Teacher A CREATE correction workspace with forged non-empty questionSummaries',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, {
      ...validWorkspaceDoc,
      questionSummaries: {
        qa_q_1_abcdef0123456789: { strokeCount: 99, areaHeightPx: 420, updatedAt: now },
      },
    })
  );

  // Owner Teacher A creates, reads, and updates own workspace UI preferences
  await expectAllow(
    'Owner Teacher A CREATE correction workspace for own exam_1',
    reqDoc('PATCH', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken, validWorkspaceDoc)
  );
  await expectAllow(
    'Owner Teacher A GET own correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken)
  );
  await expectAllow(
    'Owner Teacher A UPDATE workspace viewMode & activeQuestionKey',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      { viewMode: 'notebook', activeQuestionKey: 'q_2', updatedAt: now },
      ['viewMode', 'activeQuestionKey', 'updatedAt']
    )
  );
  await expectDeny(
    'Owner Teacher A mutate server-owned questionSummaries directly on correction workspace',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      {
        questionSummaries: {
          qa_q_1_abcdef0123456789: { strokeCount: 5, areaHeightPx: 420, updatedAt: now },
        },
        updatedAt: now,
      },
      ['questionSummaries', 'updatedAt']
    )
  );
  await expectDeny(
    'Owner Teacher A mutate immutable examId on correction workspace',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      { examId: 'exam_other', updatedAt: now },
      ['examId', 'updatedAt']
    )
  );
  await expectDeny(
    'Owner Teacher A mutate immutable sessionKey on correction workspace',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      { sessionKey: 'other_session', updatedAt: now },
      ['sessionKey', 'updatedAt']
    )
  );

  // Privacy & student read-only access (commit 0895cd6):
  // - Published exams: signed-in students/users get read-only GET; all writes/deletes & anonymous reads denied.
  // - Draft exams: strictly owner teacher or admin; Student and other Teacher B GET denied.
  await expectDeny(
    'Unauthenticated GET Teacher A correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, null)
  );
  await expectAllow(
    'Student GET Teacher A correction workspace (published exam read-only)',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, studentAToken)
  );
  await expectDeny(
    'Student DELETE Teacher A correction workspace',
    reqDoc('DELETE', `exam_correction_workspaces/${validWorkspaceId}`, studentAToken)
  );
  await expectAllow(
    'Other Teacher B GET Teacher A correction workspace (published exam read-only)',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, teacherBToken)
  );
  await seedDoc('examinations/exam_draft_a', {
    id: 'exam_draft_a',
    teacherId: 'teacher_a',
    title: 'Đề nháp chưa xuất bản',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  });
  const draftWorkspaceId = 'cw_teacher_a_exam_draft_0123456789abcdef';
  await seedDoc(`exam_correction_workspaces/${draftWorkspaceId}`, {
    ...validWorkspaceDoc,
    id: draftWorkspaceId,
    examId: 'exam_draft_a',
  });
  await expectDeny(
    'Student GET Teacher A draft-exam correction workspace denied',
    reqDoc('GET', `exam_correction_workspaces/${draftWorkspaceId}`, studentAToken)
  );
  await expectDeny(
    'Other Teacher B GET Teacher A draft-exam correction workspace denied',
    reqDoc('GET', `exam_correction_workspaces/${draftWorkspaceId}`, teacherBToken)
  );
  await expectDeny(
    'Other Teacher B UPDATE Teacher A correction workspace',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherBToken,
      { viewMode: 'focus', updatedAt: now },
      ['viewMode', 'updatedAt']
    )
  );
  await expectDeny(
    'Other Teacher B DELETE Teacher A correction workspace',
    reqDoc('DELETE', `exam_correction_workspaces/${validWorkspaceId}`, teacherBToken)
  );

  // Direct client DELETE of workspace is denied (must cascade through server endpoint)
  await expectDeny(
    'Owner Teacher A direct client DELETE own correction workspace (server cascade-delete required)',
    reqDoc('DELETE', `exam_correction_workspaces/${validWorkspaceId}`, teacherAToken)
  );
  await expectDeny(
    'Admin direct client DELETE correction workspace (server cascade-delete required)',
    reqDoc('DELETE', `exam_correction_workspaces/${validWorkspaceId}`, adminToken)
  );

  // Admin policy: Admin can read & update Teacher A's workspace preferences while schema & immutability hold
  await expectAllow(
    'Admin GET Teacher A correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, adminToken)
  );
  await expectAllow(
    'Admin UPDATE Teacher A correction workspace viewMode',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      adminToken,
      { viewMode: 'focus', updatedAt: now },
      ['viewMode', 'updatedAt']
    )
  );

  // Per-question annotation subcollection (Phase E.3B Client SDK + Hardened Rules + OCC + getAfter Atomicity)
  const validAnnId = 'qa_q_1_abcdef0123456789';
  const validAnnPath = `exam_correction_workspaces/${validWorkspaceId}/question_annotations/${validAnnId}`;
  const validTextStroke = {
    id: 'txt_phase_c_1',
    tool: 'text',
    color: '#0F172A',
    width: 1,
    opacity: 1,
    points: [40, 60, 0.5],
    bbox: { minX: 40, minY: 60, maxX: 180, maxY: 85 },
    text: 'Áp dụng định luật bảo toàn năng lượng',
    fontSize: 18,
    createdAtMs: 1700000000000,
    updatedAtMs: 1700000001000,
  };
  const validHighlighterStroke = {
    id: 'hl_phase_c_1',
    tool: 'highlighter',
    color: '#FDE047',
    width: 18,
    opacity: 0.34,
    blendMode: 'multiply',
    points: [10, 20, 0.5, 120, 22, 0.5],
    bbox: { minX: 10, minY: 20, maxX: 120, maxY: 22 },
    createdAtMs: 1700000000000,
  };
  const validInlineAnnV1 = {
    id: validAnnId,
    workspaceId: validWorkspaceId,
    teacherId: 'teacher_a',
    examId: 'exam_1',
    questionKey: 'q_1',
    sourceQuestionId: 'q_1',
    questionStemFingerprint: 'aabbccddeeff',
    areaHeightPx: 420,
    minHeightPx: 220,
    paperStyle: 'blank',
    strokes: [validTextStroke, validHighlighterStroke],
    overflowChunkCount: 0,
    chunkGeneration: 'none',
    strokeCount: 2,
    inlineByteSizeEstimate: 350,
    totalByteSizeEstimate: 350,
    contentMaxY: 85,
    revision: 1,
    schemaVersion: 1,
    updatedAt: now,
  };

  // Matrix #2, #3, #4: Unauthorized callers (Anonymous, Student, Other Teacher B) DENIED create
  await expectDeny(
    'Matrix #4: Anonymous CREATE question_annotation denied',
    reqDoc('PATCH', validAnnPath, null, validInlineAnnV1)
  );
  await expectDeny(
    'Matrix #3: Student CREATE question_annotation denied',
    reqDoc('PATCH', validAnnPath, studentAToken, validInlineAnnV1)
  );
  await expectDeny(
    'Matrix #2: Other Teacher B CREATE question_annotation in Teacher A workspace denied',
    reqDoc('PATCH', validAnnPath, teacherBToken, validInlineAnnV1)
  );

  // Matrix #5, #6, #7, #10: Forged teacherId, forged examId, invalid fields, bad initial revision DENIED
  await expectDeny(
    'Matrix #5: Owner Teacher A CREATE annotation with forged teacherId denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, teacherId: 'teacher_b' })
  );
  await expectDeny(
    'Matrix #6: Owner Teacher A CREATE annotation with forged examId denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, examId: 'exam_forged' })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with shadow field denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, injectedFlag: true })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with invalid areaHeightPx > 12000 denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, areaHeightPx: 99999 })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with minHeightPx > areaHeightPx denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, areaHeightPx: 300, minHeightPx: 400 })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with invalid paperStyle denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, paperStyle: 'invalid_style' })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with mismatched inline strokeCount denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, strokeCount: 99 })
  );
  await expectDeny(
    'Matrix #7: Owner Teacher A CREATE annotation with malformed tail stroke tool denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, {
      ...validInlineAnnV1,
      strokes: [validTextStroke, { ...validHighlighterStroke, tool: 'script_inject' }],
    })
  );
  await expectDeny(
    'Matrix #10: Owner Teacher A CREATE annotation with initial revision != 1 denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, revision: 2 })
  );

  // Summary-only spoof BEFORE annotation exists MUST BE DENIED
  await expectDeny(
    'Summary-only spoof (non-existent annotation) denied',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      {
        questionSummaries: {
          [validAnnId]: { strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: now },
        },
        lastUpdatedQuestionDocId: validAnnId,
        updatedAt: now,
      },
      ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt']
    )
  );

  // Atomic CREATE batch with mismatched summary fields MUST BE DENIED
  await expectDeny(
    'Atomic CREATE annotation + forged summary strokeCount mismatch denied',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: validInlineAnnV1 },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 999, areaHeightPx: 420, revision: 1, updatedAt: now },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: now,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    )
  );

  // Matrix #1 + Atomicity: Owner Teacher A atomic CREATE annotation (rev 1) + matching workspace summary ALLOWED
  await expectAllow(
    'Matrix #1: Owner Teacher A atomic CREATE annotation (rev 1) + workspace summary allowed',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: validInlineAnnV1 },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: now },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: now,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    )
  );

  // Verify strict read privacy on question_annotations
  await expectAllow(
    'Owner Teacher A GET own question_annotation',
    reqDoc('GET', validAnnPath, teacherAToken)
  );
  await expectAllow(
    'Owner Teacher A LIST own workspace question_annotations',
    listCollection(`exam_correction_workspaces/${validWorkspaceId}/question_annotations`, teacherAToken)
  );
  await expectAllow(
    'Matrix #13: Verified Admin GET Teacher A question_annotation',
    reqDoc('GET', validAnnPath, adminToken)
  );
  await expectDeny(
    'Matrix #4: Anonymous GET Teacher A question_annotation denied',
    reqDoc('GET', validAnnPath, null)
  );
  await expectAllow(
    'Matrix #3: Student GET Teacher A question_annotation (published exam read-only)',
    reqDoc('GET', validAnnPath, studentAToken)
  );
  await expectAllow(
    'Matrix #2: Other Teacher B GET Teacher A question_annotation (published exam read-only)',
    reqDoc('GET', validAnnPath, teacherBToken)
  );
  await expectAllow(
    'Matrix #2: Other Teacher B LIST Teacher A question_annotations (published exam read-only)',
    listCollection(`exam_correction_workspaces/${validWorkspaceId}/question_annotations`, teacherBToken)
  );

  // Summary-only spoof AFTER annotation exists at rev 1 MUST BE DENIED (postAnn.revision != pre + 1)
  await expectDeny(
    'Summary-only spoof (existing annotation at rev 1 without updating annotation) denied',
    reqDoc(
      'PATCH',
      `exam_correction_workspaces/${validWorkspaceId}`,
      teacherAToken,
      {
        questionSummaries: {
          [validAnnId]: { strokeCount: 3, areaHeightPx: 420, revision: 1, updatedAt: now },
        },
        lastUpdatedQuestionDocId: validAnnId,
        updatedAt: now,
      },
      ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt']
    )
  );

  // Matrix #10: Stale or skipped revision updates MUST BE DENIED
  await expectDeny(
    'Matrix #10: Stale revision update (rev 1 -> rev 1) denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, revision: 1 })
  );
  await expectDeny(
    'Matrix #10: Skipped revision update (rev 1 -> rev 3) denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, { ...validInlineAnnV1, revision: 3 })
  );
  await expectDeny(
    'Matrix #7: Mutating immutable questionKey on update denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, {
      ...validInlineAnnV1,
      questionKey: 'q_tampered',
      revision: 2,
    })
  );

  // Matrix #1 + Update Atomicity: Owner Teacher A atomic UPDATE annotation (rev 1 -> 2) + summary ALLOWED
  const nowV2 = new Date(Date.now() + 1000).toISOString();
  const validInlineAnnV2 = {
    ...validInlineAnnV1,
    strokes: [validTextStroke],
    strokeCount: 1,
    areaHeightPx: 500,
    revision: 2,
    updatedAt: nowV2,
  };
  await expectAllow(
    'Matrix #1: Owner Teacher A atomic UPDATE annotation (rev 1 -> 2) + workspace summary allowed',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: validInlineAnnV2 },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 1, areaHeightPx: 500, revision: 2, updatedAt: nowV2 },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: nowV2,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    )
  );

  // Matrix #8 & #9: Immutable Copy-on-Write Stroke Chunks
  const gen1 = 'g_rev3_abc123';
  const validChunk0Id = `${gen1}_c0000`;
  const validChunk1Id = `${gen1}_c0001`;
  const validChunk0Path = `${validAnnPath}/stroke_chunks/${validChunk0Id}`;
  const validChunk1Path = `${validAnnPath}/stroke_chunks/${validChunk1Id}`;
  const validChunk0Doc = {
    id: validChunk0Id,
    workspaceId: validWorkspaceId,
    teacherId: 'teacher_a',
    examId: 'exam_1',
    questionDocId: validAnnId,
    generation: gen1,
    chunkIndex: 0,
    strokes: [validHighlighterStroke],
    strokeCount: 1,
    byteSizeEstimate: 350,
    schemaVersion: 1,
    updatedAt: nowV2,
  };
  const validChunk1Doc = {
    ...validChunk0Doc,
    id: validChunk1Id,
    chunkIndex: 1,
  };

  // Unauthorized chunk creates denied
  await expectDeny(
    'Matrix #4: Anonymous CREATE stroke chunk denied',
    reqDoc('PATCH', validChunk0Path, null, validChunk0Doc)
  );
  await expectDeny(
    'Matrix #3: Student CREATE stroke chunk denied',
    reqDoc('PATCH', validChunk0Path, studentAToken, validChunk0Doc)
  );
  await expectDeny(
    'Matrix #2: Other Teacher B CREATE stroke chunk denied',
    reqDoc('PATCH', validChunk0Path, teacherBToken, validChunk0Doc)
  );
  await expectDeny(
    'Matrix #5: Forged teacherId on stroke chunk denied',
    reqDoc('PATCH', validChunk0Path, teacherAToken, { ...validChunk0Doc, teacherId: 'teacher_b' })
  );
  await expectDeny(
    'Matrix #6: Forged examId on stroke chunk denied',
    reqDoc('PATCH', validChunk0Path, teacherAToken, { ...validChunk0Doc, examId: 'exam_other' })
  );

  // Matrix #8: Oversized or empty chunks denied
  await expectDeny(
    'Matrix #8: Oversized chunk byteSizeEstimate > 550000 denied',
    reqDoc('PATCH', validChunk0Path, teacherAToken, { ...validChunk0Doc, byteSizeEstimate: 600000 })
  );
  await expectDeny(
    'Matrix #8: Empty chunk strokes.size() == 0 denied',
    reqDoc('PATCH', validChunk0Path, teacherAToken, { ...validChunk0Doc, strokes: [], strokeCount: 0 })
  );
  await expectDeny(
    'Matrix #8: Chunk index > 31 denied',
    reqDoc('PATCH', `${validAnnPath}/stroke_chunks/${gen1}_c0032`, teacherAToken, {
      ...validChunk0Doc,
      id: `${gen1}_c0032`,
      chunkIndex: 32,
    })
  );

  // Matrix #9: Invalid generation ID or chunkId mismatch denied
  await expectDeny(
    'Matrix #9: Invalid generation format denied',
    reqDoc('PATCH', `${validAnnPath}/stroke_chunks/badgen_c0000`, teacherAToken, {
      ...validChunk0Doc,
      id: 'badgen_c0000',
      generation: 'badgen',
    })
  );
  await expectDeny(
    'Matrix #9: Mismatched chunkId vs generation+chunkIndex denied',
    reqDoc('PATCH', `${validAnnPath}/stroke_chunks/${gen1}_c0009`, teacherAToken, {
      ...validChunk0Doc,
      id: `${gen1}_c0009`,
      chunkIndex: 0,
    })
  );

  // Publishing overflowChunkCount = 2 BEFORE boundary chunks exist MUST BE DENIED
  const nowV3 = new Date(Date.now() + 2000).toISOString();
  const overflowAnnV3 = {
    ...validInlineAnnV2,
    overflowChunkCount: 2,
    chunkGeneration: gen1,
    strokeCount: 3,
    totalByteSizeEstimate: 1050,
    revision: 3,
    updatedAt: nowV3,
  };
  await expectDeny(
    'Matrix #9: Publish overflowChunkCount=2 without boundary chunks denied',
    reqDoc('PATCH', validAnnPath, teacherAToken, overflowAnnV3)
  );

  // Owner Teacher A creates boundary chunks c0000 and c0001
  await expectAllow(
    'Matrix #1: Owner Teacher A CREATE immutable stroke chunk c0000 allowed',
    reqDoc('PATCH', validChunk0Path, teacherAToken, validChunk0Doc)
  );
  await expectAllow(
    'Matrix #1: Owner Teacher A CREATE immutable stroke chunk c0001 allowed',
    reqDoc('PATCH', validChunk1Path, teacherAToken, validChunk1Doc)
  );

  // Matrix #9: Chunks are strictly immutable (UPDATE denied even for owner/admin)
  await expectDeny(
    'Matrix #9: Owner Teacher A UPDATE existing stroke chunk denied (immutable)',
    reqDoc('PATCH', validChunk0Path, teacherAToken, { ...validChunk0Doc, updatedAt: nowV3 })
  );
  await expectDeny(
    'Matrix #9: Admin UPDATE existing stroke chunk denied (immutable)',
    reqDoc('PATCH', validChunk0Path, adminToken, { ...validChunk0Doc, updatedAt: nowV3 })
  );

  // Publish rev 3 with overflowChunkCount = 2 now SUCCEEDS atomically with summary
  await expectAllow(
    'Matrix #1: Owner Teacher A atomic publish overflow rev 3 + workspace summary allowed',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: overflowAnnV3 },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 3, areaHeightPx: 500, revision: 3, updatedAt: nowV3 },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: nowV3,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    )
  );

  // Matrix #9: Cannot inject new chunk into already-active generation gen1
  await expectDeny(
    'Matrix #9: Owner Teacher A CREATE new chunk matching active chunkGeneration denied',
    reqDoc('PATCH', `${validAnnPath}/stroke_chunks/${gen1}_c0002`, teacherAToken, {
      ...validChunk0Doc,
      id: `${gen1}_c0002`,
      chunkIndex: 2,
    })
  );

  // Matrix #11: Unauthorized deletes denied (active chunk, annotation with overflow > 0, workspace)
  await expectDeny(
    'Matrix #11: Owner Teacher A DELETE active-generation stroke chunk denied',
    reqDoc('DELETE', validChunk0Path, teacherAToken)
  );
  await expectDeny(
    'Matrix #11: Admin DELETE active-generation stroke chunk denied',
    reqDoc('DELETE', validChunk0Path, adminToken)
  );
  await expectDeny(
    'Matrix #11: Owner Teacher A DELETE annotation while overflowChunkCount > 0 denied',
    reqDoc('DELETE', validAnnPath, teacherAToken)
  );
  await expectDeny(
    'Matrix #11: Other Teacher B DELETE stroke chunk denied',
    reqDoc('DELETE', validChunk0Path, teacherBToken)
  );

  // Transition to rev 4 (inline, overflowChunkCount = 0) -> NOW old gen1 chunks CAN be deleted cleanly!
  const nowV4 = new Date(Date.now() + 3000).toISOString();
  const inlineAnnV4 = {
    ...validInlineAnnV2,
    overflowChunkCount: 0,
    chunkGeneration: 'none',
    strokeCount: 1,
    totalByteSizeEstimate: 350,
    revision: 4,
    updatedAt: nowV4,
  };
  await expectAllow(
    'Matrix #1: Owner Teacher A transition overflow -> inline (rev 4) atomically allowed',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: inlineAnnV4 },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 1, areaHeightPx: 500, revision: 4, updatedAt: nowV4 },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: nowV4,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    )
  );
  await expectAllow(
    'Matrix #1: Owner Teacher A DELETE superseded non-active chunk c0000 after publish allowed',
    reqDoc('DELETE', validChunk0Path, teacherAToken)
  );
  await expectAllow(
    'Matrix #1: Owner Teacher A DELETE superseded non-active chunk c0001 after publish allowed',
    reqDoc('DELETE', validChunk1Path, teacherAToken)
  );

  // Matrix #13: Verified Admin retains operational update ability on Teacher A annotation while respecting OCC
  const nowV5 = new Date(Date.now() + 4000).toISOString();
  await expectAllow(
    'Matrix #13: Verified Admin atomic UPDATE Teacher A annotation (rev 4 -> 5) preserving owner teacherId allowed',
    commitAtomicBatch(
      [
        { docPath: validAnnPath, data: { ...inlineAnnV4, revision: 5, updatedAt: nowV5 } },
        {
          docPath: `exam_correction_workspaces/${validWorkspaceId}`,
          data: {
            questionSummaries: {
              [validAnnId]: { strokeCount: 1, areaHeightPx: 500, revision: 5, updatedAt: nowV5 },
            },
            lastUpdatedQuestionDocId: validAnnId,
            updatedAt: nowV5,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      adminToken
    )
  );

  // Read privacy checks on stroke_chunks
  await expectAllow(
    'Owner Teacher A LIST own stroke_chunks',
    listCollection(`${validAnnPath}/stroke_chunks`, teacherAToken)
  );
  await expectDeny(
    'Matrix #4: Anonymous LIST stroke_chunks denied',
    listCollection(`${validAnnPath}/stroke_chunks`, null)
  );
  await expectAllow(
    'Matrix #3: Student LIST stroke_chunks (published exam read-only)',
    listCollection(`${validAnnPath}/stroke_chunks`, studentAToken)
  );
  await expectAllow(
    'Matrix #2: Other Teacher B LIST stroke_chunks (published exam read-only)',
    listCollection(`${validAnnPath}/stroke_chunks`, teacherBToken)
  );

  // =========================================================================
  // Phase E.3C — Adversarial Firestore Rules Tests (Groups A – G)
  // Strict single-field mutation & validator isolation; zero fixture mutation.
  // =========================================================================
  console.log('\nSection 9 (Phase E.3C) — Adversarial Schema, Type & Missing-Field Tests:');

  // Preserve the exact existing summary currently committed on validWorkspaceId (Matrix #13 rev 5)
  // so atomic batches affect ONLY the new annotation's summary key in questionSummaries.
  const existingWorkspaceSummaries = {
    [validAnnId]: { strokeCount: 1, areaHeightPx: 500, revision: 5, updatedAt: nowV5 },
  };
  const wsPath = `exam_correction_workspaces/${validWorkspaceId}`;

  const omitKey = (obj: Record<string, any>, key: string): Record<string, any> => {
    const copy: Record<string, any> = { ...obj };
    delete copy[key];
    return copy;
  };

  const makeAdversarialAnn = (
    annId: string,
    overrides: Record<string, any>,
    removeKey?: string
  ): Record<string, any> => {
    const base: Record<string, any> = {
      ...validInlineAnnV1,
      id: annId,
      questionKey: `q_${annId}`,
      sourceQuestionId: `q_${annId}`,
      ...overrides,
    };
    return removeKey ? omitKey(base, removeKey) : base;
  };

  const commitAdversarialAnnBatch = (
    annId: string,
    annData: Record<string, any>,
    summaryEntry: Record<string, any>,
    summaryUpdatedAt: string = now
  ) =>
    commitAtomicBatch(
      [
        {
          docPath: `${wsPath}/question_annotations/${annId}`,
          data: annData,
        },
        {
          docPath: wsPath,
          data: {
            questionSummaries: {
              ...existingWorkspaceSummaries,
              [annId]: summaryEntry,
            },
            lastUpdatedQuestionDocId: annId,
            updatedAt: summaryUpdatedAt,
          },
          updateMask: ['questionSummaries', 'lastUpdatedQuestionDocId', 'updatedAt'],
        },
      ],
      teacherAToken
    );

  // -------------------------------------------------------------------------
  // Group A: Annotation — `strokes` field (4 tests)
  // Valid matching summary ({ strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: now })
  // isolates rejection strictly to isValidQuestionAnnotation() `strokes` checks.
  // -------------------------------------------------------------------------
  const validGroupASummary = { strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: now };
  await expectDeny(
    'Adv A1: Annotation strokes as string denied (annotation validator)',
    commitAdversarialAnnBatch(
      'qa_adv_a1_str',
      makeAdversarialAnn('qa_adv_a1_str', { strokes: 'invalid-strokes' }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv A2: Annotation strokes as map denied (annotation validator)',
    commitAdversarialAnnBatch(
      'qa_adv_a2_map',
      makeAdversarialAnn('qa_adv_a2_map', { strokes: { invalid: true } }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv A3: Annotation strokes as null denied (annotation validator)',
    commitAdversarialAnnBatch(
      'qa_adv_a3_null',
      makeAdversarialAnn('qa_adv_a3_null', { strokes: null }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv A4: Annotation missing strokes field denied (annotation validator)',
    commitAdversarialAnnBatch(
      'qa_adv_a4_missing',
      makeAdversarialAnn('qa_adv_a4_missing', {}, 'strokes'),
      validGroupASummary
    )
  );

  // -------------------------------------------------------------------------
  // Group B: Stroke — `points` field (6 tests)
  // Single-stroke annotation (strokeCount: 1) with valid matching summary isolates
  // rejection strictly to isValidStrokePoints().
  // -------------------------------------------------------------------------
  const validSingleStrokeSummary = { strokeCount: 1, areaHeightPx: 420, revision: 1, updatedAt: now };
  const makeSingleStrokeAnn = (annId: string, stroke: Record<string, any>) =>
    makeAdversarialAnn(annId, { strokes: [stroke], strokeCount: 1 });

  await expectDeny(
    'Adv B1: Stroke points as string denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b1_str',
      makeSingleStrokeAnn('qa_adv_b1_str', { ...validTextStroke, points: 'invalid-points' }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv B2: Stroke points as map denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b2_map',
      makeSingleStrokeAnn('qa_adv_b2_map', { ...validTextStroke, points: { x: 40, y: 60 } }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv B3: Stroke points as null denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b3_null',
      makeSingleStrokeAnn('qa_adv_b3_null', { ...validTextStroke, points: null }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv B4: Stroke points with fewer than 3 elements denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b4_short',
      makeSingleStrokeAnn('qa_adv_b4_short', { ...validTextStroke, points: [40, 60] }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv B5: Stroke points length not divisible by 3 denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b5_mod3',
      makeSingleStrokeAnn('qa_adv_b5_mod3', { ...validTextStroke, points: [40, 60, 0.5, 80] }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv B6: Stroke points with string first coordinate denied (stroke points validator)',
    commitAdversarialAnnBatch(
      'qa_adv_b6_coord_str',
      makeSingleStrokeAnn('qa_adv_b6_coord_str', { ...validTextStroke, points: ['40', 60, 0.5] }),
      validSingleStrokeSummary
    )
  );

  // -------------------------------------------------------------------------
  // Group C: Stroke — `bbox` field (7 tests)
  // Single-stroke annotation with valid matching summary isolates rejection
  // strictly to isValidStrokeBbox().
  // -------------------------------------------------------------------------
  await expectDeny(
    'Adv C1: Stroke bbox missing minX denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c1_no_minx',
      makeSingleStrokeAnn('qa_adv_c1_no_minx', {
        ...validTextStroke,
        bbox: omitKey(validTextStroke.bbox, 'minX'),
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C2: Stroke bbox missing maxY denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c2_no_maxy',
      makeSingleStrokeAnn('qa_adv_c2_no_maxy', {
        ...validTextStroke,
        bbox: omitKey(validTextStroke.bbox, 'maxY'),
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C3: Stroke bbox minX as string denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c3_minx_str',
      makeSingleStrokeAnn('qa_adv_c3_minx_str', {
        ...validTextStroke,
        bbox: { ...validTextStroke.bbox, minX: '40' },
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C4: Stroke bbox minY as null denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c4_miny_null',
      makeSingleStrokeAnn('qa_adv_c4_miny_null', {
        ...validTextStroke,
        bbox: { ...validTextStroke.bbox, minY: null },
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C5: Stroke bbox maxX as boolean denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c5_maxx_bool',
      makeSingleStrokeAnn('qa_adv_c5_maxx_bool', {
        ...validTextStroke,
        bbox: { ...validTextStroke.bbox, maxX: true },
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C6: Stroke bbox maxX < minX denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c6_inverted_x',
      makeSingleStrokeAnn('qa_adv_c6_inverted_x', {
        ...validTextStroke,
        bbox: { ...validTextStroke.bbox, minX: 180, maxX: 40 },
      }),
      validSingleStrokeSummary
    )
  );
  await expectDeny(
    'Adv C7: Stroke bbox maxY > 14000 upper bound denied (stroke bbox validator)',
    commitAdversarialAnnBatch(
      'qa_adv_c7_maxy_oob',
      makeSingleStrokeAnn('qa_adv_c7_maxy_oob', {
        ...validTextStroke,
        bbox: { ...validTextStroke.bbox, maxY: 14001 },
      }),
      validSingleStrokeSummary
    )
  );

  // -------------------------------------------------------------------------
  // Group D: Stroke — numeric fields (11 tests, strictly one field mutated per test)
  // -------------------------------------------------------------------------
  const strokeNumericCases: Array<{ id: string; field: string; value: any; label: string }> = [
    { id: 'qa_adv_d1_w_str', field: 'width', value: '2', label: 'width as string' },
    { id: 'qa_adv_d2_w_null', field: 'width', value: null, label: 'width as null' },
    { id: 'qa_adv_d3_w_bool', field: 'width', value: true, label: 'width as boolean' },
    { id: 'qa_adv_d4_op_str', field: 'opacity', value: '1', label: 'opacity as string' },
    { id: 'qa_adv_d5_op_null', field: 'opacity', value: null, label: 'opacity as null' },
    { id: 'qa_adv_d6_op_bool', field: 'opacity', value: false, label: 'opacity as boolean' },
    { id: 'qa_adv_d7_ca_str', field: 'createdAtMs', value: '1700000000000', label: 'createdAtMs as string' },
    { id: 'qa_adv_d8_ca_null', field: 'createdAtMs', value: null, label: 'createdAtMs as null' },
    { id: 'qa_adv_d9_ca_bool', field: 'createdAtMs', value: true, label: 'createdAtMs as boolean' },
    { id: 'qa_adv_d10_ua_str', field: 'updatedAtMs', value: '1700000001000', label: 'updatedAtMs as string' },
    { id: 'qa_adv_d11_fs_str', field: 'fontSize', value: '18', label: 'fontSize as string' },
  ];
  for (const tc of strokeNumericCases) {
    await expectDeny(
      `Adv D (${tc.id}): Stroke ${tc.label} denied (stroke numeric validator)`,
      commitAdversarialAnnBatch(
        tc.id,
        makeSingleStrokeAnn(tc.id, { ...validTextStroke, [tc.field]: tc.value }),
        validSingleStrokeSummary
      )
    );
  }

  // -------------------------------------------------------------------------
  // Group E: Annotation — required & numeric fields (12 annotation cases)
  //          + explicit Summary validator (4 cases) & Atomic consistency (2 cases)
  //
  // Isolation strategy:
  //   - E1..E7 mutate fields NOT coupled to questionSummaries -> sent via commitAtomicBatch
  //     with a valid, matching workspace summary so rejection is strictly from isValidQuestionAnnotation().
  //   - E8..E12 mutate fields coupled to questionSummaries (areaHeightPx, strokeCount, revision, updatedAt)
  //     -> sent as direct single-document CREATE on question_annotations/{id} (zero workspace write)
  //     so rejection is strictly from question_annotations rules (never confounded by summary/atomic rules).
  //   - E13..E16 send a 100% valid annotation + mistyped summary field via commitAtomicBatch -> isolates
  //     isValidQuestionSummaryEntry().
  //   - E17..E18 send a 100% valid annotation + valid-typed mismatched summary field via commitAtomicBatch
  //     -> isolates isConsistentSummaryWithPostAnnotation().
  // -------------------------------------------------------------------------
  await expectDeny(
    'Adv E1: Annotation missing questionKey denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e1_no_qkey',
      makeAdversarialAnn('qa_adv_e1_no_qkey', {}, 'questionKey'),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E2: Annotation missing sourceQuestionId denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e2_no_srcqid',
      makeAdversarialAnn('qa_adv_e2_no_srcqid', {}, 'sourceQuestionId'),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E3: Annotation minHeightPx as null denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e3_mh_null',
      makeAdversarialAnn('qa_adv_e3_mh_null', { minHeightPx: null }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E4: Annotation overflowChunkCount as string denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e4_oc_str',
      makeAdversarialAnn('qa_adv_e4_oc_str', { overflowChunkCount: '0' }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E5: Annotation inlineByteSizeEstimate as string denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e5_ib_str',
      makeAdversarialAnn('qa_adv_e5_ib_str', { inlineByteSizeEstimate: '350' }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E6: Annotation totalByteSizeEstimate as null denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e6_tb_null',
      makeAdversarialAnn('qa_adv_e6_tb_null', { totalByteSizeEstimate: null }),
      validGroupASummary
    )
  );
  await expectDeny(
    'Adv E7: Annotation contentMaxY as string denied (annotation validator via atomic batch)',
    commitAdversarialAnnBatch(
      'qa_adv_e7_cy_str',
      makeAdversarialAnn('qa_adv_e7_cy_str', { contentMaxY: '85' }),
      validGroupASummary
    )
  );

  // Summary-coupled annotation fields isolated via direct single-doc CREATE (no workspace write)
  await expectDeny(
    'Adv E8: Annotation missing areaHeightPx denied (annotation validator isolated, no workspace write)',
    reqDoc(
      'PATCH',
      `${wsPath}/question_annotations/qa_adv_e8_no_ah`,
      teacherAToken,
      makeAdversarialAnn('qa_adv_e8_no_ah', {}, 'areaHeightPx')
    )
  );
  await expectDeny(
    'Adv E9: Annotation areaHeightPx as string denied (annotation validator isolated, no workspace write)',
    reqDoc(
      'PATCH',
      `${wsPath}/question_annotations/qa_adv_e9_ah_str`,
      teacherAToken,
      makeAdversarialAnn('qa_adv_e9_ah_str', { areaHeightPx: '420' })
    )
  );
  await expectDeny(
    'Adv E10: Annotation strokeCount as string denied (annotation validator isolated, no workspace write)',
    reqDoc(
      'PATCH',
      `${wsPath}/question_annotations/qa_adv_e10_sc_str`,
      teacherAToken,
      makeAdversarialAnn('qa_adv_e10_sc_str', { strokeCount: '2' })
    )
  );
  // Note: On create, outer guard `request.resource.data.revision == 1` short-circuits `revision: true`
  // before isValidQuestionAnnotation()'s `d.revision is int` is reached.
  await expectDeny(
    'Adv E11: Annotation revision as boolean denied (annotation create revision==1 guard isolated, no workspace write)',
    reqDoc(
      'PATCH',
      `${wsPath}/question_annotations/qa_adv_e11_rev_bool`,
      teacherAToken,
      makeAdversarialAnn('qa_adv_e11_rev_bool', { revision: true })
    )
  );
  await expectDeny(
    'Adv E12: Annotation updatedAt as number denied (annotation validator isolated, no workspace write)',
    reqDoc(
      'PATCH',
      `${wsPath}/question_annotations/qa_adv_e12_ua_num`,
      teacherAToken,
      makeAdversarialAnn('qa_adv_e12_ua_num', { updatedAt: 1700000000000 })
    )
  );

  // Explicit Summary validator isolation (100% valid annotation + invalid-typed summary field)
  await expectDeny(
    'Adv E13: Summary areaHeightPx as string denied (summary validator isolated with valid annotation)',
    commitAdversarialAnnBatch(
      'qa_adv_e13_sum_ah_str',
      makeAdversarialAnn('qa_adv_e13_sum_ah_str', {}),
      { strokeCount: 2, areaHeightPx: '420', revision: 1, updatedAt: now }
    )
  );
  await expectDeny(
    'Adv E14: Summary strokeCount as string denied (summary validator isolated with valid annotation)',
    commitAdversarialAnnBatch(
      'qa_adv_e14_sum_sc_str',
      makeAdversarialAnn('qa_adv_e14_sum_sc_str', {}),
      { strokeCount: '2', areaHeightPx: 420, revision: 1, updatedAt: now }
    )
  );
  await expectDeny(
    'Adv E15: Summary revision as boolean denied (summary validator isolated with valid annotation)',
    commitAdversarialAnnBatch(
      'qa_adv_e15_sum_rev_bool',
      makeAdversarialAnn('qa_adv_e15_sum_rev_bool', {}),
      { strokeCount: 2, areaHeightPx: 420, revision: true, updatedAt: now }
    )
  );
  await expectDeny(
    'Adv E16: Summary updatedAt as number denied (summary validator isolated with valid annotation)',
    commitAdversarialAnnBatch(
      'qa_adv_e16_sum_ua_num',
      makeAdversarialAnn('qa_adv_e16_sum_ua_num', {}),
      { strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: 1700000000000 }
    )
  );

  // Explicit Atomic consistency isolation (100% valid annotation + valid-typed but mismatched summary)
  await expectDeny(
    'Adv E17: Atomic consistency areaHeightPx mismatch denied (consistency validator isolated)',
    commitAdversarialAnnBatch(
      'qa_adv_e17_con_ah',
      makeAdversarialAnn('qa_adv_e17_con_ah', {}),
      { strokeCount: 2, areaHeightPx: 600, revision: 1, updatedAt: now }
    )
  );
  await expectDeny(
    'Adv E18: Atomic consistency updatedAt mismatch denied (consistency validator isolated)',
    commitAdversarialAnnBatch(
      'qa_adv_e18_con_ua',
      makeAdversarialAnn('qa_adv_e18_con_ua', {}),
      { strokeCount: 2, areaHeightPx: 420, revision: 1, updatedAt: nowV5 }
    )
  );

  // -------------------------------------------------------------------------
  // Group F: Stroke chunk — mistyped & missing fields (8 tests)
  // Fresh generation per test (`g_adv_f_*`, never matches active chunkGeneration `'none'`)
  // isolates rejection strictly to isValidStrokeChunk().
  // -------------------------------------------------------------------------
  const makeAdversarialChunk = (
    gen: string,
    overrides: Record<string, any>,
    removeKey?: string
  ): { chunkPath: string; data: Record<string, any> } => {
    const chunkId = `${gen}_c0000`;
    const base: Record<string, any> = {
      ...validChunk0Doc,
      id: chunkId,
      generation: gen,
      chunkIndex: 0,
      ...overrides,
    };
    return {
      chunkPath: `${validAnnPath}/stroke_chunks/${chunkId}`,
      data: removeKey ? omitKey(base, removeKey) : base,
    };
  };

  const chunkF1 = makeAdversarialChunk('g_adv_f1_str', { strokes: 'invalid-strokes' });
  await expectDeny(
    'Adv F1: Stroke chunk strokes as string denied (chunk validator)',
    reqDoc('PATCH', chunkF1.chunkPath, teacherAToken, chunkF1.data)
  );
  const chunkF2 = makeAdversarialChunk('g_adv_f2_map', { strokes: { invalid: true } });
  await expectDeny(
    'Adv F2: Stroke chunk strokes as map denied (chunk validator)',
    reqDoc('PATCH', chunkF2.chunkPath, teacherAToken, chunkF2.data)
  );
  const chunkF3 = makeAdversarialChunk('g_adv_f3_null', { strokes: null });
  await expectDeny(
    'Adv F3: Stroke chunk strokes as null denied (chunk validator)',
    reqDoc('PATCH', chunkF3.chunkPath, teacherAToken, chunkF3.data)
  );
  const chunkF4 = makeAdversarialChunk('g_adv_f4_missing', {}, 'strokes');
  await expectDeny(
    'Adv F4: Stroke chunk missing strokes field denied (chunk validator)',
    reqDoc('PATCH', chunkF4.chunkPath, teacherAToken, chunkF4.data)
  );
  const chunkF5 = makeAdversarialChunk('g_adv_f5_sc_str', { strokeCount: '1' });
  await expectDeny(
    'Adv F5: Stroke chunk strokeCount as string denied (chunk validator)',
    reqDoc('PATCH', chunkF5.chunkPath, teacherAToken, chunkF5.data)
  );
  const chunkF6 = makeAdversarialChunk('g_adv_f6_ci_str', { chunkIndex: '0' });
  await expectDeny(
    'Adv F6: Stroke chunk chunkIndex as string denied (chunk validator)',
    reqDoc('PATCH', chunkF6.chunkPath, teacherAToken, chunkF6.data)
  );
  const chunkF7 = makeAdversarialChunk('g_adv_f7_bs_str', { byteSizeEstimate: '350' });
  await expectDeny(
    'Adv F7: Stroke chunk byteSizeEstimate as string denied (chunk validator)',
    reqDoc('PATCH', chunkF7.chunkPath, teacherAToken, chunkF7.data)
  );
  const chunkF8 = makeAdversarialChunk('g_adv_f8_ua_num', { updatedAt: 1700000000000 });
  await expectDeny(
    'Adv F8: Stroke chunk updatedAt as number denied (chunk validator)',
    reqDoc('PATCH', chunkF8.chunkPath, teacherAToken, chunkF8.data)
  );

  // -------------------------------------------------------------------------
  // Group G: Workspace — mistyped fields on existing workspace update (7 tests)
  // G1..G6 touch ONLY single fields in the UI update allowlist (zero immutable fields)
  // so rejection is strictly isolated to isValidCorrectionWorkspace().
  // G7 updates `questionSummaries` to a string (rejected by both atomic sync non-map/consistency
  // checks AND exclusion from UI update allowlist).
  // -------------------------------------------------------------------------
  await expectDeny(
    'Adv G1: Workspace UPDATE sourceQuestionCount as string denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { sourceQuestionCount: '2' }, ['sourceQuestionCount'])
  );
  await expectDeny(
    'Adv G2: Workspace UPDATE sourceQuestionKeys as map denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { sourceQuestionKeys: { q_1: true } }, ['sourceQuestionKeys'])
  );
  await expectDeny(
    'Adv G3: Workspace UPDATE zoomLevel as string denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { zoomLevel: '1.5' }, ['zoomLevel'])
  );
  await expectDeny(
    'Adv G4: Workspace UPDATE autoExpandEnabled as string denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { autoExpandEnabled: 'true' }, ['autoExpandEnabled'])
  );
  await expectDeny(
    'Adv G5: Workspace UPDATE palmRejectionEnabled as null denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { palmRejectionEnabled: null }, ['palmRejectionEnabled'])
  );
  await expectDeny(
    'Adv G6: Workspace UPDATE defaultPaperStyle as number denied (workspace UI validator)',
    reqDoc('PATCH', wsPath, teacherAToken, { defaultPaperStyle: 1 }, ['defaultPaperStyle'])
  );
  await expectDeny(
    'Adv G7: Workspace UPDATE questionSummaries as string denied (atomic non-map + UI allowlist)',
    reqDoc('PATCH', wsPath, teacherAToken, { questionSummaries: 'invalid-summaries' }, ['questionSummaries'])
  );

  inSection9 = false;

  // 10. Phase E.1 — Ownership-Scoped Examination Queries, /admins/{uid} Verification & Legacy Teacher Status
  inSection10 = true;
  console.log('\nSection 10 — Phase E.1 Examination Listing, Admin Verification & Legacy Teacher Status:');

  const fakeAdminToken = makeEmulatorToken('teacher_fake_admin', 'primary@example.com');
  const legacyTeacherToken = makeEmulatorToken('teacher_legacy', 'legacy@example.com');
  const suspendedTeacherToken = makeEmulatorToken('teacher_suspended', 'suspended@example.com');
  const ghostUserToken = makeEmulatorToken('ghost_no_doc', 'ghost@example.com');

  // Seed Phase E.1 fixtures (draft + published exams, unverified admin, legacy teacher without status, suspended teacher)
  await seedDoc('examinations/exam_draft_a', {
    id: 'exam_draft_a',
    teacherId: 'teacher_a',
    title: 'Teacher A Draft Exam',
    status: 'draft',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });
  await seedDoc('examinations/exam_draft_b', {
    id: 'exam_draft_b',
    teacherId: 'teacher_b',
    title: 'Teacher B Private Draft Exam',
    status: 'draft',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });
  await seedDoc('users/teacher_fake_admin', {
    uid: 'teacher_fake_admin',
    email: 'primary@example.com',
    role: 'admin',
    teacherApprovalStatus: 'approved',
    status: 'active',
    createdAt: now,
  });
  await seedDoc('examinations/exam_draft_fake_admin', {
    id: 'exam_draft_fake_admin',
    teacherId: 'teacher_fake_admin',
    title: 'Primary Teacher Draft Exam (no /admins doc)',
    status: 'draft',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });
  // Legacy teacher document intentionally OMITS `status` and `teacherApprovalStatus` and has NO /teachers/{uid}
  await seedDoc('users/teacher_legacy', {
    uid: 'teacher_legacy',
    email: 'legacy@example.com',
    role: 'teacher',
    createdAt: now,
  });
  await seedDoc('examinations/exam_draft_legacy', {
    id: 'exam_draft_legacy',
    teacherId: 'teacher_legacy',
    title: 'Legacy Teacher Draft Exam',
    status: 'draft',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });
  // Explicitly suspended teacher (no /teachers/{uid})
  await seedDoc('users/teacher_suspended', {
    uid: 'teacher_suspended',
    email: 'suspended@example.com',
    role: 'teacher',
    teacherApprovalStatus: 'approved',
    status: 'suspended',
    createdAt: now,
  });
  await seedDoc('examinations/exam_draft_suspended', {
    id: 'exam_draft_suspended',
    teacherId: 'teacher_suspended',
    title: 'Suspended Teacher Draft Exam',
    status: 'draft',
    durationMinutes: 45,
    totalPoints: 10,
    createdAt: now,
  });

  // Case 16: Teacher A can list own draft + published examinations using owner-scoped query
  const teacherAOwnExamsRes = await expectAllow(
    'Case 16: Teacher A owner-scoped LIST examinations (where teacherId == teacher_a) returns draft & published',
    runEqualityQuery('examinations', 'teacherId', 'teacher_a', teacherAToken)
  );
  const teacherAOwnRows = (await teacherAOwnExamsRes.json()) as Array<{ document?: { name?: string } }>;
  const teacherAOwnIds = teacherAOwnRows
    .map((row) => row.document?.name?.split('/').pop())
    .filter(Boolean);
  assert.ok(teacherAOwnIds.includes('exam_1'), 'Owner-scoped query must include published exam_1');
  assert.ok(teacherAOwnIds.includes('exam_draft_a'), 'Owner-scoped query must include draft exam_draft_a');
  assert.ok(!teacherAOwnIds.includes('exam_draft_b'), 'Owner-scoped query must NOT include Teacher B draft');

  // Self-verification of /admins/{uid} returns 404 (not 403) for non-admin, and 200 for verified admin
  await expectAllowNotFound(
    'Case 16/19: Non-admin Teacher A self-GET /admins/teacher_a allowed (404 absent, no 403)',
    reqDoc('GET', 'admins/teacher_a', teacherAToken)
  );
  await expectAllowNotFound(
    'Case 16/19: Unverified client admin (users.role==admin, no /admins doc) self-GET /admins/teacher_fake_admin allowed (404)',
    reqDoc('GET', 'admins/teacher_fake_admin', fakeAdminToken)
  );
  await expectAllow(
    'Case 19: Verified Admin self-GET /admins/admin_1 allowed (200 exists)',
    reqDoc('GET', 'admins/admin_1', adminToken)
  );

  // Case 17: Teacher cannot list another teacher's private/draft examinations or run unfiltered list
  await expectDeny(
    'Case 17: Teacher A unfiltered LIST /examinations denied',
    listCollection('examinations', teacherAToken)
  );
  await expectDeny(
    'Case 17: Teacher A LIST Teacher B examinations (where teacherId == teacher_b) denied',
    runEqualityQuery('examinations', 'teacherId', 'teacher_b', teacherAToken)
  );
  await expectDeny(
    'Case 17: Teacher A GET Teacher B private draft examination denied',
    reqDoc('GET', 'examinations/exam_draft_b', teacherAToken)
  );
  await expectDeny(
    'Case 17: Unverified admin (users.role == admin without /admins/{uid}) unfiltered LIST /examinations denied',
    listCollection('examinations', fakeAdminToken)
  );
  await expectAllow(
    'Case 17: Unverified admin fallback owner-scoped LIST examinations (where teacherId == teacher_fake_admin) allowed',
    runEqualityQuery('examinations', 'teacherId', 'teacher_fake_admin', fakeAdminToken)
  );

  // Case 18: Student cannot list private/draft teacher examinations (published-only preserved)
  await expectDeny(
    'Case 18: Student A unfiltered LIST /examinations denied',
    listCollection('examinations', studentAToken)
  );
  await expectDeny(
    'Case 18: Student A LIST Teacher A examinations (where teacherId == teacher_a) denied',
    runEqualityQuery('examinations', 'teacherId', 'teacher_a', studentAToken)
  );
  await expectDeny(
    'Case 18: Student A GET Teacher A draft examination denied',
    reqDoc('GET', 'examinations/exam_draft_a', studentAToken)
  );
  await expectAllow(
    'Case 18: Student A published-only LIST examinations (where status == published) still allowed',
    runEqualityQuery('examinations', 'status', 'published', studentAToken)
  );
  await expectAllow(
    'Case 18: Student A GET published exam_1 still allowed',
    reqDoc('GET', 'examinations/exam_1', studentAToken)
  );

  // Case 19: Verified administrator retains authorized unfiltered /examinations listing
  await expectAllow(
    'Case 19: Verified Admin (/admins/admin_1) unfiltered LIST /examinations allowed',
    listCollection('examinations', adminToken)
  );

  // Case 20: Legacy teacher with missing `status` field is handled safely
  const legacyExamRes = await expectAllow(
    'Case 20: Legacy teacher (missing status in /users) owner-scoped LIST own examinations allowed',
    runEqualityQuery('examinations', 'teacherId', 'teacher_legacy', legacyTeacherToken)
  );
  const legacyExamRows = (await legacyExamRes.json()) as Array<{ document?: { name?: string } }>;
  const legacyExamIds = legacyExamRows
    .map((row) => row.document?.name?.split('/').pop())
    .filter(Boolean);
  assert.ok(legacyExamIds.includes('exam_draft_legacy'), 'Legacy teacher must see own draft exam');
  await expectDeny(
    'Case 20: Legacy teacher cannot read Teacher B private draft examination',
    reqDoc('GET', 'examinations/exam_draft_b', legacyTeacherToken)
  );
  const legacyWsId = 'cw_teacher_legacy_exam_draft_legacy_1122334455667788';
  await expectAllow(
    'Case 20: Legacy teacher (missing status) CREATE own correction workspace allowed',
    reqDoc('PATCH', `exam_correction_workspaces/${legacyWsId}`, legacyTeacherToken, {
      ...validWorkspaceDoc,
      id: legacyWsId,
      teacherId: 'teacher_legacy',
      examId: 'exam_draft_legacy',
    })
  );
  await expectAllow(
    'Case 20: Legacy teacher (missing status) owner-scoped LIST own correction workspaces allowed',
    runEqualityQuery('exam_correction_workspaces', 'teacherId', 'teacher_legacy', legacyTeacherToken)
  );

  // Case 21: Explicitly suspended teacher & missing user document remain DENIED
  await expectDeny(
    'Case 21: Explicitly suspended teacher GET own draft examination denied',
    reqDoc('GET', 'examinations/exam_draft_suspended', suspendedTeacherToken)
  );
  await expectDeny(
    'Case 21: Explicitly suspended teacher owner-scoped LIST own examinations denied',
    runEqualityQuery('examinations', 'teacherId', 'teacher_suspended', suspendedTeacherToken)
  );
  await expectDeny(
    'Case 21: Explicitly suspended teacher CREATE correction workspace denied',
    reqDoc(
      'PATCH',
      'exam_correction_workspaces/cw_teacher_suspended_exam_draft_suspended_0011223344556677',
      suspendedTeacherToken,
      {
        ...validWorkspaceDoc,
        id: 'cw_teacher_suspended_exam_draft_suspended_0011223344556677',
        teacherId: 'teacher_suspended',
        examId: 'exam_draft_suspended',
      }
    )
  );
  await expectDeny(
    'Case 21: Explicitly suspended teacher LIST correction workspaces denied',
    runEqualityQuery(
      'exam_correction_workspaces',
      'teacherId',
      'teacher_suspended',
      suspendedTeacherToken
    )
  );
  // Phase E.3B: Suspended teacher who STILL has a legacy /teachers/{uid} record must ALSO remain DENIED
  await seedDoc('teachers/teacher_suspended', {
    uid: 'teacher_suspended',
    email: 'suspended@example.com',
    createdAt: now,
  });
  await expectDeny(
    'Case 21b: Suspended teacher WITH legacy /teachers/{uid} doc still DENIED correction workspace list',
    runEqualityQuery(
      'exam_correction_workspaces',
      'teacherId',
      'teacher_suspended',
      suspendedTeacherToken
    )
  );
  await expectDeny(
    'Case 21b: Suspended teacher WITH legacy /teachers/{uid} doc still DENIED draft exam read',
    reqDoc('GET', 'examinations/exam_draft_suspended', suspendedTeacherToken)
  );
  await expectDeny(
    'Case 21: Missing user doc (ghost_no_doc) cannot act as teacher on correction workspaces',
    runEqualityQuery('exam_correction_workspaces', 'teacherId', 'ghost_no_doc', ghostUserToken)
  );

  // Case 22: Correction-workspace owner-scoped list isolation remains intact
  await expectAllow(
    'Case 22: Owner Teacher A owner-scoped LIST own correction workspaces allowed',
    runEqualityQuery('exam_correction_workspaces', 'teacherId', 'teacher_a', teacherAToken)
  );
  await expectDeny(
    'Case 22: Teacher A unfiltered LIST /exam_correction_workspaces denied',
    listCollection('exam_correction_workspaces', teacherAToken)
  );
  await expectDeny(
    'Case 22: Teacher B owner-scoped LIST Teacher A correction workspaces denied',
    runEqualityQuery('exam_correction_workspaces', 'teacherId', 'teacher_a', teacherBToken)
  );
  await expectDeny(
    'Case 22: Student A LIST /exam_correction_workspaces denied',
    runEqualityQuery('exam_correction_workspaces', 'teacherId', 'teacher_a', studentAToken)
  );

  inSection10 = false;
  console.log(
    `\nALL FIRESTORE RULES EMULATOR TESTS PASSED! (Total: ${totalAssertions} assertions | Sections 1-8: ${totalAssertions - section9Assertions - section10Assertions
    } | Section 9 Chữa đề: ${section9Assertions} | Section 10 Phase E.1: ${section10Assertions})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
