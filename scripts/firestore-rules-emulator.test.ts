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

  // Strict privacy: Unauthenticated, Student, and other Teacher B cannot read/update/delete Teacher A's workspace
  await expectDeny(
    'Unauthenticated GET Teacher A correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, null)
  );
  await expectDeny(
    'Student GET Teacher A correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, studentAToken)
  );
  await expectDeny(
    'Student DELETE Teacher A correction workspace',
    reqDoc('DELETE', `exam_correction_workspaces/${validWorkspaceId}`, studentAToken)
  );
  await expectDeny(
    'Other Teacher B GET Teacher A correction workspace',
    reqDoc('GET', `exam_correction_workspaces/${validWorkspaceId}`, teacherBToken)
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

  // Per-question annotation subcollection: DIRECT CLIENT WRITES MUST BE 100% DENIED (server-authoritative only)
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
  const validAnnDoc = {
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
    overflowChunkCount: 1,
    chunkGeneration: 'g_rev1_abc',
    strokeCount: 3,
    inlineByteSizeEstimate: 350,
    totalByteSizeEstimate: 700,
    contentMaxY: 85,
    schemaVersion: 1,
    updatedAt: now,
  };

  // Adversarial direct Firestore bypass attempts MUST be denied (including valid strokes[0] + malformed strokes[1])
  await expectDeny(
    'Owner Teacher A direct client CREATE annotation bypassing server validation',
    reqDoc('PATCH', validAnnPath, teacherAToken, validAnnDoc)
  );
  await expectDeny(
    'Owner Teacher A direct client CREATE annotation with valid strokes[0] and malformed strokes[1] shadow field',
    reqDoc('PATCH', validAnnPath, teacherAToken, {
      ...validAnnDoc,
      strokes: [validTextStroke, { ...validHighlighterStroke, rogueShadowKey: 'bypass_attempt' }],
    })
  );
  await expectDeny(
    'Admin direct client CREATE annotation bypassing server validation',
    reqDoc('PATCH', validAnnPath, adminToken, validAnnDoc)
  );
  await expectDeny(
    'Student direct client CREATE annotation',
    reqDoc('PATCH', validAnnPath, studentAToken, validAnnDoc)
  );
  await expectDeny(
    'Other Teacher B direct client CREATE annotation in Teacher A workspace',
    reqDoc('PATCH', validAnnPath, teacherBToken, validAnnDoc)
  );

  // Seed server-validated annotation via Admin bypass (simulating authoritative /api/correction/* persistence)
  await seedDoc(validAnnPath, validAnnDoc);

  // Verify strict read privacy and post-seed direct-write lockdown on question_annotations
  await expectAllow(
    'Owner Teacher A GET server-persisted question_annotation',
    reqDoc('GET', validAnnPath, teacherAToken)
  );
  await expectAllow(
    'Owner Teacher A LIST own workspace question_annotations',
    listCollection(`exam_correction_workspaces/${validWorkspaceId}/question_annotations`, teacherAToken)
  );
  await expectAllow(
    'Admin GET Teacher A question_annotation',
    reqDoc('GET', validAnnPath, adminToken)
  );
  await expectDeny(
    'Unauthenticated GET Teacher A question_annotation',
    reqDoc('GET', validAnnPath, null)
  );
  await expectDeny(
    'Student GET Teacher A question_annotation',
    reqDoc('GET', validAnnPath, studentAToken)
  );
  await expectDeny(
    'Student WRITE Teacher A question_annotation',
    reqDoc('PATCH', validAnnPath, studentAToken, { areaHeightPx: 500, updatedAt: now }, [
      'areaHeightPx',
      'updatedAt',
    ])
  );
  await expectDeny(
    'Other Teacher B GET Teacher A question_annotation',
    reqDoc('GET', validAnnPath, teacherBToken)
  );
  await expectDeny(
    'Other Teacher B LIST Teacher A question_annotations',
    listCollection(`exam_correction_workspaces/${validWorkspaceId}/question_annotations`, teacherBToken)
  );
  await expectDeny(
    'Owner Teacher A direct client UPDATE annotation with valid strokes[0] and malformed strokes[1] invalid tool',
    reqDoc(
      'PATCH',
      validAnnPath,
      teacherAToken,
      {
        strokes: [validTextStroke, { ...validHighlighterStroke, tool: 'script_inject' }],
        strokeCount: 2,
        updatedAt: now,
      },
      ['strokes', 'strokeCount', 'updatedAt']
    )
  );
  await expectDeny(
    'Owner Teacher A direct client UPDATE annotation even with valid strokes (server-only writes)',
    reqDoc(
      'PATCH',
      validAnnPath,
      teacherAToken,
      { strokes: [validTextStroke], strokeCount: 1, updatedAt: now },
      ['strokes', 'strokeCount', 'updatedAt']
    )
  );
  await expectDeny(
    'Owner Teacher A direct client DELETE own question_annotation (server-only)',
    reqDoc('DELETE', validAnnPath, teacherAToken)
  );
  await expectDeny(
    'Admin direct client UPDATE question_annotation (server-only)',
    reqDoc(
      'PATCH',
      validAnnPath,
      adminToken,
      { areaHeightPx: 500, updatedAt: now },
      ['areaHeightPx', 'updatedAt']
    )
  );
  await expectDeny(
    'Admin direct client DELETE question_annotation (server-only)',
    reqDoc('DELETE', validAnnPath, adminToken)
  );

  // Overflow stroke chunk subcollection: DIRECT CLIENT WRITES MUST BE 100% DENIED (server-authoritative only)
  const validChunkId = 'g_rev1_abc_c0000';
  const validChunkPath = `${validAnnPath}/stroke_chunks/${validChunkId}`;
  const validChunkDoc = {
    id: validChunkId,
    workspaceId: validWorkspaceId,
    teacherId: 'teacher_a',
    questionDocId: validAnnId,
    generation: 'g_rev1_abc',
    chunkIndex: 0,
    strokes: [validHighlighterStroke],
    strokeCount: 1,
    byteSizeEstimate: 350,
    schemaVersion: 1,
    updatedAt: now,
  };

  await expectDeny(
    'Owner Teacher A direct client CREATE overflow stroke chunk bypassing server validation',
    reqDoc('PATCH', validChunkPath, teacherAToken, validChunkDoc)
  );
  await expectDeny(
    'Owner Teacher A direct client CREATE stroke chunk with valid strokes[0] and malformed strokes[1]',
    reqDoc('PATCH', validChunkPath, teacherAToken, {
      ...validChunkDoc,
      strokes: [validHighlighterStroke, { ...validTextStroke, fontSize: 999, rogueField: true }],
      strokeCount: 2,
    })
  );
  await expectDeny(
    'Admin direct client CREATE overflow stroke chunk bypassing server validation',
    reqDoc('PATCH', validChunkPath, adminToken, validChunkDoc)
  );
  await expectDeny(
    'Student direct client CREATE overflow stroke chunk',
    reqDoc('PATCH', validChunkPath, studentAToken, validChunkDoc)
  );
  await expectDeny(
    'Other Teacher B direct client CREATE overflow stroke chunk',
    reqDoc('PATCH', validChunkPath, teacherBToken, validChunkDoc)
  );

  // Seed server-validated overflow chunk via Admin bypass
  await seedDoc(validChunkPath, validChunkDoc);

  // Verify strict read privacy and post-seed direct-write lockdown on stroke_chunks
  await expectAllow(
    'Owner Teacher A GET server-persisted overflow stroke chunk',
    reqDoc('GET', validChunkPath, teacherAToken)
  );
  await expectAllow(
    'Owner Teacher A LIST own overflow stroke chunks',
    listCollection(`${validAnnPath}/stroke_chunks`, teacherAToken)
  );
  await expectAllow(
    'Admin GET Teacher A overflow stroke chunk',
    reqDoc('GET', validChunkPath, adminToken)
  );
  await expectDeny(
    'Unauthenticated GET overflow stroke chunk',
    reqDoc('GET', validChunkPath, null)
  );
  await expectDeny(
    'Student GET overflow stroke chunk',
    reqDoc('GET', validChunkPath, studentAToken)
  );
  await expectDeny(
    'Other Teacher B GET overflow stroke chunk',
    reqDoc('GET', validChunkPath, teacherBToken)
  );
  await expectDeny(
    'Other Teacher B LIST overflow stroke chunks',
    listCollection(`${validAnnPath}/stroke_chunks`, teacherBToken)
  );
  await expectDeny(
    'Owner Teacher A direct client UPDATE overflow stroke chunk',
    reqDoc('PATCH', validChunkPath, teacherAToken, { strokes: [], strokeCount: 0, updatedAt: now }, [
      'strokes',
      'strokeCount',
      'updatedAt',
    ])
  );
  await expectDeny(
    'Owner Teacher A direct client DELETE overflow stroke chunk',
    reqDoc('DELETE', validChunkPath, teacherAToken)
  );
  await expectDeny(
    'Other Teacher B direct client DELETE overflow stroke chunk',
    reqDoc('DELETE', validChunkPath, teacherBToken)
  );
  await expectDeny(
    'Admin direct client DELETE overflow stroke chunk',
    reqDoc('DELETE', validChunkPath, adminToken)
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
    `\nALL FIRESTORE RULES EMULATOR TESTS PASSED! (Total: ${totalAssertions} assertions | Sections 1-8: ${
      totalAssertions - section9Assertions - section10Assertions
    } | Section 9 Chữa đề: ${section9Assertions} | Section 10 Phase E.1: ${section10Assertions})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
