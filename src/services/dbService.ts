import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  where,
  getDoc,
  writeBatch,
  onSnapshot,
  limit
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase/config';
import { parseApiJson } from '../utils/api';
import {
  MAX_QUESTION_IMAGE_BYTES,
  normalizeClipboardImageFile,
  validateImageFile,
} from '../utils/clipboardImage';
import {
  buildGroupAwareQuestionOrder,
  syncQuestionsAndStimulusGroups,
} from '../utils/sharedStimulus';
import {
  evaluateAttemptStartEligibility,
  generateUniqueAttemptId,
  isCompletedAttemptStatus,
  normalizeAttemptsOrder,
} from '../utils/examAttempts';
import { mergeAuthoritativeAttempts } from '../utils/authoritativeAttemptStore';
import {
  mergePhysicsSyncPlanIntoState,
  planPhysicsCurriculumSync,
  type PhysicsCurriculumSyncOptions,
  type PhysicsCurriculumSyncResult,
} from '../utils/physicsCurriculumSync';
import {
  Student,
  ClassRoom,
  Subject,
  Topic,
  Skill,
  Assignment,
  Examination,
  ActivityItem,
  Question,
  UploadedDocument,
  ExtractedQuestionDraft,
  ExamAttempt,
  ExamMonitoringEvent,
  HomeworkSubmission,
  ExamGeneratorCriteria,
  StudentAnswerItem,
  QuestionGradingResult,
  StudentTopicStat,
  StudentWeakness,
  MasteryStatus,
  PersonalizedPracticeSet,
  GeminiLearningAnalysis,
  UploadedFileRecord,
  StorageUsageInfo,
  StorageConfigStatus,
  ClassJoinRequest,
  ClassEnrollment,
  ExtractionJob,
  ExtractionJobMode,
  ClassMessage,
  LeaderboardVisibilityMode,
  UserRole,
  UserProfile
} from '../types';
import {
  extractTeacherNameFromProfile,
  isGenericOrInvalidTeacherName,
  sanitizeTeacherDisplayName
} from '../utils/teacherResolver';
import {
  buildProtectedAnswerKeyDocument,
  getQuestionType,
  gradeExaminationSubmission,
  hasAuthoritativeAnswerKeys,
  mergeAnswerKeysIntoExamination,
  ProtectedExamAnswerKeyDocument,
  sanitizeAttemptForStudentView,
  shouldRevealAnswersToStudent,
  stripAnswerKeysFromExamination,
  validateExaminationForPublish,
} from '../utils/examStandard';
import { calculateCompletionTimeSeconds } from '../utils/leaderboardUtils';
import {
  CLASSIFICATION_CLEARABLE_FIELDS,
  ClassificationClearableField,
  ClassificationPatch,
} from '../utils/practiceClassification';

// Collections constants
export const USERS_COLLECTION = 'users';
export const STUDENTS_COLLECTION = 'students';
export const CLASSES_COLLECTION = 'classes';
export const CLASS_JOIN_REQUESTS_COLLECTION = 'class_join_requests';
export const CLASS_ENROLLMENTS_COLLECTION = 'class_enrollments';
export const CLASS_MESSAGES_COLLECTION = 'class_messages';
export const SUBJECTS_COLLECTION = 'subjects';
export const TOPICS_COLLECTION = 'topics';
export const SKILLS_COLLECTION = 'skills';
export const ASSIGNMENTS_COLLECTION = 'assignments';
export const EXAMS_COLLECTION = 'examinations';
export const EXAM_ANSWER_KEYS_COLLECTION = 'exam_answer_keys';
export const DOCUMENTS_COLLECTION = 'documents';
export const QUESTIONS_COLLECTION = 'questions';
export const ANSWER_KEYS_COLLECTION = 'answer_keys';
export const EXAM_ATTEMPTS_COLLECTION = 'exam_attempts';
export const MONITORING_LOGS_COLLECTION = 'monitoring_logs';
export const HOMEWORK_SUBMISSIONS_COLLECTION = 'homework_submissions';
export const STUDENT_TOPIC_STATS_COLLECTION = 'student_topic_stats';
export const STUDENT_WEAKNESSES_COLLECTION = 'student_weaknesses';
export const PRACTICE_SETS_COLLECTION = 'practice_sets';
export const UPLOADED_FILES_COLLECTION = 'uploaded_files';


export function isClientAuthorized(): boolean {
  return !!auth.currentUser;
}

// --- STUDENT SERVICES ---

async function getApiAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  return {
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchStudents(_teacherId?: string, isStudent = false): Promise<Student[]> {
  if (!isClientAuthorized()) return [];
  const colPath = STUDENTS_COLLECTION;
  try {
    if (isStudent && auth.currentUser?.uid) {
      const ownSnap = await getDoc(doc(db, colPath, auth.currentUser.uid));
      if (ownSnap.exists()) {
        return [{ id: ownSnap.id, ...ownSnap.data() } as Student];
      }
      const qOwn = query(collection(db, colPath), where('userId', '==', auth.currentUser.uid));
      const snapOwn = await getDocs(qOwn);
      const list: Student[] = [];
      snapOwn.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Student);
      });
      return list;
    }

    // Teachers/Admins load student profiles for class rosters and membership sync
    const q = query(collection(db, colPath));
    const snapshot = await getDocs(q);
    const students: Student[] = [];
    snapshot.forEach(docSnap => {
      students.push({ id: docSnap.id, ...docSnap.data() } as Student);
    });
    return students;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createStudent(
  teacherId: string,
  data: Omit<Student, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<Student> {
  const colPath = STUDENTS_COLLECTION;
  const newId = `stu_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;

  const newStudent: Student = {
    id: newId,
    teacherId: effectiveTeacherId,
    ...data,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), newStudent);
    return newStudent;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateStudent(
  id: string,
  updates: Partial<Omit<Student, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${STUDENTS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, STUDENTS_COLLECTION, id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteStudent(id: string): Promise<void> {
  const docPath = `${STUDENTS_COLLECTION}/${id}`;
  try {
    // 1. Clean up student ID from any classes
    try {
      const clsSnap = await getDocs(collection(db, CLASSES_COLLECTION));
      for (const clsDoc of clsSnap.docs) {
        const clsData = clsDoc.data() as ClassRoom;
        if (Array.isArray(clsData.studentIds) && clsData.studentIds.includes(id)) {
          await updateDoc(clsDoc.ref, {
            studentIds: clsData.studentIds.filter(sid => sid !== id),
            updatedAt: new Date().toISOString()
          }).catch(() => null);
        }
      }
    } catch (e) {
      console.warn('[DeleteStudent Class Cleanup Warning]', e);
    }

    // 2. Clean up join requests & enrollments for this student
    try {
      const reqSnap = await getDocs(
        query(collection(db, CLASS_JOIN_REQUESTS_COLLECTION), where('studentUid', '==', id))
      );
      for (const d of reqSnap.docs) {
        await deleteDoc(d.ref).catch(() => null);
      }
      const enrSnap = await getDocs(
        query(collection(db, CLASS_ENROLLMENTS_COLLECTION), where('studentUid', '==', id))
      );
      for (const d of enrSnap.docs) {
        await deleteDoc(d.ref).catch(() => null);
      }
    } catch (e) {
      console.warn('[DeleteStudent Enrollment Cleanup Warning]', e);
    }

    // 3. Delete the student document
    await deleteDoc(doc(db, STUDENTS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// --- CLASS SERVICES ---

export async function fetchTeacherProfilesMap(
  teacherIds?: string[]
): Promise<Record<string, UserProfile>> {
  if (!isClientAuthorized()) return {};
  const map: Record<string, UserProfile> = {};
  const uniqueIds = Array.from(
    new Set((teacherIds || []).map(id => (id || '').trim()).filter(Boolean))
  );

  try {
    if (uniqueIds.length > 0 && uniqueIds.length <= 15) {
      await Promise.all(
        uniqueIds.map(async uid => {
          try {
            const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
            if (snap.exists()) {
              map[uid] = { uid: snap.id, ...(snap.data() as any) } as UserProfile;
            }
          } catch {
            // Ignore single user fetch failure
          }
        })
      );
      return map;
    }

    const snap = await getDocs(collection(db, USERS_COLLECTION));
    snap.forEach(docSnap => {
      const data = docSnap.data() as UserProfile;
      const uid = data.uid || docSnap.id;
      map[uid] = { ...data, uid };
    });
    return map;
  } catch {
    return map;
  }
}

export async function fetchClasses(teacherId: string, isStudent = false): Promise<ClassRoom[]> {
  if (!isClientAuthorized()) return [];
  const colPath = CLASSES_COLLECTION;
  try {
    const q = isStudent
      ? query(collection(db, colPath))
      : query(collection(db, colPath), where('teacherId', '==', teacherId));
    const snapshot = await getDocs(q);
    const classes: ClassRoom[] = [];
    snapshot.forEach(docSnap => {
      classes.push({ id: docSnap.id, ...docSnap.data() } as ClassRoom);
    });

    // Safe, non-destructive reconciliation of creator teacher names from users/{teacherId}
    if (classes.length > 0) {
      const creatorIds = Array.from(
        new Set(
          classes
            .map(c => c.createdBy || c.teacherId)
            .filter((id): id is string => Boolean(id && id.trim()))
        )
      );
      const profilesById = await fetchTeacherProfilesMap(creatorIds);

      for (let i = 0; i < classes.length; i++) {
        const cls = classes[i];
        const creatorUid = (cls.createdBy || cls.teacherId || '').trim();
        const profile = creatorUid ? profilesById[creatorUid] : undefined;
        const verifiedProfileName = extractTeacherNameFromProfile(profile);
        const existingTeacherName = sanitizeTeacherDisplayName(cls.teacherName);
        const existingHomeroomName = sanitizeTeacherDisplayName(cls.homeroomTeacher);

        const resolvedCreatorName =
          verifiedProfileName || existingTeacherName || existingHomeroomName || undefined;

        const needsRecordUpdate =
          Boolean(resolvedCreatorName) &&
          (!existingTeacherName || isGenericOrInvalidTeacherName(cls.homeroomTeacher));

        if (resolvedCreatorName) {
          classes[i] = {
            ...cls,
            createdBy: cls.createdBy || cls.teacherId,
            teacherName: resolvedCreatorName,
            homeroomTeacher: existingHomeroomName || resolvedCreatorName
          };

          // Persist reconciled creator display name back to Firestore for legacy classes (non-destructive)
          if (!isStudent && needsRecordUpdate && creatorUid === (auth.currentUser?.uid || teacherId)) {
            updateDoc(doc(db, colPath, cls.id), {
              createdBy: cls.createdBy || cls.teacherId,
              teacherName: resolvedCreatorName,
              ...(isGenericOrInvalidTeacherName(cls.homeroomTeacher)
                ? { homeroomTeacher: resolvedCreatorName }
                : {})
            }).catch(() => null);
          }
        }
      }
    }

    return classes;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function generateUniqueClassCode(): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let isUnique = false;
  let code = '';
  let attempts = 0;

  while (!isUnique && attempts < 10) {
    attempts++;
    code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    try {
      const q = query(collection(db, CLASSES_COLLECTION), where('code', '==', code));
      const snap = await getDocs(q);
      if (snap.empty) {
        isUnique = true;
      }
    } catch {
      isUnique = true;
    }
  }
  return code || `CLS${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function createClass(
  teacherId: string,
  data: Omit<ClassRoom, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<ClassRoom> {
  const colPath = CLASSES_COLLECTION;
  const newId = `cls_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  // Always use the authenticated user's UID when available; never allow frontend payload to spoof teacherId
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;

  // Resolve the creator teacher's actual display name from users/{effectiveTeacherId} or auth.currentUser
  let creatorDisplayName: string | null = null;
  if (effectiveTeacherId && isClientAuthorized()) {
    try {
      const userSnap = await getDoc(doc(db, USERS_COLLECTION, effectiveTeacherId));
      if (userSnap.exists()) {
        creatorDisplayName = extractTeacherNameFromProfile(userSnap.data() as UserProfile);
      }
    } catch {
      // Fallback to auth.currentUser below
    }
  }
  if (!creatorDisplayName && auth.currentUser && auth.currentUser.uid === effectiveTeacherId) {
    creatorDisplayName = sanitizeTeacherDisplayName(auth.currentUser.displayName);
  }
  if (!creatorDisplayName) {
    creatorDisplayName =
      sanitizeTeacherDisplayName(data.teacherName) ||
      sanitizeTeacherDisplayName(data.homeroomTeacher);
  }

  // Ensure unique, clean uppercase code
  let classCode = (data.code || '').trim().toUpperCase();
  if (!classCode) {
    classCode = await generateUniqueClassCode();
  }

  // Strip any spoofed teacherId/createdBy from frontend data
  const {
    teacherId: _ignoredTeacherId,
    createdBy: _ignoredCreatedBy,
    ...safeData
  } = data as any;

  const resolvedHomeroom =
    sanitizeTeacherDisplayName(safeData.homeroomTeacher) || creatorDisplayName || undefined;

  const rawNewClass: ClassRoom = {
    id: newId,
    teacherId: effectiveTeacherId,
    createdBy: effectiveTeacherId,
    ...safeData,
    ...(creatorDisplayName ? { teacherName: creatorDisplayName } : {}),
    ...(resolvedHomeroom ? { homeroomTeacher: resolvedHomeroom } : {}),
    code: classCode,
    studentIds: safeData.studentIds || [],
    createdAt: now,
    updatedAt: now
  };

  // Strip undefined fields for Firestore compatibility
  const newClass = Object.fromEntries(
    Object.entries(rawNewClass).filter(([, v]) => v !== undefined)
  ) as ClassRoom;

  try {
    await setDoc(doc(db, colPath, newId), newClass);
    return newClass;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateClass(
  id: string,
  updates: Partial<Omit<ClassRoom, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${CLASSES_COLLECTION}/${id}`;
  try {
    // Prevent overwriting creator ownership fields (id, teacherId, createdBy, createdAt)
    const {
      id: _id,
      teacherId: _teacherId,
      createdBy: _createdBy,
      createdAt: _createdAt,
      ...safeUpdates
    } = updates as any;

    // If homeroomTeacher is updated to a generic placeholder, strip it so the real creator name remains displayed
    if (
      'homeroomTeacher' in safeUpdates &&
      isGenericOrInvalidTeacherName(safeUpdates.homeroomTeacher)
    ) {
      delete safeUpdates.homeroomTeacher;
    }

    const cleanedUpdates = Object.fromEntries(
      Object.entries({
        ...safeUpdates,
        updatedAt: new Date().toISOString()
      }).filter(([, v]) => v !== undefined)
    );

    const docRef = doc(db, CLASSES_COLLECTION, id);
    await updateDoc(docRef, cleanedUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteClass(id: string): Promise<void> {
  const docPath = `${CLASSES_COLLECTION}/${id}`;
  try {
    // 1. Clean up classId from students who belong to this class
    try {
      const stuSnap = await getDocs(collection(db, STUDENTS_COLLECTION));
      for (const stuDoc of stuSnap.docs) {
        const stuData = stuDoc.data() as Student;
        const hasClass =
          (Array.isArray(stuData.classIds) && stuData.classIds.includes(id)) ||
          stuData.classId === id;
        if (hasClass) {
          const nextClassIds = (stuData.classIds || []).filter(cid => cid !== id);
          await updateDoc(stuDoc.ref, {
            classIds: nextClassIds,
            classId: stuData.classId === id ? (nextClassIds[0] || '') : (stuData.classId || ''),
            updatedAt: new Date().toISOString()
          }).catch(() => null);
        }
      }
    } catch (e) {
      console.warn('[DeleteClass Student Cleanup Warning]', e);
    }

    // 2. Clean up join requests and enrollments for this class
    try {
      const reqSnap = await getDocs(
        query(collection(db, CLASS_JOIN_REQUESTS_COLLECTION), where('classId', '==', id))
      );
      for (const d of reqSnap.docs) {
        await deleteDoc(d.ref).catch(() => null);
      }
      const enrSnap = await getDocs(
        query(collection(db, CLASS_ENROLLMENTS_COLLECTION), where('classId', '==', id))
      );
      for (const d of enrSnap.docs) {
        await deleteDoc(d.ref).catch(() => null);
      }
      const msgSnap = await getDocs(
        query(collection(db, CLASS_MESSAGES_COLLECTION), where('classId', '==', id))
      );
      for (const d of msgSnap.docs) {
        await deleteDoc(d.ref).catch(() => null);
      }
    } catch (e) {
      console.warn('[DeleteClass JoinRequest/Messages Cleanup Warning]', e);
    }

    // 3. Delete the class document
    await deleteDoc(doc(db, CLASSES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// Authoritative helper to remove a student from a class and clean up join requests/enrollments
export async function removeStudentFromClassMembership(
  classId: string,
  studentId: string
): Promise<void> {
  const now = new Date().toISOString();

  // 1. Update class.studentIds
  const clsRef = doc(db, CLASSES_COLLECTION, classId);
  const clsSnap = await getDoc(clsRef).catch(() => null);
  if (clsSnap && clsSnap.exists()) {
    const clsData = clsSnap.data() as ClassRoom;
    const updatedStudentIds = (clsData.studentIds || []).filter(id => id !== studentId);
    await updateDoc(clsRef, {
      studentIds: updatedStudentIds,
      updatedAt: now
    });
  }

  // 2. Update student.classIds
  const stuRef = doc(db, STUDENTS_COLLECTION, studentId);
  const stuSnap = await getDoc(stuRef).catch(() => null);
  if (stuSnap && stuSnap.exists()) {
    const stuData = stuSnap.data() as Student;
    const updatedClassIds = (stuData.classIds || []).filter(cid => cid !== classId);
    await updateDoc(stuRef, {
      classIds: updatedClassIds,
      classId: stuData.classId === classId ? (updatedClassIds[0] || '') : (stuData.classId || ''),
      updatedAt: now
    }).catch(() => null);
  }

  // 3. Delete deterministic and queried join requests & enrollments so student is not re-added on sync
  await deleteDoc(doc(db, CLASS_JOIN_REQUESTS_COLLECTION, `req_${classId}_${studentId}`)).catch(() => null);
  await deleteDoc(doc(db, CLASS_ENROLLMENTS_COLLECTION, `enr_${classId}_${studentId}`)).catch(() => null);

  try {
    const reqQuery = query(
      collection(db, CLASS_JOIN_REQUESTS_COLLECTION),
      where('classId', '==', classId),
      where('studentUid', '==', studentId)
    );
    const reqDocs = await getDocs(reqQuery);
    for (const d of reqDocs.docs) {
      await deleteDoc(d.ref).catch(() => null);
    }
  } catch {
    // ignore
  }
}

// --- CLASS JOIN REQUESTS & ENROLLMENT SERVICES (Issue 4) ---

export async function fetchClassByCode(code: string): Promise<ClassRoom | null> {
  if (!isClientAuthorized()) return null;
  const cleanCode = code.trim().toUpperCase();
  const colPath = CLASSES_COLLECTION;
  try {
    const q = query(collection(db, colPath), where('code', '==', cleanCode));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, ...docSnap.data() } as ClassRoom;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return null;
  }
}

export async function createClassJoinRequest(
  classCode: string,
  studentUid: string,
  studentName: string,
  studentEmail: string
): Promise<{ success: boolean; message: string; request?: ClassJoinRequest }> {
  if (!isClientAuthorized()) throw new Error('Vui lòng đăng nhập để gửi yêu cầu tham gia lớp.');
  const cleanCode = classCode.trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 3) {
    throw new Error('Mã lớp học không hợp lệ. Vui lòng kiểm tra lại.');
  }

  // 1. Look up class by code
  const targetClass = await fetchClassByCode(cleanCode);
  if (!targetClass) {
    throw new Error(`Không tìm thấy lớp học với mã "${cleanCode}". Vui lòng hỏi lại Giáo viên của bạn.`);
  }

  if (targetClass.status === 'archived') {
    throw new Error(`Lớp học "${targetClass.name}" đã được lưu trữ và hiện không nhận học sinh mới.`);
  }

  // 2. Check if student is already in class
  if (targetClass.studentIds?.includes(studentUid)) {
    throw new Error(`Bạn đã là thành viên chính thức của lớp "${targetClass.name}".`);
  }

  // 3. Check if request is already pending or approved
  const qReq = query(
    collection(db, CLASS_JOIN_REQUESTS_COLLECTION),
    where('classId', '==', targetClass.id),
    where('studentUid', '==', studentUid)
  );
  const reqSnap = await getDocs(qReq);
  const existingDocs = reqSnap.docs.map(d => ({ id: d.id, ...d.data() } as ClassJoinRequest));
  if (existingDocs.some(r => r.status === 'approved')) {
    throw new Error(`Bạn đã được phê duyệt vào lớp "${targetClass.name}".`);
  }
  if (existingDocs.some(r => r.status === 'pending')) {
    throw new Error(`Bạn đã gửi yêu cầu tham gia lớp "${targetClass.name}" rồi. Vui lòng đợi Giáo viên phê duyệt.`);
  }

  // 4. Create real pending join request (deterministic ID per class + student to prevent duplicates)
  const reqId = `req_${targetClass.id}_${studentUid}`;
  const now = new Date().toISOString();
  const joinReq: ClassJoinRequest = {
    id: reqId,
    classId: targetClass.id,
    className: targetClass.name,
    classCode: targetClass.code,
    studentId: studentUid,
    studentUid,
    studentName: studentName || 'Học sinh',
    studentEmail: studentEmail || '',
    teacherId: targetClass.teacherId,
    status: 'pending',
    requestedAt: now
  };

  try {
    await setDoc(doc(db, CLASS_JOIN_REQUESTS_COLLECTION, reqId), joinReq);
    return {
      success: true,
      message: `Đã gửi yêu cầu tham gia lớp "${targetClass.name}" thành công! Giáo viên sẽ xét duyệt hồ sơ của bạn.`,
      request: joinReq
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${CLASS_JOIN_REQUESTS_COLLECTION}/${reqId}`);
    throw error;
  }
}

export async function fetchClassJoinRequests(teacherId: string): Promise<ClassJoinRequest[]> {
  if (!isClientAuthorized()) return [];
  const colPath = CLASS_JOIN_REQUESTS_COLLECTION;
  try {
    const q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    const snapshot = await getDocs(q);
    const requests: ClassJoinRequest[] = [];
    snapshot.forEach(d => requests.push({ id: d.id, ...d.data() } as ClassJoinRequest));
    return requests.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function fetchStudentJoinRequests(studentUid: string): Promise<ClassJoinRequest[]> {
  if (!isClientAuthorized()) return [];
  const colPath = CLASS_JOIN_REQUESTS_COLLECTION;
  try {
    const q = query(collection(db, colPath), where('studentUid', '==', studentUid));
    const snapshot = await getDocs(q);
    const requests: ClassJoinRequest[] = [];
    snapshot.forEach(d => requests.push({ id: d.id, ...d.data() } as ClassJoinRequest));
    return requests.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function approveClassJoinRequest(
  requestId: string,
  teacherUid: string
): Promise<{ success: boolean; message: string }> {
  const reqRef = doc(db, CLASS_JOIN_REQUESTS_COLLECTION, requestId);
  const snap = await getDoc(reqRef);
  if (!snap.exists()) throw new Error('Không tìm thấy yêu cầu tham gia lớp học.');
  const reqData = snap.data() as ClassJoinRequest;

  // Authorization check: Must be class teacher or admin
  const isOwner = reqData.teacherId === teacherUid;
  if (!isOwner) {
    const adminSnap = await getDoc(doc(db, 'admins', teacherUid)).catch(() => null);
    if (!adminSnap || !adminSnap.exists()) {
      throw new Error('Từ chối truy cập: Bạn không có quyền phê duyệt học sinh cho lớp học của giáo viên khác.');
    }
  }

  const now = new Date().toISOString();

  // 1. Update request status to approved
  await updateDoc(reqRef, {
    status: 'approved',
    approvedAt: now,
    approvedBy: teacherUid,
    reviewedAt: now,
    reviewedBy: teacherUid
  });

  // 2. Add student to class in /classes
  const clsRef = doc(db, CLASSES_COLLECTION, reqData.classId);
  const clsSnap = await getDoc(clsRef);
  if (clsSnap.exists()) {
    const clsData = clsSnap.data() as ClassRoom;
    const currentStudentIds = new Set(clsData.studentIds || []);
    currentStudentIds.add(reqData.studentUid);
    if (reqData.studentId) currentStudentIds.add(reqData.studentId);

    await updateDoc(clsRef, {
      studentIds: Array.from(currentStudentIds),
      updatedAt: now
    });
  }

  // 3. Ensure student profile exists and has classId in /students
  const stuRef = doc(db, STUDENTS_COLLECTION, reqData.studentUid);
  const stuSnap = await getDoc(stuRef).catch(() => null);
  if (stuSnap && stuSnap.exists()) {
    const stuData = stuSnap.data() as Student;
    const classIds = new Set(stuData.classIds || []);
    if (stuData.classId) classIds.add(stuData.classId);
    classIds.add(reqData.classId);
    await updateDoc(stuRef, {
      classIds: Array.from(classIds),
      classId: reqData.classId,
      fullName: stuData.fullName && stuData.fullName !== 'Học sinh' ? stuData.fullName : (reqData.studentName || 'Học sinh'),
      email: stuData.email || reqData.studentEmail || '',
      updatedAt: now
    }).catch(err => console.warn('[Update Student classIds Warning]', err));
  } else {
    // Create missing Student profile for self-registered user
    const newStu: Student = {
      id: reqData.studentUid,
      teacherId: reqData.teacherId || 'system',
      fullName: reqData.studentName || 'Học sinh',
      studentCode: `HS-${reqData.studentUid.slice(0, 6).toUpperCase()}`,
      email: reqData.studentEmail || '',
      phone: '',
      dateOfBirth: '2010-01-01',
      gender: 'other',
      classIds: [reqData.classId],
      classId: reqData.classId,
      status: 'active',
      notes: '',
      averageScore: 0,
      examHistory: [],
      createdAt: now,
      updatedAt: now
    };
    await setDoc(stuRef, newStu).catch(err => console.warn('[Create Student on Approve Warning]', err));
  }

  // 4. Create/Update deterministic official enrollment record
  const enrId = `enr_${reqData.classId}_${reqData.studentUid}`;
  const enrollment: ClassEnrollment = {
    id: enrId,
    classId: reqData.classId,
    studentId: reqData.studentId || reqData.studentUid,
    studentUid: reqData.studentUid,
    teacherId: reqData.teacherId,
    requestedAt: reqData.requestedAt || now,
    enrolledAt: now,
    approvedAt: now,
    approvedBy: teacherUid,
    status: 'approved'
  };
  await setDoc(doc(db, CLASS_ENROLLMENTS_COLLECTION, enrId), enrollment).catch(() => null);

  return {
    success: true,
    message: `Đã phê duyệt cho học sinh ${reqData.studentName} tham gia lớp ${reqData.className}.`
  };
}

export async function rejectClassJoinRequest(
  requestId: string,
  teacherUid: string
): Promise<{ success: boolean; message: string }> {
  const reqRef = doc(db, CLASS_JOIN_REQUESTS_COLLECTION, requestId);
  const snap = await getDoc(reqRef);
  if (!snap.exists()) throw new Error('Không tìm thấy yêu cầu tham gia lớp học.');
  const reqData = snap.data() as ClassJoinRequest;

  // Authorization check: Must be class teacher or admin
  const isOwner = reqData.teacherId === teacherUid;
  if (!isOwner) {
    const adminSnap = await getDoc(doc(db, 'admins', teacherUid)).catch(() => null);
    if (!adminSnap || !adminSnap.exists()) {
      throw new Error('Từ chối truy cập: Bạn không có quyền từ chối học sinh cho lớp học của giáo viên khác.');
    }
  }

  const now = new Date().toISOString();
  await updateDoc(reqRef, {
    status: 'rejected',
    reviewedAt: now,
    reviewedBy: teacherUid
  });

  return {
    success: true,
    message: `Đã từ chối yêu cầu tham gia lớp của học sinh ${reqData.studentName}.`
  };
}

// Reconcile existing class memberships safely so approved students and class rosters stay in sync
export async function reconcileClassMemberships(
  classes: ClassRoom[],
  students: Student[],
  joinRequests: ClassJoinRequest[]
): Promise<{ reconciledClasses: ClassRoom[]; reconciledStudents: Student[] }> {
  const teacherUidSet = new Set<string>(
    classes.map(c => c.teacherId).filter(Boolean)
  );

  const classMap = new Map<string, ClassRoom>();
  classes.forEach(c => {
    const cleanIds = Array.from(
      new Set((c.studentIds || []).filter(id => Boolean(id) && id !== c.teacherId))
    );
    classMap.set(c.id, { ...c, studentIds: cleanIds });
  });

  // Index students by canonical id, userId, and lowercase email to prevent duplicate synthesis
  const studentMap = new Map<string, Student>();
  const aliasToCanonicalId = new Map<string, string>();
  const emailToCanonicalId = new Map<string, string>();

  const registerStudentInMaps = (stu: Student) => {
    const cIds = new Set<string>(stu.classIds || []);
    if (stu.classId) cIds.add(stu.classId);
    const normalized: Student = { ...stu, classIds: Array.from(cIds) };
    studentMap.set(normalized.id, normalized);
    aliasToCanonicalId.set(normalized.id, normalized.id);
    if (normalized.userId) {
      aliasToCanonicalId.set(normalized.userId, normalized.id);
    }
    const cleanEmail = (normalized.email || '').trim().toLowerCase();
    if (cleanEmail) {
      emailToCanonicalId.set(cleanEmail, normalized.id);
    }
  };

  for (const s of students) {
    if (!s || !s.id) continue;
    if (teacherUidSet.has(s.id) || (s.userId && teacherUidSet.has(s.userId))) continue;
    const rawRole = String((s as any).role || '').toLowerCase();
    if (rawRole === 'teacher' || rawRole === 'admin') continue;

    const cleanEmail = (s.email || '').trim().toLowerCase();
    const existingCanonicalId =
      aliasToCanonicalId.get(s.id) ||
      (s.userId ? aliasToCanonicalId.get(s.userId) : undefined) ||
      (cleanEmail ? emailToCanonicalId.get(cleanEmail) : undefined);

    if (existingCanonicalId && studentMap.has(existingCanonicalId)) {
      // Merge duplicate student record into the canonical record
      const existing = studentMap.get(existingCanonicalId)!;
      const mergedClassIds = Array.from(
        new Set([
          ...(existing.classIds || []),
          ...(s.classIds || []),
          ...(s.classId ? [s.classId] : []),
        ].filter(Boolean))
      );
      const updated: Student = {
        ...existing,
        fullName:
          existing.fullName && existing.fullName !== 'Học sinh'
            ? existing.fullName
            : s.fullName || existing.fullName,
        email: existing.email || s.email || '',
        userId: existing.userId || s.userId || (!s.id.startsWith('stu_') ? s.id : undefined),
        classIds: mergedClassIds,
      };
      studentMap.set(existingCanonicalId, updated);
      aliasToCanonicalId.set(s.id, existingCanonicalId);
      if (s.userId) aliasToCanonicalId.set(s.userId, existingCanonicalId);
      if (cleanEmail) emailToCanonicalId.set(cleanEmail, existingCanonicalId);
    } else {
      registerStudentInMaps(s);
    }
  }

  const classesToPatch = new Set<string>();
  const studentsToPatch = new Set<string>();
  const studentsToCreate = new Set<string>();
  const now = new Date().toISOString();

  // 1. Reconcile from approved joinRequests
  for (const req of joinRequests) {
    if (req.status !== 'approved') continue;
    const stuUid = (req.studentUid || req.studentId || '').trim();
    const reqEmail = (req.studentEmail || '').trim().toLowerCase();
    if (!stuUid || !req.classId) continue;
    if (teacherUidSet.has(stuUid)) continue;

    const canonicalId =
      aliasToCanonicalId.get(stuUid) ||
      (reqEmail ? emailToCanonicalId.get(reqEmail) : undefined) ||
      stuUid;

    const cls = classMap.get(req.classId);
    if (cls && !cls.studentIds.includes(canonicalId)) {
      cls.studentIds = Array.from(new Set([...cls.studentIds, canonicalId]));
      classesToPatch.add(cls.id);
    }

    const existingStu = studentMap.get(canonicalId);
    if (existingStu) {
      if (!existingStu.classIds.includes(req.classId)) {
        existingStu.classIds = Array.from(new Set([...existingStu.classIds, req.classId]));
        studentsToPatch.add(canonicalId);
      }
    } else {
      const synthesized: Student = {
        id: stuUid,
        userId: stuUid,
        teacherId: req.teacherId || cls?.teacherId || 'system',
        fullName: req.studentName || 'Học sinh',
        studentCode: `HS-${stuUid.slice(0, 6).toUpperCase()}`,
        email: req.studentEmail || '',
        phone: '',
        dateOfBirth: '2010-01-01',
        gender: 'other',
        classIds: [req.classId],
        classId: req.classId,
        status: 'active',
        notes: '',
        averageScore: 0,
        examHistory: [],
        createdAt: req.requestedAt || now,
        updatedAt: now
      };
      registerStudentInMaps(synthesized);
      studentsToCreate.add(stuUid);
    }
  }

  // 2. Bidirectional sync between class.studentIds and student.classIds (with canonical ID normalization)
  for (const cls of classMap.values()) {
    const isSampleCls =
      cls.id.startsWith('cls_10A1_') ||
      cls.id.startsWith('cls_10A2_') ||
      cls.id.startsWith('cls_11B1_');
    const canonicalMemberIds = new Set<string>();

    for (const rawStuId of cls.studentIds) {
      if (!rawStuId || teacherUidSet.has(rawStuId)) continue;
      const canonicalId = aliasToCanonicalId.get(rawStuId) || rawStuId;
      const stu = studentMap.get(canonicalId);
      if (stu) {
        const isSampleStu = stu.isSample === true || stu.id.startsWith('stu_sample_');
        if (isSampleStu && !isSampleCls) continue;
        canonicalMemberIds.add(stu.id);
        if (!stu.classIds.includes(cls.id)) {
          stu.classIds = Array.from(new Set([...stu.classIds, cls.id]));
          studentsToPatch.add(stu.id);
        }
      } else {
        canonicalMemberIds.add(canonicalId);
      }
    }

    const updatedIds = Array.from(canonicalMemberIds);
    if (
      updatedIds.length !== cls.studentIds.length ||
      updatedIds.some((id, idx) => id !== cls.studentIds[idx])
    ) {
      cls.studentIds = updatedIds;
      classesToPatch.add(cls.id);
    }
  }

  for (const stu of studentMap.values()) {
    const isSampleStu = stu.isSample === true || stu.id.startsWith('stu_sample_');
    for (const cid of stu.classIds) {
      const cls = classMap.get(cid);
      if (!cls) continue;
      const isSampleCls =
        cls.id.startsWith('cls_10A1_') ||
        cls.id.startsWith('cls_10A2_') ||
        cls.id.startsWith('cls_11B1_');
      if (isSampleStu && !isSampleCls) continue;

      if (!cls.studentIds.includes(stu.id)) {
        cls.studentIds = Array.from(new Set([...cls.studentIds, stu.id]));
        classesToPatch.add(cls.id);
      }
    }
  }

  // Persist repairs in background without blocking UI
  if (isClientAuthorized()) {
    for (const cid of classesToPatch) {
      const cls = classMap.get(cid);
      if (cls) {
        updateDoc(doc(db, CLASSES_COLLECTION, cid), {
          studentIds: cls.studentIds,
          updatedAt: now
        }).catch(() => null);
      }
    }
    for (const sid of studentsToCreate) {
      const stu = studentMap.get(sid);
      if (stu) {
        setDoc(doc(db, STUDENTS_COLLECTION, sid), stu).catch(() => null);
      }
    }
    for (const sid of studentsToPatch) {
      if (studentsToCreate.has(sid)) continue;
      const stu = studentMap.get(sid);
      if (stu) {
        updateDoc(doc(db, STUDENTS_COLLECTION, sid), {
          classIds: stu.classIds,
          updatedAt: now
        }).catch(() => null);
      }
    }
  }

  return {
    reconciledClasses: Array.from(classMap.values()),
    reconciledStudents: Array.from(studentMap.values())
  };
}

// --- SUBJECT SERVICES ---

export async function fetchSubjects(teacherId: string, isStudent = false): Promise<Subject[]> {
  if (!isClientAuthorized()) return [];
  const colPath = SUBJECTS_COLLECTION;
  try {
    const q = isStudent
      ? query(collection(db, colPath))
      : query(collection(db, colPath), where('teacherId', '==', teacherId));
    const snapshot = await getDocs(q);
    const subjects: Subject[] = [];
    snapshot.forEach(docSnap => {
      subjects.push({ id: docSnap.id, ...docSnap.data() } as Subject);
    });
    return subjects;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createSubject(
  teacherId: string,
  data: Omit<Subject, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<Subject> {
  const colPath = SUBJECTS_COLLECTION;
  const newId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;

  const newSub: Subject = {
    id: newId,
    teacherId: effectiveTeacherId,
    ...data,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), newSub);
    return newSub;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateSubject(
  id: string,
  updates: Partial<Omit<Subject, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${SUBJECTS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteSubject(id: string): Promise<void> {
  const docPath = `${SUBJECTS_COLLECTION}/${id}`;
  try {
    // Clean up child topics and skills belonging to this subject
    try {
      const topicsSnap = await getDocs(
        query(collection(db, TOPICS_COLLECTION), where('subjectId', '==', id))
      );
      for (const tDoc of topicsSnap.docs) {
        await deleteDoc(tDoc.ref).catch(() => null);
      }
      const skillsSnap = await getDocs(
        query(collection(db, SKILLS_COLLECTION), where('subjectId', '==', id))
      );
      for (const sDoc of skillsSnap.docs) {
        await deleteDoc(sDoc.ref).catch(() => null);
      }
    } catch (e) {
      console.warn('[DeleteSubject Cascade Warning]', e);
    }

    await deleteDoc(doc(db, SUBJECTS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// --- TOPIC SERVICES ---

export async function fetchTopics(
  teacherId: string,
  subjectId?: string,
  isStudent: boolean = false
): Promise<Topic[]> {
  if (!isClientAuthorized()) return [];
  const colPath = TOPICS_COLLECTION;
  try {
    let q;
    if (isStudent) {
      q = subjectId
        ? query(collection(db, colPath), where('subjectId', '==', subjectId))
        : query(collection(db, colPath));
    } else if (subjectId) {
      q = query(
        collection(db, colPath),
        where('teacherId', '==', teacherId),
        where('subjectId', '==', subjectId)
      );
    } else {
      q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    }
    const snapshot = await getDocs(q);
    const topics: Topic[] = [];
    snapshot.forEach(docSnap => {
      topics.push({ id: docSnap.id, ...docSnap.data() } as Topic);
    });
    return topics.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createTopic(
  teacherId: string,
  data: Omit<Topic, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<Topic> {
  const colPath = TOPICS_COLLECTION;
  const newId = `top_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const newTopic: Topic = {
    id: newId,
    teacherId,
    ...data,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), newTopic);
    return newTopic;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function deleteTopic(id: string): Promise<void> {
  const docPath = `${TOPICS_COLLECTION}/${id}`;
  try {
    // Clean up child skills belonging to this topic
    try {
      const skillsSnap = await getDocs(
        query(collection(db, SKILLS_COLLECTION), where('topicId', '==', id))
      );
      for (const sDoc of skillsSnap.docs) {
        await deleteDoc(sDoc.ref).catch(() => null);
      }
    } catch (e) {
      console.warn('[DeleteTopic Cascade Warning]', e);
    }

    await deleteDoc(doc(db, TOPICS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// --- SKILL SERVICES ---

export async function fetchSkills(
  teacherId: string,
  subjectId?: string,
  isStudent: boolean = false
): Promise<Skill[]> {
  if (!isClientAuthorized()) return [];
  const colPath = SKILLS_COLLECTION;
  try {
    let q;
    if (isStudent) {
      q = subjectId
        ? query(collection(db, colPath), where('subjectId', '==', subjectId))
        : query(collection(db, colPath));
    } else if (subjectId) {
      q = query(
        collection(db, colPath),
        where('teacherId', '==', teacherId),
        where('subjectId', '==', subjectId)
      );
    } else {
      q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    }
    const snapshot = await getDocs(q);
    const skills: Skill[] = [];
    snapshot.forEach(docSnap => {
      skills.push({ id: docSnap.id, ...docSnap.data() } as Skill);
    });
    return skills;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createSkill(
  teacherId: string,
  data: Omit<Skill, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<Skill> {
  const colPath = SKILLS_COLLECTION;
  const newId = `skl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const newSkill: Skill = {
    id: newId,
    teacherId,
    ...data,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), newSkill);
    return newSkill;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function deleteSkill(id: string): Promise<void> {
  const docPath = `${SKILLS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SKILLS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

/**
 * Synchronizes chapters and lessons from the Virtual Physics Lab (KNTT GDPT 2018)
 * into SmartExam's `subjects`, `topics`, and `skills` collections using chunked Firestore batches.
 * Non-destructive and idempotent: never deletes or overwrites unrelated teacher curriculum data.
 */
export async function syncPhysicsLabCurriculumToFirestore(
  teacherId: string,
  existingSubjects: Subject[],
  existingTopics: Topic[],
  existingSkills: Skill[],
  options?: PhysicsCurriculumSyncOptions
): Promise<PhysicsCurriculumSyncResult> {
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;
  const plan = planPhysicsCurriculumSync({
    teacherId: effectiveTeacherId,
    existingSubjects,
    existingTopics,
    existingSkills,
    options,
  });

  if (plan.totalWrites > 0) {
    type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;
    const ops: BatchOp[] = [];

    for (const sub of plan.subjectsToCreate) {
      ops.push((batch) => batch.set(doc(db, SUBJECTS_COLLECTION, sub.id), sub));
    }
    for (const top of plan.topicsToCreate) {
      ops.push((batch) => batch.set(doc(db, TOPICS_COLLECTION, top.id), top));
    }
    for (const top of plan.topicsToUpdate) {
      ops.push((batch) =>
        batch.update(doc(db, TOPICS_COLLECTION, top.id), {
          name: top.name,
          order: top.order,
          description: top.description ?? '',
          updatedAt: top.updatedAt,
        })
      );
    }
    for (const skl of plan.skillsToCreate) {
      ops.push((batch) => batch.set(doc(db, SKILLS_COLLECTION, skl.id), skl));
    }
    for (const skl of plan.skillsToUpdate) {
      ops.push((batch) =>
        batch.update(doc(db, SKILLS_COLLECTION, skl.id), {
          name: skl.name,
          code: skl.code,
          difficulty: skl.difficulty,
          description: skl.description ?? '',
          updatedAt: skl.updatedAt,
        })
      );
    }

    const BATCH_LIMIT = 400;
    try {
      for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        const slice = ops.slice(i, i + BATCH_LIMIT);
        for (const applyOp of slice) {
          applyOp(batch);
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${SUBJECTS_COLLECTION}/${TOPICS_COLLECTION}/${SKILLS_COLLECTION}`);
      throw error;
    }
  }

  const merged = mergePhysicsSyncPlanIntoState({
    existingSubjects,
    existingTopics,
    existingSkills,
    plan,
  });

  return {
    createdSubjects: plan.subjectsToCreate.length,
    reusedSubjects: plan.reusedSubjectIds.length,
    createdTopics: plan.topicsToCreate.length,
    updatedTopics: plan.topicsToUpdate.length,
    reusedTopics: plan.reusedTopicIds.length,
    createdSkills: plan.skillsToCreate.length,
    updatedSkills: plan.skillsToUpdate.length,
    reusedSkills: plan.reusedSkillIds.length,
    totalWrites: plan.totalWrites,
    primarySubjectId: plan.primarySubjectId,
    subjects: merged.subjects,
    topics: merged.topics,
    skills: merged.skills,
  };
}

// --- SEED SAMPLE DATA (approx. 50 students, 3 classes, subjects, topics, skills) ---

export const SAMPLE_STUDENT_NAMES = [
  'Nguyễn Văn An', 'Trần Thị Mai Anh', 'Lê Hoàng Nam', 'Phạm Minh Tuấn', 'Hoàng Thu Trang',
  'Vũ Đức Huy', 'Đặng Phương Linh', 'Bùi Gia Bảo', 'Đỗ Quỳnh Chi', 'Ngô Quốc Dũng',
  'Dương Hải Đăng', 'Lý Cẩm Tú', 'Trịnh Bảo Ngọc', 'Phan Thanh Tùng', 'Hồ Diệu My',
  'Võ Nguyên Khang', 'Lâm Gia Hân', 'Tạ Minh Khôi', 'Đoàn Thảo Vy', 'Trương Tuấn Kiệt',
  'Nguyễn Thúy Hằng', 'Trần Hữu Phước', 'Lê Bích Ngọc', 'Phạm Công Thành', 'Hoàng Yến Nhi',
  'Vũ Đình Quang', 'Đặng Nhật Minh', 'Bùi Thị Lan Anh', 'Đỗ Trung Kiên', 'Ngô Khánh Linh',
  'Dương Việt Anh', 'Lý Mỹ Duyên', 'Trịnh Tiến Đạt', 'Phan Ngọc Ánh', 'Hồ Văn Long',
  'Võ Thị Trúc Quỳnh', 'Lâm Tuấn Phong', 'Tạ Thu Thảo', 'Đoàn Trọng Nghĩa', 'Trương Hồng Nhung',
  'Nguyễn Anh Khoa', 'Trần Kim Cương', 'Lê Thị Thu Hà', 'Phạm Đình Bách', 'Hoàng Bảo Trâm',
  'Vũ Đức Trọng', 'Đặng Kim Ngân', 'Bùi Xuân Trường', 'Đỗ Nhật Ánh', 'Ngô Hải Yến'
];

export async function seedSampleData(teacherId: string): Promise<{ studentsCount: number; classesCount: number }> {
  const now = new Date().toISOString();
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;
  const cleanId = effectiveTeacherId.replace(/[^a-zA-Z0-9_]/g, '_');

  let successfullyCreatedStudents = 0;
  let successfullyCreatedClasses = 0;

  // 1. Prepare Subjects Data
  const subjectsData: Subject[] = [
    {
      id: `sub_math_${cleanId}`,
      teacherId: effectiveTeacherId,
      name: 'Toán học 10',
      code: 'TOAN10',
      color: '#2563eb',
      description: 'Chương trình Toán học THPT - Khối 10: Đại số, Hình học và Thống kê',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `sub_cs_${cleanId}`,
      teacherId: effectiveTeacherId,
      name: 'Tin học 10',
      code: 'TIN10',
      color: '#059669',
      description: 'Khoa học máy tính, Ngôn ngữ lập trình Python và Cơ sở dữ liệu',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `sub_eng_${cleanId}`,
      teacherId: effectiveTeacherId,
      name: 'Tiếng Anh 10',
      code: 'ENG10',
      color: '#7c3aed',
      description: 'Tiếng Anh trung học phổ thông, Ngữ pháp và Kỹ năng giao tiếp',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 2. Prepare Classes Data
  const classA1Id = `cls_10A1_${cleanId}`;
  const classA2Id = `cls_10A2_${cleanId}`;
  const classB1Id = `cls_11B1_${cleanId}`;

  const class10A1Students: string[] = [];
  const class10A2Students: string[] = [];
  const class11B1Students: string[] = [];

  // 3. Prepare 50 Students conforming to schema with isSample: true
  const createdStudents: Student[] = [];

  for (let i = 0; i < SAMPLE_STUDENT_NAMES.length; i++) {
    const fullName = SAMPLE_STUDENT_NAMES[i];
    const stuId = `stu_sample_${cleanId}_${(i + 1).toString().padStart(3, '0')}`;
    const code = `HS2025-${(i + 1).toString().padStart(3, '0')}`;
    const emailName = fullName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.');
    const email = `${emailName}@student.smartexam.edu.vn`;
    const gender = i % 2 === 0 ? 'male' : 'female';
    const baseScore = 6.5 + (Math.sin(i) * 3);
    const avgScore = Math.min(10, Math.max(4.5, Number(baseScore.toFixed(1))));

    let assignedClasses: string[] = [];
    if (i < 20) {
      assignedClasses = [classA1Id];
      class10A1Students.push(stuId);
    } else if (i < 38) {
      assignedClasses = [classA2Id];
      class10A2Students.push(stuId);
    } else {
      assignedClasses = [classB1Id];
      class11B1Students.push(stuId);
    }

    const examHistory = [
      {
        id: `eh_${i}_1`,
        examTitle: 'Kiểm tra 15 phút: Hàm số bậc hai',
        subjectName: 'Toán học 10',
        score: Math.min(10, Math.max(5, Math.round((avgScore + (Math.random() * 2 - 1)) * 10) / 10)),
        maxScore: 10,
        date: '2026-10-15',
        status: 'passed' as const
      },
      {
        id: `eh_${i}_2`,
        examTitle: 'Giữa kỳ I: Lập trình Python căn bản',
        subjectName: 'Tin học 10',
        score: Math.min(10, Math.max(4, Math.round((avgScore + (Math.random() * 1.5 - 0.7)) * 10) / 10)),
        maxScore: 10,
        date: '2026-10-25',
        status: avgScore >= 5 ? ('passed' as const) : ('failed' as const)
      }
    ];

    const student: Student = {
      id: stuId,
      teacherId: effectiveTeacherId,
      fullName,
      studentCode: code,
      email,
      phone: `09${Math.floor(10000000 + Math.random() * 89999999)}`,
      dateOfBirth: `2010-${(1 + (i % 12)).toString().padStart(2, '0')}-${(1 + (i % 28)).toString().padStart(2, '0')}`,
      gender,
      classIds: assignedClasses,
      status: i === 49 ? 'inactive' : 'active',
      notes: i === 0 ? 'Lớp trưởng năng nổ, học tốt môn Toán' : (i === 15 ? 'Cần hỗ trợ thêm về lập trình' : ''),
      averageScore: avgScore,
      examHistory,
      isSample: true,
      createdAt: now,
      updatedAt: now
    };

    createdStudents.push(student);
  }

  const classesData: ClassRoom[] = [
    {
      id: classA1Id,
      teacherId: effectiveTeacherId,
      name: 'Lớp 10A1',
      code: 'CLS-10A1',
      grade: 'Lớp 10',
      academicYear: '2025 - 2026',
      subjectIds: [subjectsData[0].id, subjectsData[1].id],
      studentIds: class10A1Students,
      status: 'active',
      description: 'Lớp chuyên Toán - Tin học',
      createdAt: now,
      updatedAt: now
    },
    {
      id: classA2Id,
      teacherId: effectiveTeacherId,
      name: 'Lớp 10A2',
      code: 'CLS-10A2',
      grade: 'Lớp 10',
      academicYear: '2025 - 2026',
      subjectIds: [subjectsData[0].id, subjectsData[2].id],
      studentIds: class10A2Students,
      status: 'active',
      description: 'Lớp tự nhiên chất lượng cao',
      createdAt: now,
      updatedAt: now
    },
    {
      id: classB1Id,
      teacherId: effectiveTeacherId,
      name: 'Lớp 11B1',
      code: 'CLS-11B1',
      grade: 'Lớp 11',
      academicYear: '2025 - 2026',
      subjectIds: [subjectsData[0].id, subjectsData[1].id, subjectsData[2].id],
      studentIds: class11B1Students,
      status: 'active',
      description: 'Lớp nâng cao Khối 11',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 4. Prepare Topics & Skills
  const topicsData: Topic[] = [
    {
      id: `top_math_1_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      name: 'Chương 1: Mệnh đề và Tập hợp',
      order: 1,
      description: 'Khái niệm mệnh đề toán học, các phép toán trên tập hợp',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `top_math_2_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      name: 'Chương 2: Bất phương trình và Hệ bất phương trình bậc nhất hai ẩn',
      order: 2,
      description: 'Biểu diễn miền nghiệm trên mặt phẳng tọa độ',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `top_math_3_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      name: 'Chương 3: Hàm số và Đồ thị bậc hai',
      order: 3,
      description: 'Khảo sát và vẽ đồ thị hàm số bậc hai y = ax^2 + bx + c',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `top_cs_1_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[1].id,
      name: 'Chương 1: Kiểu dữ liệu và Biến trong Python',
      order: 1,
      description: 'Làm quen môi trường lập trình, biến, kiểu int, float, str, bool',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `top_cs_2_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[1].id,
      name: 'Chương 2: Cấu trúc rẽ nhánh if-else và Vòng lặp',
      order: 2,
      description: 'Cấu trúc điều khiển và vòng lặp for/while trong Python',
      createdAt: now,
      updatedAt: now
    }
  ];

  const skillsData: Skill[] = [
    {
      id: `skl_1_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      topicId: topicsData[0].id,
      name: 'Xác định mệnh đề đúng / sai',
      code: 'MD-01',
      difficulty: 'easy',
      description: 'Phân biệt câu nói thông thường và mệnh đề toán học',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `skl_2_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      topicId: topicsData[2].id,
      name: 'Xác định tọa độ đỉnh và trục đối xứng parabol',
      code: 'HS-02',
      difficulty: 'medium',
      description: 'Vận dụng công thức x = -b/(2a)',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `skl_3_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[0].id,
      topicId: topicsData[2].id,
      name: 'Giải bài toán thực tế cực trị hàm bậc hai',
      code: 'HS-03',
      difficulty: 'hard',
      description: 'Tìm giá trị lớn nhất, nhỏ nhất trong bài toán tối ưu chi phí',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `skl_4_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[1].id,
      topicId: topicsData[3].id,
      name: 'Khai báo và ép kiểu dữ liệu Python',
      code: 'PY-01',
      difficulty: 'easy',
      description: 'Sử dụng các hàm int(), float(), str() chính xác',
      createdAt: now,
      updatedAt: now
    },
    {
      id: `skl_5_${cleanId}`,
      teacherId: effectiveTeacherId,
      subjectId: subjectsData[1].id,
      topicId: topicsData[4].id,
      name: 'Viết thuật toán tìm ước chung lớn nhất (UCLN)',
      code: 'PY-02',
      difficulty: 'medium',
      description: 'Sử dụng vòng lặp while với thuật toán Euclid',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 5. EXECUTE BATCHED WRITES IN SAFE CHUNKS (Max limit is 500 ops per batch)
  try {
    // Batch 1: Subjects and Classes (6 ops)
    const batch1 = writeBatch(db);
    for (const sub of subjectsData) {
      batch1.set(doc(db, SUBJECTS_COLLECTION, sub.id), sub);
    }
    for (const cls of classesData) {
      batch1.set(doc(db, CLASSES_COLLECTION, cls.id), cls);
    }
    await batch1.commit();
    successfullyCreatedClasses = classesData.length;

    // Batch 2: Students chunk 1 (25 ops)
    const batch2 = writeBatch(db);
    const chunk1 = createdStudents.slice(0, 25);
    for (const stu of chunk1) {
      batch2.set(doc(db, STUDENTS_COLLECTION, stu.id), stu);
    }
    await batch2.commit();
    successfullyCreatedStudents += chunk1.length;

    // Batch 3: Students chunk 2 (25 ops)
    const batch3 = writeBatch(db);
    const chunk2 = createdStudents.slice(25, 50);
    for (const stu of chunk2) {
      batch3.set(doc(db, STUDENTS_COLLECTION, stu.id), stu);
    }
    await batch3.commit();
    successfullyCreatedStudents += chunk2.length;

    // Batch 4: Curriculum Topics & Skills (10 ops)
    const batch4 = writeBatch(db);
    for (const top of topicsData) {
      batch4.set(doc(db, TOPICS_COLLECTION, top.id), top);
    }
    for (const skl of skillsData) {
      batch4.set(doc(db, SKILLS_COLLECTION, skl.id), skl);
    }
    await batch4.commit();

    return {
      studentsCount: successfullyCreatedStudents,
      classesCount: successfullyCreatedClasses
    };
  } catch (error: any) {
    console.warn('[Seed Sample Data Direct Batch Warning]', error);
    // Attempt fallback to backend verified endpoint if client permissions fail
    try {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const resp = await fetch('/api/students/seed-sample', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({ teacherId: effectiveTeacherId })
      });
      if (resp.ok) {
        const result = await resp.json();
        return {
          studentsCount: result.studentsCount || 50,
          classesCount: result.classesCount || 3
        };
      }
    } catch (fallbackErr) {
      console.warn('[Seed Sample Backend Fallback Exception]', fallbackErr);
    }

    handleFirestoreError(error, OperationType.CREATE, STUDENTS_COLLECTION);
    throw error;
  }
}

// --- DOCUMENT SERVICES ---

export async function fetchDocuments(teacherId: string): Promise<UploadedDocument[]> {
  if (!isClientAuthorized()) return [];
  const colPath = DOCUMENTS_COLLECTION;
  try {
    const q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    const snapshot = await getDocs(q);
    const docs: UploadedDocument[] = [];
    snapshot.forEach(docSnap => {
      docs.push({ id: docSnap.id, ...docSnap.data() } as UploadedDocument);
    });
    return docs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

function stripUndefinedFields<T extends Record<string, any>>(obj: T): T {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as T;
}

export async function createUploadedDocument(
  teacherId: string,
  data: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<UploadedDocument> {
  const colPath = DOCUMENTS_COLLECTION;
  const newId = `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const effectiveTeacherId =
    auth.currentUser?.uid || (teacherId && teacherId !== 'teacher_user' ? teacherId : '');

  const newDoc: UploadedDocument = stripUndefinedFields({
    id: newId,
    teacherId: effectiveTeacherId,
    ...data,
    createdAt: now,
    updatedAt: now
  });

  try {
    await setDoc(doc(db, colPath, newId), newDoc);
    return newDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateUploadedDocument(
  id: string,
  updates: Partial<Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${DOCUMENTS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, DOCUMENTS_COLLECTION, id);
    await updateDoc(
      docRef,
      stripUndefinedFields({
        ...updates,
        updatedAt: new Date().toISOString()
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteUploadedDocument(id: string): Promise<void> {
  const docPath = `${DOCUMENTS_COLLECTION}/${id}`;
  try {
    // 1. Fetch document record first so we can delete its storage file and uploadedFiles metadata
    const docRef = doc(db, DOCUMENTS_COLLECTION, id);
    const snap = await getDoc(docRef).catch(() => null);
    if (snap && snap.exists()) {
      const docData = snap.data() as UploadedDocument;
      const downloadMatch = (docData.fileUrl || '').match(/\/api\/storage\/download\/([a-zA-Z0-9_-]+)/);
      const extractedFileId = downloadMatch ? downloadMatch[1] : undefined;

      if (docData.storagePath || docData.fileUrl || extractedFileId) {
        const headers = await getApiAuthHeaders(true);
        await fetch('/api/storage/delete-file', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            objectPath: docData.storagePath,
            fileUrl: docData.fileUrl,
            fileId: extractedFileId
          })
        }).catch(err => console.warn('[Delete Document Storage File Warning]', err));
      }

      if (extractedFileId) {
        await deleteDoc(doc(db, 'uploadedFiles', extractedFileId)).catch(() => null);
        await deleteDoc(doc(db, UPLOADED_FILES_COLLECTION, extractedFileId)).catch(() => null);
      }
    }

    // 2. Delete the document record in Firestore
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// --- AI EXTRACTION JOB CLIENT HELPERS ---

export async function startExtractionJob(params: {
  documentId?: string;
  fileId?: string;
  fileUrl?: string;
  storagePath?: string;
  fileData?: string;
  fileName: string;
  fileType: string;
  subjectId?: string;
  subjectName?: string;
  gradeHint?: string;
  mode?: ExtractionJobMode;
  forceRestart?: boolean;
}): Promise<ExtractionJob> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch('/api/ai/extraction-jobs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      ...params,
      userId: auth.currentUser?.uid
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.job) {
    throw new Error(data.error || data.details || 'Không thể khởi tạo tiến trình trích xuất câu hỏi.');
  }
  return data.job as ExtractionJob;
}

export async function pollExtractionJob(jobId: string): Promise<ExtractionJob> {
  const headers = await getApiAuthHeaders(false);
  const res = await fetch(`/api/ai/extraction-jobs/${encodeURIComponent(jobId)}`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.job) {
    throw new Error(data.error || 'Không thể kiểm tra tiến trình trích xuất.');
  }
  return data.job as ExtractionJob;
}

export async function retryExtractionJob(jobId: string, mode?: ExtractionJobMode): Promise<ExtractionJob> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch(`/api/ai/extraction-jobs/${encodeURIComponent(jobId)}/retry`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ mode })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.job) {
    throw new Error(data.error || 'Không thể thử lại tiến trình trích xuất.');
  }
  return data.job as ExtractionJob;
}

export async function cancelExtractionJob(jobId: string): Promise<ExtractionJob> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch(`/api/ai/extraction-jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.job) {
    throw new Error(data.error || 'Không thể hủy tiến trình trích xuất.');
  }
  return data.job as ExtractionJob;
}

export async function fetchExtractionJobs(params?: {
  documentId?: string;
  teacherId?: string;
}): Promise<ExtractionJob[]> {
  const search = new URLSearchParams();
  if (params?.documentId) search.set('documentId', params.documentId);
  if (params?.teacherId) search.set('teacherId', params.teacherId);
  const qs = search.toString();
  const headers = await getApiAuthHeaders(false);
  const res = await fetch(`/api/ai/extraction-jobs${qs ? `?${qs}` : ''}`, { headers });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.jobs) ? (data.jobs as ExtractionJob[]) : [];
}

// ==========================================
// SUPABASE STORAGE (FREE TIER) FILE SERVICES
// ==========================================

export const UPLOADED_FILES_PRIMARY = 'uploadedFiles';

// Validate file format and size (Max 25MB, supported: PDF, DOCX, XLSX, PPTX, JPG, PNG, SVG, WEBP, GIF, TEX, ZIP)
export function validateUploadFile(file: File): void {
  if (!file) {
    throw new Error('Vui lòng chọn tệp từ máy tính của bạn.');
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const ALLOWED_EXTS = [
    'pdf',
    'docx',
    'doc',
    'xlsx',
    'xls',
    'pptx',
    'ppt',
    'jpg',
    'jpeg',
    'png',
    'svg',
    'webp',
    'gif',
    'tex',
    'latex',
    'txt',
    'zip',
  ];

  if (!ALLOWED_EXTS.includes(ext)) {
    throw new Error(
      `Định dạng tệp .${ext} không được hỗ trợ. Vui lòng chọn tệp PDF, DOCX, XLSX, PPTX, TEX, ZIP hoặc JPG/PNG/SVG.`
    );
  }

  const MAX_SIZE = 25 * 1024 * 1024; // 25MB
  if (file.size > MAX_SIZE) {
    throw new Error(
      `Dung lượng tệp "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)}MB) vượt quá giới hạn tối đa cho phép là 25MB.`
    );
  }
}

// Get Supabase Storage configuration status
export async function getStorageProviderStatus(): Promise<StorageConfigStatus> {
  try {
    const headers = await getApiAuthHeaders(false);
    const res = await fetch('/api/storage/status', { headers });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn('Could not fetch storage provider status:', e);
  }
  return {
    configured: false,
    provider: 'server_fallback',
    bucket: 'smartexam-files',
    message: 'Hệ thống đang hoạt động với kho lưu trữ an toàn.'
  };
}

// Get free tier storage usage (1 GB limit)
export async function getStorageUsage(): Promise<StorageUsageInfo> {
  try {
    const headers = await getApiAuthHeaders(false);
    const res = await fetch('/api/storage/usage', { headers });
    if (res.ok) {
      const data = await res.json();
      return {
        totalBytes: data.totalBytes || 0,
        limitBytes: data.limitBytes || 1073741824,
        usedMB: data.usedMB || 0,
        limitMB: data.limitMB || 1024,
        percentUsed: data.percentUsed || 0,
        warningThreshold: data.warningThreshold || 80,
        isNearLimit: Boolean(data.isNearLimit),
        totalFiles: data.totalFiles || 0
      };
    }
  } catch (e) {
    console.warn('Could not fetch storage usage:', e);
  }
  return {
    totalBytes: 0,
    limitBytes: 1073741824,
    usedMB: 0,
    limitMB: 1024,
    percentUsed: 0,
    warningThreshold: 80,
    isNearLimit: false,
    totalFiles: 0
  };
}

export interface SupabaseUploadOptions {
  purpose: 'attachments' | 'submissions' | 'documents' | 'materials' | 'question_images';
  uploaderId: string;
  uploaderRole: 'teacher' | 'student';
  assignmentId?: string;
  classId?: string;
  examId?: string;
  onProgress?: (percent: number, loaded?: number, total?: number) => void;
}

// Core Supabase Storage upload workflow (Requirements 3, 4 & 6):
// 1. Frontend requests signed upload URL from backend (permissions & limits checked server-side)
// 2. Direct upload to Supabase Storage signed URL with real-time XMLHttpRequest progress
// 3. Frontend notifies backend to verify upload & record metadata
// 4. Metadata written to Firestore uploadedFiles collection
export async function uploadFileToSupabaseStorage(
  file: File,
  options: SupabaseUploadOptions
): Promise<{
  fileId: string;
  fileUrl: string;
  storagePath: string;
  name: string;
  size: number;
  type: string;
  record: UploadedFileRecord;
}> {
  validateUploadFile(file);

  console.log('[Supabase Storage Upload Start]', {
    fileName: file.name,
    fileSize: file.size,
    purpose: options.purpose,
    uploaderId: options.uploaderId,
    uploaderRole: options.uploaderRole,
    assignmentId: options.assignmentId
  });

  // Step 1: Request signed upload URL from backend
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const prepRes = await fetch('/api/storage/signed-upload-url', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      purpose: options.purpose,
      userId: options.uploaderId,
      userRole: options.uploaderRole,
      assignmentId: options.assignmentId,
      classId: options.classId,
      examId: options.examId
    })
  });

  const parsedPrep = await parseApiJson(
    prepRes,
    'Lỗi yêu cầu cấp quyền tải tệp lên kho lưu trữ.'
  );

  if (!parsedPrep.ok || !parsedPrep.data) {
    const detail = parsedPrep.data?.details ? ` (${parsedPrep.data.details})` : '';
    throw new Error(`${parsedPrep.error || 'Lỗi yêu cầu cấp quyền tải tệp.'}${detail}`);
  }

  const prepData = parsedPrep.data;
  const { signedUrl, fileId, objectPath, bucketName, storageProvider } = prepData;

  // Step 2: Direct browser-to-Storage upload using XMLHttpRequest for real-time progress
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    if (xhr.upload && options.onProgress) {
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          const percent = Math.round((evt.loaded / evt.total) * 100);
          options.onProgress?.(Math.min(99, percent), evt.loaded, evt.total);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (options.onProgress) options.onProgress(100, file.size, file.size);
        resolve();
      } else {
        try {
          const res = JSON.parse(xhr.responseText);
          reject(new Error(res.error || res.message || `Lỗi tải lên lưu trữ (mã ${xhr.status})`));
        } catch {
          reject(new Error(`Tải tệp lên Supabase Storage thất bại (mã ${xhr.status})`));
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error('Mất kết nối mạng khi tải tệp. Vui lòng kiểm tra đường truyền và thử lại.'));
    };

    xhr.send(file);
  });

  // Step 3: Notify backend to verify file exists in Supabase Storage and register metadata
  const verifyRes = await fetch('/api/storage/verify-and-save', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      fileId,
      objectPath,
      originalName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      purpose: options.purpose,
      uploadedBy: options.uploaderId,
      uploadedByRole: options.uploaderRole,
      assignmentId: options.assignmentId,
      classId: options.classId,
      examId: options.examId
    })
  });

  const parsedVerify = await parseApiJson(
    verifyRes,
    'Xác thực tệp sau khi tải lên thất bại.'
  );

  if (!parsedVerify.ok || !parsedVerify.data) {
    throw new Error(parsedVerify.error || 'Xác thực tệp sau khi tải lên thất bại.');
  }

  const { fileRecord } = parsedVerify.data;

  // Step 4: Record file metadata in Firestore uploadedFiles collection (and uploaded_files)
  const firestoreRecord: UploadedFileRecord = {
    fileId,
    originalName: file.name,
    storageProvider: (storageProvider as any) || 'supabase',
    bucketName: bucketName || 'smartexam-files',
    objectPath,
    mimeType: file.type || 'application/octet-stream',
    fileSize: file.size,
    uploadedBy: options.uploaderId,
    uploadedByRole: options.uploaderRole,
    classId: options.classId || null,
    assignmentId: options.assignmentId || null,
    examId: options.examId || null,
    createdAt: new Date().toISOString(),
    status: 'verified',
    downloadUrl: fileRecord?.downloadUrl,
    teacherId: options.uploaderRole === 'teacher' ? options.uploaderId : (options.assignmentId ? 'assigned_teacher' : options.uploaderId),
    studentId: options.uploaderRole === 'student' ? options.uploaderId : null,
    originalFileName: file.name,
    storagePath: objectPath,
    uploadedAt: new Date().toISOString(),
    uploadStatus: 'completed'
  };

  try {
    await setDoc(doc(db, UPLOADED_FILES_PRIMARY, fileId), firestoreRecord);
    await setDoc(doc(db, UPLOADED_FILES_COLLECTION, fileId), firestoreRecord);
  } catch (fErr) {
    console.warn('Could not sync uploadedFiles metadata into Firestore:', fErr);
  }

  console.log('[Supabase Storage Upload Complete & Verified]', {
    fileId,
    objectPath,
    provider: firestoreRecord.storageProvider
  });

  return {
    fileId,
    fileUrl: fileRecord?.downloadUrl || `/api/storage/download/${fileId}`,
    storagePath: objectPath,
    name: file.name,
    size: file.size,
    type: file.type || file.name.split('.').pop() || 'application/octet-stream',
    record: firestoreRecord
  };
}

// Upload exam original document for question extraction
export async function uploadDocumentFile(
  teacherId: string,
  file: File,
  onProgress?: (percent: number, loaded?: number, total?: number) => void
): Promise<{ fileId: string; fileUrl: string; storagePath: string }> {
  validateUploadFile(file);
  const effectiveTeacherId =
    auth.currentUser?.uid || (teacherId && teacherId !== 'teacher_user' ? teacherId : 'teacher_user');

  const res = await uploadFileToSupabaseStorage(file, {
    purpose: 'documents',
    uploaderId: effectiveTeacherId,
    uploaderRole: 'teacher',
    onProgress
  });

  return { fileId: res.fileId, fileUrl: res.fileUrl, storagePath: res.storagePath };
}

// Upload homework attachment (Teacher) or student submission (Student)
export async function uploadHomeworkFile(
  uploaderId: string,
  file: File,
  folder: 'attachments' | 'submissions' = 'attachments',
  onProgress?: (percent: number, loaded?: number, total?: number) => void,
  assignmentId?: string
): Promise<{ fileId: string; fileUrl: string; storagePath: string; name: string; size: number; type: string }> {
  const isSubmission = folder === 'submissions';
  const res = await uploadFileToSupabaseStorage(file, {
    purpose: folder,
    uploaderId,
    uploaderRole: isSubmission ? 'student' : 'teacher',
    assignmentId,
    onProgress
  });

  return {
    fileId: res.fileId,
    fileUrl: res.fileUrl,
    storagePath: res.storagePath,
    name: res.name,
    size: res.size,
    type: res.type
  };
}

// Time-limited signed download URL resolver (Requirement 5)
// Ensures students cannot access unauthorized files or answer keys
export async function getAuthenticatedFileUrl(
  storagePathOrUrl: string,
  requesterId?: string,
  requesterRole: 'teacher' | 'student' = 'student',
  assignmentId?: string
): Promise<string> {
  if (!storagePathOrUrl) return '';

  // If already full http(s) URL pointing to a signed resource, return directly
  if (storagePathOrUrl.startsWith('http://') || storagePathOrUrl.startsWith('https://')) {
    return storagePathOrUrl;
  }

  // Request fresh time-limited signed download URL from backend with verified Firebase token
  try {
    const headers = await getApiAuthHeaders(true);
    const res = await fetch('/api/storage/signed-download-url', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        objectPath: storagePathOrUrl,
        requesterId: requesterId || auth.currentUser?.uid || 'anonymous',
        requesterRole,
        assignmentId
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.downloadUrl) {
        return data.downloadUrl;
      }
    }
  } catch (err) {
    console.warn('Could not obtain signed download URL:', err);
  }

  return storagePathOrUrl.startsWith('/') ? storagePathOrUrl : '';
}

export async function downloadFileWithAuth(att: {
  fileId?: string;
  storagePath?: string;
  url?: string;
  name?: string;
}): Promise<void> {
  const pathOrUrl = att.storagePath || att.url || (att.fileId ? `/api/storage/download/${att.fileId}` : '');
  const resolvedUrl = await getAuthenticatedFileUrl(pathOrUrl, auth.currentUser?.uid);
  if (!resolvedUrl) {
    throw new Error('Không tìm thấy đường dẫn tải tệp.');
  }
  const link = document.createElement('a');
  link.href = resolvedUrl;
  link.download = att.name || 'tai-lieu';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Upload question illustrations and pasted clipboard images through the shared storage pipeline
export async function uploadQuestionImage(
  teacherId: string,
  file: File | Blob,
  onProgress?: (percent: number, loaded?: number, total?: number) => void,
  options?: { allowSvg?: boolean; allowGif?: boolean }
): Promise<{ fileId: string; fileUrl: string; storagePath: string; mimeType: string }> {
  const validation = await validateImageFile(file, {
    allowSvg: options?.allowSvg ?? true,
    allowGif: options?.allowGif ?? true,
    maxBytes: MAX_QUESTION_IMAGE_BYTES,
  });

  if (!validation.valid || !validation.detectedMimeType || !validation.detectedExt) {
    throw new Error(
      validation.error || 'Tệp hình ảnh không hợp lệ. Hỗ trợ PNG, JPEG, WebP (tối đa 10MB).'
    );
  }

  const normalizedFile = normalizeClipboardImageFile(
    file,
    validation.detectedMimeType,
    validation.detectedExt
  );

  const effectiveTeacherId =
    auth.currentUser?.uid ||
    (teacherId && teacherId !== 'teacher_user' ? teacherId : 'teacher_user');

  const res = await uploadFileToSupabaseStorage(normalizedFile, {
    purpose: 'question_images',
    uploaderId: effectiveTeacherId,
    uploaderRole: 'teacher',
    onProgress
  });

  return {
    fileId: res.fileId,
    fileUrl: res.fileUrl,
    storagePath: res.storagePath,
    mimeType: validation.detectedMimeType,
  };
}

// Delete file with verified authorization
export async function deleteStorageFile(
  objectPath: string,
  fileId?: string,
  requesterRole: 'teacher' | 'student' = 'teacher'
): Promise<void> {
  const headers = await getApiAuthHeaders(true);
  await fetch('/api/storage/delete-file', {
    method: 'POST',
    headers,
    body: JSON.stringify({ objectPath, fileId, requesterRole })
  });
}




// --- QUESTION BANK SERVICES ---

export async function fetchQuestions(teacherId: string, subjectId?: string): Promise<Question[]> {
  if (!isClientAuthorized()) return [];
  const colPath = QUESTIONS_COLLECTION;
  try {
    let q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    if (subjectId) {
      q = query(collection(db, colPath), where('teacherId', '==', teacherId), where('subjectId', '==', subjectId));
    }
    const snapshot = await getDocs(q);
    const questions: Question[] = [];
    snapshot.forEach(docSnap => {
      questions.push({ id: docSnap.id, ...docSnap.data() } as Question);
    });
    return questions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createQuestion(
  teacherId: string,
  data: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'>
): Promise<Question> {
  const colPath = QUESTIONS_COLLECTION;
  const newId = `qst_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  // If correctAnswer is present, store in separate answer_keys collection as well
  if (data.correctAnswer) {
    try {
      const answerDoc = {
        id: `ans_${newId}`,
        questionId: newId,
        teacherId,
        correctAnswer: typeof data.correctAnswer === 'string' ? data.correctAnswer : JSON.stringify(data.correctAnswer),
        detailedExplanation: data.explanation || '',
        createdAt: now,
        updatedAt: now
      };
      await setDoc(doc(db, ANSWER_KEYS_COLLECTION, answerDoc.id), answerDoc);
    } catch (err) {
      console.warn('Could not write separate answer key:', err);
    }
  }

  const newQuestion: Question = {
    id: newId,
    teacherId,
    ...data,
    usageCount: 0,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), stripUndefinedFields(newQuestion));
    return newQuestion;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function createBulkQuestions(
  teacherId: string,
  questionsData: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'>[]
): Promise<Question[]> {
  const results: Question[] = [];
  for (const qData of questionsData) {
    const q = await createQuestion(teacherId, qData);
    results.push(q);
  }
  return results;
}

export async function updateQuestion(
  id: string,
  updates: Partial<Omit<Question, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${QUESTIONS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, QUESTIONS_COLLECTION, id);
    await updateDoc(docRef, stripUndefinedFields({
      ...updates,
      updatedAt: new Date().toISOString()
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteQuestion(id: string): Promise<void> {
  const docPath = `${QUESTIONS_COLLECTION}/${id}`;
  try {
    // Also clean up any protected answer_keys document for this question
    await deleteDoc(doc(db, ANSWER_KEYS_COLLECTION, `ans_${id}`)).catch(() => null);
    await deleteDoc(doc(db, ANSWER_KEYS_COLLECTION, `key_${id}`)).catch(() => null);
    await deleteDoc(doc(db, QUESTIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

export async function duplicateQuestion(teacherId: string, original: Question): Promise<Question> {
  const { id, createdAt, updatedAt, usageCount, ...rest } = original;
  return await createQuestion(teacherId, {
    ...rest,
    questionText: `${rest.questionText} (Bản sao)`,
    status: 'draft'
  });
}

// Seed realistic question bank questions (Math, CS) with LaTeX formulas and diverse types
export async function seedSampleQuestions(teacherId: string, subjects: Subject[]): Promise<number> {
  const mathSub = subjects.find(s => s.code.includes('TOAN')) || subjects[0];
  const csSub = subjects.find(s => s.code.includes('TIN')) || subjects[1] || subjects[0];

  const now = new Date().toISOString();

  const sampleQuestions: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'>[] = [
    {
      questionText: 'Tọa độ đỉnh $I$ của parabol $(P): y = 2x^2 - 4x + 1$ là:',
      subjectId: mathSub?.id || 'sub_math',
      subjectName: mathSub?.name || 'Toán học 10',
      questionType: 'single_choice',
      difficulty: 'easy',
      options: [
        { id: 'A', text: '$I(1; -1)$', isCorrect: true },
        { id: 'B', text: '$I(-1; 7)$', isCorrect: false },
        { id: 'C', text: '$I(2; 1)$', isCorrect: false },
        { id: 'D', text: '$I(1; 1)$', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 0.5,
      explanation: 'Ta có $x_I = -\\frac{b}{2a} = -\\frac{-4}{2 \\times 2} = 1$. Thay $x = 1$ vào phương trình parabol: $y_I = 2(1)^2 - 4(1) + 1 = -1$. Vậy $I(1; -1)$.',
      tags: ['Parabol', 'Hàm bậc hai', 'Tọa độ đỉnh'],
      images: [],
      sourceFileName: 'De_kiem_tra_Toan10_GiuaKy.pdf',
      sourcePage: 1,
      status: 'approved',
      confidenceScore: 0.98
    },
    {
      questionText: 'Tập xác định của hàm số $y = \\sqrt{2x - 4} + \\frac{1}{x - 3}$ là:',
      subjectId: mathSub?.id || 'sub_math',
      subjectName: mathSub?.name || 'Toán học 10',
      questionType: 'single_choice',
      difficulty: 'medium',
      options: [
        { id: 'A', text: '$D = [2; +\\infty) \\setminus \\{3\\}$', isCorrect: true },
        { id: 'B', text: '$D = (2; +\\infty) \\setminus \\{3\\}$', isCorrect: false },
        { id: 'C', text: '$D = [2; 3)$', isCorrect: false },
        { id: 'D', text: '$D = \\mathbb{R} \\setminus \\{3\\}$', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 0.5,
      explanation: 'Điều kiện xác định: $2x - 4 \\ge 0 \\Leftrightarrow x \\ge 2$ và $x - 3 \\ne 0 \\Leftrightarrow x \\ne 3$. Do đó $D = [2; +\\infty) \\setminus \\{3\\}$.',
      tags: ['Tập xác định', 'Căn thức', 'Phân thức'],
      images: [],
      sourceFileName: 'De_kiem_tra_Toan10_GiuaKy.pdf',
      sourcePage: 1,
      status: 'approved',
      confidenceScore: 0.96
    },
    {
      questionText: 'Xét tính Đúng / Sai của các mệnh đề sau về tam thức bậc hai $f(x) = ax^2 + bx + c$ ($a \\ne 0$):',
      subjectId: mathSub?.id || 'sub_math',
      subjectName: mathSub?.name || 'Toán học 10',
      questionType: 'true_false',
      difficulty: 'medium',
      options: [
        { id: 'a', text: 'Nếu $\\Delta < 0$ thì $f(x)$ cùng dấu với hệ số $a$ với mọi $x \\in \\mathbb{R}$', isCorrect: true },
        { id: 'b', text: 'Nếu $\\Delta = 0$ thì $f(x)$ luôn nhận giá trị dương với mọi $x$', isCorrect: false },
        { id: 'c', text: 'Đồ thị hàm số bậc hai luôn có trục đối xứng là đường thẳng $x = -\\frac{b}{2a}$', isCorrect: true },
        { id: 'd', text: 'Bề lõm của parabol quay lên trên khi và chỉ khi hệ số $a < 0$', isCorrect: false }
      ],
      correctAnswer: 'a: Đúng, b: Sai, c: Đúng, d: Sai',
      points: 1.0,
      explanation: 'Ý b sai vì khi $\\Delta = 0$, $f(x)$ cùng dấu với $a$ ngoại trừ tại $x = -b/(2a)$ thì $f(x) = 0$. Ý d sai vì $a > 0$ thì bề lõm quay lên trên.',
      tags: ['Dấu tam thức', 'Định lý dấu', 'Đúng sai'],
      images: [],
      sourceFileName: 'De_on_tap_chuong3.docx',
      sourcePage: 2,
      status: 'approved',
      confidenceScore: 0.95
    },
    {
      questionText: 'Tìm giá trị nhỏ nhất của hàm số $y = x^2 - 6x + 14$ trên đoạn $[0; 5]$:',
      subjectId: mathSub?.id || 'sub_math',
      subjectName: mathSub?.name || 'Toán học 10',
      questionType: 'numeric',
      difficulty: 'medium',
      options: [],
      correctAnswer: '5',
      points: 1.0,
      explanation: 'Đỉnh parabol $x_0 = -(-6)/(2) = 3 \\in [0; 5]$. Giá trị tại đỉnh $y(3) = 3^2 - 6(3) + 14 = 5$. Tại biên: $y(0) = 14$, $y(5) = 25 - 30 + 14 = 9$. Vậy $\\min y = 5$.',
      tags: ['Giá trị nhỏ nhất', 'Cực trị', 'Đoạn'],
      images: [],
      sourceFileName: 'De_on_tap_chuong3.docx',
      sourcePage: 3,
      status: 'approved',
      confidenceScore: 0.94
    },
    {
      questionText: 'Trong ngôn ngữ lập trình Python, cho biết kết quả xuất ra màn hình của đoạn mã sau:\n```python\ns = 0\nfor i in range(1, 6, 2):\n    s += i\nprint(s)\n```',
      subjectId: csSub?.id || 'sub_cs',
      subjectName: csSub?.name || 'Tin học 10',
      questionType: 'single_choice',
      difficulty: 'easy',
      options: [
        { id: 'A', text: '9', isCorrect: true },
        { id: 'B', text: '15', isCorrect: false },
        { id: 'C', text: '6', isCorrect: false },
        { id: 'D', text: '4', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 0.5,
      explanation: 'range(1, 6, 2) sinh ra dãy các giá trị i: 1, 3, 5. Do đó s = 1 + 3 + 5 = 9.',
      tags: ['Python', 'Vòng lặp for', 'Range'],
      images: [],
      sourceFileName: 'Kiem_tra_1_tiet_Python.pdf',
      sourcePage: 1,
      status: 'approved',
      confidenceScore: 0.99
    },
    {
      questionText: 'Những kiểu dữ liệu nào sau đây trong Python là kiểu dữ liệu có thể thay đổi (Mutable)?',
      subjectId: csSub?.id || 'sub_cs',
      subjectName: csSub?.name || 'Tin học 10',
      questionType: 'multiple_choice',
      difficulty: 'medium',
      options: [
        { id: 'A', text: 'list (Danh sách)', isCorrect: true },
        { id: 'B', text: 'dict (Từ điển)', isCorrect: true },
        { id: 'C', text: 'tuple (Bộ dữ liệu cố định)', isCorrect: false },
        { id: 'D', text: 'str (Chuỗi ký tự)', isCorrect: false }
      ],
      correctAnswer: '["A", "B"]',
      points: 1.0,
      explanation: 'Trong Python, list, dict và set là kiểu mutable (có thể thay đổi), còn int, float, str, tuple là immutable (bất biến).',
      tags: ['Kiểu dữ liệu', 'Mutable', 'Python cơ bản'],
      images: [],
      sourceFileName: 'Kiem_tra_1_tiet_Python.pdf',
      sourcePage: 2,
      status: 'approved',
      confidenceScore: 0.96
    },
    {
      questionText: 'Viết thuật toán (bằng mã giả hoặc chương trình Python) để giải quyết bài toán: Cho một số nguyên dương $N$. Kiểm tra xem $N$ có phải là số nguyên tố hay không. Nêu rõ độ phức tạp thời gian của thuật toán.',
      subjectId: csSub?.id || 'sub_cs',
      subjectName: csSub?.name || 'Tin học 10',
      questionType: 'essay',
      difficulty: 'hard',
      options: [],
      correctAnswer: 'Kiểm tra nếu N < 2: False; Chạy vòng lặp từ 2 đến sqrt(N), nếu N % i == 0 thì không phải số nguyên tố. Độ phức tạp O(sqrt(N)).',
      points: 2.0,
      explanation: 'Học sinh cần xử lý trường hợp biên $N < 2$, chỉ cần kiểm tra đến $\\sqrt{N}$ để tối ưu thời gian.',
      tags: ['Số nguyên tố', 'Thuật toán', 'Tự luận'],
      images: [],
      sourceFileName: 'De_thi_hoc_ky_Tin10.docx',
      sourcePage: 4,
      status: 'approved',
      confidenceScore: 0.92
    }
  ];

  for (const q of sampleQuestions) {
    await createQuestion(teacherId, q);
  }

  return sampleQuestions.length;
}

// --- PHASE 3: EXAMINATION SERVICES ---

// Track which exams have VERIFIED answer-key sync to the backend durable store in this teacher session
const syncedAnswerKeyExamIds = new Set<string>();
const syncingAnswerKeyExamIds = new Set<string>();

async function registerProtectedAnswerKeyOnServer(
  examId: string,
  keyDoc: ProtectedExamAnswerKeyDocument
): Promise<boolean> {
  if (!examId || !keyDoc) return false;
  syncingAnswerKeyExamIds.add(examId);
  try {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    const res = await fetch('/api/exams/register-answer-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        examId,
        keyDoc,
      }),
    });
    if (res.ok) {
      syncedAnswerKeyExamIds.add(examId);
      return true;
    }
    syncedAnswerKeyExamIds.delete(examId);
    console.warn(`[ProtectedAnswerKey Server Registry Notice] HTTP ${res.status} for exam ${examId}`);
    return false;
  } catch (err) {
    syncedAnswerKeyExamIds.delete(examId);
    console.warn('[ProtectedAnswerKey Server Registry Notice]', err);
    return false;
  } finally {
    syncingAnswerKeyExamIds.delete(examId);
  }
}

// Helper: Register protected answer keys in both Firestore (exam_answer_keys) and backend durable storage
async function persistProtectedExamAnswerKey(exam: Examination): Promise<void> {
  const keyDoc = buildProtectedAnswerKeyDocument(exam);
  // Invalidate prior sync flag until the new key version is confirmed saved on backend
  syncedAnswerKeyExamIds.delete(exam.id);
  try {
    await setDoc(
      doc(db, EXAM_ANSWER_KEYS_COLLECTION, exam.id),
      stripUndefinedFields(keyDoc)
    );
  } catch (err) {
    console.warn('[ProtectedAnswerKey Firestore Save Notice]', err);
  }

  await registerProtectedAnswerKeyOnServer(exam.id, keyDoc);
}

export async function fetchExaminations(teacherId: string, isStudent = false): Promise<Examination[]> {
  if (!isClientAuthorized()) return [];
  const colPath = EXAMS_COLLECTION;
  try {
    let q;
    if (isStudent) {
      q = query(collection(db, colPath), where('status', 'in', ['published', 'scheduled', 'active', 'completed']));
    } else {
      q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    }
    const snapshot = await getDocs(q);
    const exams: Examination[] = [];
    snapshot.forEach(docSnap => {
      const raw = docSnap.data();
      const normalizedClassIds = Array.isArray(raw.classIds)
        ? raw.classIds
        : raw.classId
        ? [raw.classId]
        : [];
      exams.push({
        id: docSnap.id,
        type: 'examination',
        ...raw,
        classIds: normalizedClassIds,
        classId: raw.classId || normalizedClassIds[0] || ''
      } as Examination);
    });

    if (isStudent) {
      // Ensure student-facing exam objects have all answer keys stripped before submission
      return exams
        .map(exam => stripAnswerKeysFromExamination(exam))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    // For Teachers/Admins: Merge protected answer keys from exam_answer_keys collection or server registry
    const mergedExams = await Promise.all(
      exams.map(async exam => {
        try {
          const keySnap = await getDoc(doc(db, EXAM_ANSWER_KEYS_COLLECTION, exam.id));
          if (keySnap.exists()) {
            const keyDoc = keySnap.data() as ProtectedExamAnswerKeyDocument;
            // Non-blocking backfill so existing exams created before durable storage get synced automatically;
            // only mark synced after server confirms HTTP 2xx so transient failures automatically retry
            if (!syncedAnswerKeyExamIds.has(exam.id) && !syncingAnswerKeyExamIds.has(exam.id)) {
              void registerProtectedAnswerKeyOnServer(exam.id, keyDoc);
            }
            return mergeAnswerKeysIntoExamination(exam, keyDoc);
          }
          // Fallback: check server registry with verified Firebase token (no role query param)
          const headers = await getApiAuthHeaders(false);
          const res = await fetch(`/api/exams/${encodeURIComponent(exam.id)}/answer-key`, {
            headers,
          });
          if (res.ok) {
            const data = await res.json();
            if (data.keyDoc) {
              syncedAnswerKeyExamIds.add(exam.id);
              return mergeAnswerKeysIntoExamination(exam, data.keyDoc);
            }
          }
          // Legacy backfill: exam still has embedded answer keys on examinations/{id} but no protected key doc yet
          if (
            hasAuthoritativeAnswerKeys(exam) &&
            !syncedAnswerKeyExamIds.has(exam.id) &&
            !syncingAnswerKeyExamIds.has(exam.id)
          ) {
            void persistProtectedExamAnswerKey(exam);
          }
        } catch {
          // Return exam as-is if key fetch fails
        }
        return exam;
      })
    );

    return mergedExams.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createExamination(
  teacherId: string,
  data: Omit<Examination, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>
): Promise<Examination> {
  const colPath = EXAMS_COLLECTION;
  const newId = `exm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;

  // Immutable snapshots of questions & shared stimulus groups: copy deeply and enforce bidirectional links
  const rawFrozenQuestions: Question[] = JSON.parse(JSON.stringify(data.questions || []));
  const rawFrozenStimulusGroups = JSON.parse(JSON.stringify(data.stimulusGroups || []));
  const synced = syncQuestionsAndStimulusGroups(rawFrozenStimulusGroups, rawFrozenQuestions);
  const frozenQuestions = synced.questions;
  const frozenStimulusGroups = synced.stimulusGroups;
  const normalizedClassIds = Array.from(new Set(data.classIds || (data.classId ? [data.classId] : [])));

  const fullExam: Examination = {
    id: newId,
    type: 'examination',
    teacherId: effectiveTeacherId,
    examTemplateType: data.examTemplateType || 'custom',
    resultReleaseMode: data.resultReleaseMode || 'score_only',
    ...data,
    classIds: normalizedClassIds,
    classId: normalizedClassIds[0] || '',
    questions: frozenQuestions,
    ...(frozenStimulusGroups.length > 0 ? { stimulusGroups: frozenStimulusGroups } : { stimulusGroups: [] }),
    totalQuestions: frozenQuestions.length,
    submissionsCount: 0,
    createdAt: now,
    updatedAt: now
  };

  // Validate before publishing
  if (['published', 'scheduled', 'active'].includes(fullExam.status)) {
    const valRes = validateExaminationForPublish(fullExam);
    if (!valRes.valid) {
      throw new Error(valRes.issues[0]?.message || 'Đề thi chưa đủ điều kiện xuất bản.');
    }
  }

  try {
    // 1. Save protected answer keys in exam_answer_keys/{newId} & backend registry
    await persistProtectedExamAnswerKey(fullExam);

    // 2. Store sanitized student-facing snapshot in examinations/{newId} (no answer keys exposed to students)
    const studentSafeExam = stripAnswerKeysFromExamination(fullExam);
    await setDoc(doc(db, colPath, newId), stripUndefinedFields(studentSafeExam));

    // Return full exam (with answer keys) to the teacher UI
    return fullExam;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateExamination(
  id: string,
  updates: Partial<Omit<Examination, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${EXAMS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, EXAMS_COLLECTION, id);
    let sanitizedUpdates: Record<string, any> = {
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    // If questions, stimulusGroups, or status are updated, validate, sync links, and protect answer keys
    if (updates.questions || updates.stimulusGroups || updates.status) {
      const existingSnap = await getDoc(docRef);
      const existingData = existingSnap.exists() ? (existingSnap.data() as Examination) : ({} as Examination);
      const keySnap = await getDoc(doc(db, EXAM_ANSWER_KEYS_COLLECTION, id)).catch(() => null);
      let existingKeyDoc: ProtectedExamAnswerKeyDocument | null =
        keySnap && keySnap.exists()
          ? (keySnap.data() as ProtectedExamAnswerKeyDocument)
          : null;
      if (!existingKeyDoc) {
        try {
          const headers = await getApiAuthHeaders(false);
          const keyRes = await fetch(`/api/exams/${encodeURIComponent(id)}/answer-key`, { headers });
          if (keyRes.ok) {
            const keyBody = await keyRes.json().catch(() => null);
            if (keyBody?.keyDoc) {
              existingKeyDoc = keyBody.keyDoc as ProtectedExamAnswerKeyDocument;
            }
          }
        } catch {
          // Ignore server fallback failure
        }
      }
      const existingWithKeys = existingKeyDoc
        ? mergeAnswerKeysIntoExamination(existingData, existingKeyDoc)
        : existingData;

      const candidateQuestions = Array.isArray(updates.questions)
        ? JSON.parse(JSON.stringify(updates.questions))
        : JSON.parse(JSON.stringify(existingWithKeys.questions || []));
      const candidateGroups = Array.isArray(updates.stimulusGroups)
        ? JSON.parse(JSON.stringify(updates.stimulusGroups))
        : JSON.parse(JSON.stringify(existingWithKeys.stimulusGroups || []));
      const syncedUpdate = syncQuestionsAndStimulusGroups(candidateGroups, candidateQuestions);

      const candidateFullExam: Examination = {
        ...existingWithKeys,
        ...updates,
        questions: syncedUpdate.questions,
        stimulusGroups: syncedUpdate.stimulusGroups,
        id,
      } as Examination;

      const isPublishing = ['published', 'scheduled', 'active'].includes(candidateFullExam.status);
      if (isPublishing) {
        const valRes = validateExaminationForPublish(candidateFullExam);
        if (!valRes.valid) {
          throw new Error(valRes.issues[0]?.message || 'Đề thi chưa đủ điều kiện xuất bản.');
        }
      }

      if (Array.isArray(updates.questions) || Array.isArray(updates.stimulusGroups)) {
        if (Array.isArray(updates.questions) || hasAuthoritativeAnswerKeys(candidateFullExam)) {
          await persistProtectedExamAnswerKey(candidateFullExam);
        }
        const stripped = stripAnswerKeysFromExamination(candidateFullExam);
        sanitizedUpdates.questions = stripped.questions;
        sanitizedUpdates.stimulusGroups = stripped.stimulusGroups || [];
        sanitizedUpdates.totalQuestions = stripped.questions.length;
      } else if (isPublishing && hasAuthoritativeAnswerKeys(candidateFullExam)) {
        // Ensure answer key is synced to backend durable storage before exam becomes active/published
        await persistProtectedExamAnswerKey(candidateFullExam);
      }
    }

    await updateDoc(docRef, stripUndefinedFields(sanitizedUpdates));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

export async function updateExaminationClassification(
  id: string,
  patch: ClassificationPatch,
  clearedFields: ClassificationClearableField[] = []
): Promise<string> {
  const docPath = `${EXAMS_COLLECTION}/${id}`;
  const updatedAt = new Date().toISOString();
  try {
    const docRef = doc(db, EXAMS_COLLECTION, id);
    const firestorePayload: Record<string, any> = {
      practiceCategory: patch.practiceCategory,
      subjectId: patch.subjectId,
      ...(patch.subjectName ? { subjectName: patch.subjectName } : {}),
      updatedAt,
    };

    for (const key of CLASSIFICATION_CLEARABLE_FIELDS) {
      const value = patch[key];
      if (value !== undefined && value !== '') {
        firestorePayload[key] = value;
      } else if (clearedFields.includes(key) || value === undefined) {
        firestorePayload[key] = deleteField();
      }
    }

    await updateDoc(docRef, firestorePayload);
    return updatedAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

export async function deleteExamination(id: string): Promise<void> {
  const docPath = `${EXAMS_COLLECTION}/${id}`;
  try {
    // Clean up associated exam_attempts, monitoring_logs, and exam_answer_keys
    try {
      await deleteDoc(doc(db, EXAM_ANSWER_KEYS_COLLECTION, id)).catch(() => null);
      const attSnap = await getDocs(
        query(collection(db, EXAM_ATTEMPTS_COLLECTION), where('examId', '==', id))
      );
      for (const aDoc of attSnap.docs) {
        await deleteDoc(aDoc.ref).catch(() => null);
      }
      const monSnap = await getDocs(
        query(collection(db, MONITORING_LOGS_COLLECTION), where('examId', '==', id))
      );
      for (const mDoc of monSnap.docs) {
        await deleteDoc(mDoc.ref).catch(() => null);
      }
    } catch (e) {
      console.warn('[DeleteExamination Cascade Warning]', e);
    }

    await deleteDoc(doc(db, EXAMS_COLLECTION, id));
    syncedAnswerKeyExamIds.delete(id);
    syncingAnswerKeyExamIds.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

export async function duplicateExamination(teacherId: string, original: Examination): Promise<Examination> {
  const { id, createdAt, updatedAt, submissionsCount, ...rest } = original;
  return await createExamination(teacherId, {
    ...rest,
    title: `${rest.title} (Bản sao)`,
    status: 'draft'
  });
}

// Generate examination from Question Bank with difficulty distribution & criteria
export async function generateExamFromBank(
  teacherId: string,
  criteria: ExamGeneratorCriteria,
  bankQuestions: Question[],
  selectedSubject?: Subject
): Promise<Examination> {
  const subjectName = selectedSubject?.name || bankQuestions.find(q => q.subjectId === criteria.subjectId)?.subjectName || 'Môn học';
  // 1. Filter bank by subject, and optionally topic / skill
  let eligible = bankQuestions.filter(q => q.subjectId === criteria.subjectId && q.status === 'approved');

  if (criteria.topicId) {
    eligible = eligible.filter(q => q.topicId === criteria.topicId);
  }
  if (criteria.skillId) {
    eligible = eligible.filter(q => q.skillId === criteria.skillId);
  }

  // 2. Pool by difficulty
  const easyPool = eligible.filter(q => q.difficulty === 'easy');
  const mediumPool = eligible.filter(q => q.difficulty === 'medium');
  const hardPool = eligible.filter(q => q.difficulty === 'hard');

  // 3. Compute target counts based on percentage distribution
  const targetTotal = criteria.totalQuestions || 10;
  const targetEasy = Math.round((criteria.easyPercent / 100) * targetTotal);
  const targetMedium = Math.round((criteria.mediumPercent / 100) * targetTotal);
  const targetHard = Math.max(0, targetTotal - targetEasy - targetMedium);

  // Helper shuffle array without replacement
  const sampleWithoutReplacement = (arr: Question[], count: number): Question[] => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  };

  const selectedEasy = sampleWithoutReplacement(easyPool, targetEasy);
  const selectedMed = sampleWithoutReplacement(mediumPool, targetMedium);
  const selectedHard = sampleWithoutReplacement(hardPool, targetHard);

  let combined = [...selectedEasy, ...selectedMed, ...selectedHard];

  // If pool was insufficient in a tier, backfill from remaining eligible questions to reach targetTotal
  if (combined.length < targetTotal) {
    const existingIds = new Set(combined.map(q => q.id));
    const leftovers = eligible.filter(q => !existingIds.has(q.id));
    const extra = sampleWithoutReplacement(leftovers, targetTotal - combined.length);
    combined = [...combined, ...extra];
  }

  // Re-scale points if needed so total matches criteria.totalPoints
  const pointsPerQuestion = Number((criteria.totalPoints / Math.max(1, combined.length)).toFixed(2));
  const finalQuestions = combined.map(q => ({
    ...q,
    points: pointsPerQuestion
  }));

  const practiceCategory = criteria.practiceCategory || (criteria.curriculumChapterId || criteria.topicId ? 'classroom_topic' : 'thptqg');
  const chapterId = practiceCategory === 'classroom_topic' ? (criteria.curriculumChapterId || criteria.topicId || '') : '';
  const lessonId = practiceCategory === 'classroom_topic' && chapterId ? (criteria.curriculumLessonId || criteria.skillId || '') : '';

  // Create immutable snapshot examination
  return await createExamination(teacherId, {
    title: criteria.title,
    description: `Đề thi tự động từ Ngân hàng câu hỏi (${criteria.easyPercent}% Dễ, ${criteria.mediumPercent}% Vừa, ${criteria.hardPercent}% Khó)`,
    practiceCategory,
    gradeLevel: criteria.gradeLevel || undefined,
    curriculumChapterId: chapterId,
    curriculumLessonId: lessonId,
    classIds: criteria.classIds,
    subjectId: criteria.subjectId,
    subjectName,
    durationMinutes: criteria.durationMinutes,
    totalQuestions: finalQuestions.length,
    totalPoints: criteria.totalPoints,
    status: 'draft',
    shuffleQuestions: criteria.shuffleQuestions,
    shuffleOptions: criteria.shuffleOptions,
    allowNavigation: criteria.allowNavigation,
    questions: finalQuestions,
    startTime: criteria.startTime,
    deadline: criteria.deadline
  });
}

// --- EXAM ATTEMPTS & AUTOSAVE ENGINE ---

// Lightweight in-memory notification bus so leaderboards/monitors refresh immediately after server finalization or teacher grading
const examAttemptRefreshListeners = new Map<string, Set<() => void>>();

function notifyExamAttemptListeners(examId?: string): void {
  if (examId && examAttemptRefreshListeners.has(examId)) {
    examAttemptRefreshListeners.get(examId)!.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener errors
      }
    });
  }
  examAttemptRefreshListeners.get('*')?.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

async function fetchServerAuthoritativeAttempts(params?: {
  examId?: string;
  studentId?: string;
}): Promise<ExamAttempt[]> {
  try {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!token) return [];
    const qs = new URLSearchParams();
    if (params?.examId) qs.set('examId', params.examId);
    if (params?.studentId) qs.set('studentId', params.studentId);
    const url =
      params?.examId && !params?.studentId
        ? `/api/exams/${encodeURIComponent(params.examId)}/attempts`
        : `/api/exam-attempts${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return Array.isArray(data?.attempts) ? (data.attempts as ExamAttempt[]) : [];
  } catch {
    return [];
  }
}

async function fetchServerAuthoritativeAttemptById(
  attemptId: string
): Promise<ExamAttempt | null> {
  try {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!token) return null;
    const res = await fetch(`/api/exam-attempts/${encodeURIComponent(attemptId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.attempt ? (data.attempt as ExamAttempt) : null;
  } catch {
    return null;
  }
}

export async function fetchExamAttempts(
  examId?: string,
  studentId?: string,
  teacherId?: string
): Promise<ExamAttempt[]> {
  if (!isClientAuthorized()) return [];
  const colPath = EXAM_ATTEMPTS_COLLECTION;
  const firestorePromise = (async (): Promise<ExamAttempt[]> => {
    try {
      const queries = [];
      if (examId && studentId) {
        queries.push(
          query(collection(db, colPath), where('examId', '==', examId), where('studentId', '==', studentId)),
          query(collection(db, colPath), where('examId', '==', examId), where('studentUid', '==', studentId))
        );
      } else if (examId && teacherId) {
        queries.push(
          query(collection(db, colPath), where('examId', '==', examId), where('teacherId', '==', teacherId))
        );
      } else if (examId) {
        queries.push(query(collection(db, colPath), where('examId', '==', examId)));
      } else if (studentId) {
        queries.push(
          query(collection(db, colPath), where('studentId', '==', studentId)),
          query(collection(db, colPath), where('studentUid', '==', studentId))
        );
      } else if (teacherId) {
        queries.push(query(collection(db, colPath), where('teacherId', '==', teacherId)));
      } else {
        queries.push(collection(db, colPath));
      }

      const snapshots = await Promise.all(
        queries.map(q =>
          getDocs(q).catch(err => {
            console.warn('[fetchExamAttempts Firestore Query Notice]', err?.message || err);
            return null;
          })
        )
      );
      const byId = new Map<string, ExamAttempt>();
      for (const snapshot of snapshots) {
        if (!snapshot) continue;
        snapshot.forEach(docSnap => {
          byId.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as ExamAttempt);
        });
      }
      return Array.from(byId.values());
    } catch (error: any) {
      // Do NOT throw here so authoritative server/Supabase attempts are still returned
      console.warn('[fetchExamAttempts Firestore Notice]', error?.message || error);
      return [];
    }
  })();

  const serverPromise = fetchServerAuthoritativeAttempts({ examId, studentId });
  const [fsAttempts, srvAttempts] = await Promise.all([firestorePromise, serverPromise]);

  let filteredServer = srvAttempts;
  if (examId) {
    filteredServer = filteredServer.filter((a) => a.examId === examId);
  }
  if (studentId) {
    filteredServer = filteredServer.filter(
      (a) => a.studentId === studentId || a.studentUid === studentId || a.userId === studentId
    );
  }
  if (teacherId && !studentId) {
    filteredServer = filteredServer.filter((a) => !a.teacherId || a.teacherId === teacherId);
  }

  const merged = mergeAuthoritativeAttempts(fsAttempts, filteredServer);

  // Normalize attemptNumber strictly per (examId, student) group so multi-student/multi-exam queries
  // never overwrite Student B's or Exam B's attemptNumber #1 with a global sequence number.
  const groupedByExamStudent = new Map<string, ExamAttempt[]>();
  for (const att of merged) {
    const stuKey = (att.studentUid || att.studentId || att.userId || '').trim() || att.id;
    const groupKey = `${att.examId || ''}::${stuKey}`;
    const list = groupedByExamStudent.get(groupKey);
    if (list) {
      list.push(att);
    } else {
      groupedByExamStudent.set(groupKey, [att]);
    }
  }

  const normalized: ExamAttempt[] = [];
  for (const group of groupedByExamStudent.values()) {
    normalized.push(...normalizeAttemptsOrder(group));
  }

  const getActivityMs = (a: ExamAttempt): number => {
    const raw = a.submitTime || a.submittedAt || a.updatedAt || a.createdAt || a.startTime || '';
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : 0;
  };

  const sorted = normalized.sort((a, b) => {
    const diff = getActivityMs(b) - getActivityMs(a);
    if (diff !== 0) return diff;
    return (b.attemptNumber || 0) - (a.attemptNumber || 0);
  });

  if (studentId && !teacherId) {
    return sorted.map((a) => sanitizeAttemptForStudentView(a));
  }
  return sorted;
}

export async function fetchExamAttemptById(attemptId: string): Promise<ExamAttempt | null> {
  if (!attemptId || !isClientAuthorized()) return null;
  const [fsAttempt, srvAttempt] = await Promise.all([
    (async (): Promise<ExamAttempt | null> => {
      try {
        const snap = await getDoc(doc(db, EXAM_ATTEMPTS_COLLECTION, attemptId));
        if (!snap.exists()) return null;
        return { id: snap.id, ...snap.data() } as ExamAttempt;
      } catch (error: any) {
        // Do NOT throw here so authoritative server/Supabase attempt is still returned
        console.warn('[fetchExamAttemptById Firestore Notice]', error?.message || error);
        return null;
      }
    })(),
    fetchServerAuthoritativeAttemptById(attemptId),
  ]);

  const merged = mergeAuthoritativeAttempts(
    fsAttempt ? [fsAttempt] : [],
    srvAttempt ? [srvAttempt] : []
  );
  return merged[0] || null;
}

export interface StartExamAttemptOptions {
  teacherId?: string;
  mode?: 'resume_or_start' | 'retake' | 'view_result';
  targetAttemptId?: string;
  classId?: string;
  className?: string;
}

/**
 * Fetches an existing specific attempt, resumes an active in_progress attempt,
 * or authoritatively creates a brand-new attempt (with a unique ID and sequential attemptNumber)
 * via the backend enforcement endpoint without ever overwriting prior attempts.
 */
export async function startExamAttempt(
  exam: Examination,
  studentId: string,
  studentName: string,
  options: StartExamAttemptOptions = {}
): Promise<ExamAttempt> {
  const {
    teacherId = exam.teacherId,
    mode = 'resume_or_start',
    targetAttemptId,
    classId = exam.classId || exam.classIds?.[0] || '',
    className = exam.classNames?.[0] || '',
  } = options;
  const colPath = EXAM_ATTEMPTS_COLLECTION;
  const currentUid = auth.currentUser?.uid || studentId;

  // Fetch all existing attempts for this student & exam (matching both studentId and Firebase UID if they differ)
  const rawExistingByStudentId = await fetchExamAttempts(exam.id, studentId);
  const rawExistingByUid =
    currentUid && currentUid !== studentId
      ? await fetchExamAttempts(exam.id, currentUid)
      : [];
  const existingAttempts = normalizeAttemptsOrder([
    ...rawExistingByStudentId,
    ...rawExistingByUid,
  ]);

  // Case 1: Explicitly viewing a specific historical attempt result by attemptId
  if (targetAttemptId) {
    const fromList = existingAttempts.find(a => a.id === targetAttemptId);
    if (fromList) return fromList;
    const fetchedById = await fetchExamAttemptById(targetAttemptId);
    if (fetchedById) return fetchedById;
  }

  // Case 2: Explicitly viewing result without a specific ID -> return latest completed attempt
  if (mode === 'view_result') {
    const completed = existingAttempts.filter(a => isCompletedAttemptStatus(a.status));
    if (completed.length > 0) {
      return completed[completed.length - 1];
    }
    if (existingAttempts.length > 0) {
      return existingAttempts[existingAttempts.length - 1];
    }
  }

  // Case 3: Always resume an existing in_progress attempt rather than creating duplicates (e.g. on refresh/double-click)
  const activeInProgress = [...existingAttempts].reverse().find(a => a.status === 'in_progress');
  if (activeInProgress) {
    return activeInProgress;
  }

  // Case 4: In standard 'resume_or_start' mode, if the student already completed at least one attempt
  // and did NOT explicitly request a retake, return the latest completed attempt to view results cleanly
  const completedAttempts = existingAttempts.filter(a => isCompletedAttemptStatus(a.status));
  if (mode === 'resume_or_start' && completedAttempts.length > 0) {
    return completedAttempts[completedAttempts.length - 1];
  }

  // Case 5: Create a brand-new attempt (first attempt OR explicit retake)
  // Authoritative backend validation, concurrency lock, and unique attempt ID generation
  let token: string | null = null;
  try {
    if (auth.currentUser) {
      token = await auth.currentUser.getIdToken();
    }
  } catch (e) {
    console.warn('Could not get auth token for starting exam attempt:', e);
  }

  let createdAttempt: ExamAttempt | null = null;
  let reusedFromBackend = false;

  try {
    const res = await fetch(`/api/exams/${encodeURIComponent(exam.id)}/attempts/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        examId: exam.id,
        studentId: currentUid,
        studentUid: currentUid,
        studentName,
        classId,
        className,
        mode: mode === 'retake' ? 'retake' : 'resume_or_start',
        examSnapshot: exam,
        knownAttempts: existingAttempts.map(a => ({
          id: a.id,
          examId: a.examId,
          studentId: a.studentId,
          studentUid: a.studentUid,
          userId: a.userId,
          status: a.status,
          attemptNumber: a.attemptNumber,
          startTime: a.startTime,
          submitTime: a.submitTime,
          submittedAt: a.submittedAt,
          deadline: a.deadline,
          score: a.score,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        })),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.attempt) {
        createdAttempt = data.attempt as ExamAttempt;
        reusedFromBackend = Boolean(data.reused);
      }
    } else if (res.status >= 400 && res.status < 500) {
      // Authoritative backend refusal (attempt limit reached, deadline passed, closed, unauthorized)
      const errBody = await res.json().catch(() => ({}));
      const err = new Error(
        errBody?.error || 'Không thể bắt đầu lượt làm bài mới theo quy định của kỳ thi.'
      ) as Error & { reasonCode?: string };
      err.reasonCode = errBody?.reasonCode;
      throw err;
    } else {
      console.warn('[Backend Start Attempt Notice] Server returned status', res.status);
    }
  } catch (apiErr: any) {
    // Re-throw authoritative 4xx policy refusals immediately — never bypass them!
    if (apiErr?.reasonCode || apiErr?.message?.includes('hết lượt') || apiErr?.message?.includes('quá hạn') || apiErr?.message?.includes('từ chối')) {
      throw apiErr;
    }
    console.warn('[Backend Start Attempt Fallback]', apiErr?.message || apiErr);
  }

  // Offline / transient server fallback using the exact same eligibility rules
  if (!createdAttempt) {
    const eligibility = evaluateAttemptStartEligibility(exam, existingAttempts, {
      nowMs: Date.now(),
      mode: mode === 'retake' ? 'retake' : 'resume_or_start',
    });

    if (!eligibility.allowed) {
      const err = new Error(
        eligibility.reasonMessage || 'Không thể bắt đầu lượt làm bài mới.'
      ) as Error & { reasonCode?: string };
      err.reasonCode = eligibility.reasonCode;
      throw err;
    }

    if (eligibility.action === 'resume' && eligibility.activeInProgressAttempt) {
      return eligibility.activeInProgressAttempt;
    }

    const orderedQuestions = buildGroupAwareQuestionOrder(
      exam.questions || [],
      exam.stimulusGroups,
      Boolean(exam.shuffleQuestions)
    );
    const randomizedQuestionIds = orderedQuestions.map(q => q.id);

    const randomizedOptionsMap: Record<string, string[]> = {};
    if (exam.shuffleOptions) {
      exam.questions.forEach(q => {
        if (q.options && q.options.length > 0 && getQuestionType(q) !== 'true_false') {
          randomizedOptionsMap[q.id] = [...q.options].map(o => o.id).sort(() => 0.5 - Math.random());
        }
      });
    }

    const now = new Date();
    const deadlineDate = new Date(now.getTime() + (exam.durationMinutes || 45) * 60 * 1000);
    const attemptNumber = eligibility.nextAttemptNumber;
    const attemptId = generateUniqueAttemptId(exam.id, studentId, attemptNumber);

    createdAttempt = {
      id: attemptId,
      examId: exam.id,
      examTitle: exam.title,
      subjectName: exam.subjectName,
      examTemplateType: exam.examTemplateType || 'custom',
      resultReleaseMode: exam.resultReleaseMode || 'score_only',
      studentId: currentUid,
      studentUid: currentUid,
      userId: currentUid,
      studentName,
      classId,
      className,
      teacherId,
      attemptNumber,
      startTime: now.toISOString(),
      deadline: deadlineDate.toISOString(),
      status: 'in_progress',
      answers: {},
      randomizedQuestionIds,
      randomizedOptionsMap,
      focusLossCount: 0,
      lastSavedAt: now.toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
  }

  // Persist the newly created (or backend-reused) attempt document in Firestore without touching any previous attempts
  const firestoreAttempt: ExamAttempt = {
    ...createdAttempt,
    studentId: createdAttempt.studentId || currentUid,
    studentUid: createdAttempt.studentUid || currentUid,
    userId: currentUid || createdAttempt.userId || createdAttempt.studentUid || studentId,
    teacherId: createdAttempt.teacherId || teacherId,
  };

  if (!reusedFromBackend || !existingAttempts.some(a => a.id === firestoreAttempt.id)) {
    try {
      await setDoc(doc(db, colPath, firestoreAttempt.id), stripUndefinedFields(firestoreAttempt));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${colPath}/${firestoreAttempt.id}`);
      throw error;
    }
  }

  return firestoreAttempt;
}

export async function getOrCreateExamAttempt(
  exam: Examination,
  studentId: string,
  studentName: string,
  teacherId: string = exam.teacherId
): Promise<ExamAttempt> {
  return startExamAttempt(exam, studentId, studentName, {
    teacherId,
    mode: 'resume_or_start',
  });
}

// Autosave answers in background
export async function autosaveExamAnswers(
  attemptId: string,
  answers: Record<string, any>
): Promise<void> {
  const docPath = `${EXAM_ATTEMPTS_COLLECTION}/${attemptId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, EXAM_ATTEMPTS_COLLECTION, attemptId), stripUndefinedFields({
      answers,
      lastSavedAt: now,
      updatedAt: now
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

// Submit exam attempt and calculate final score authoritatively via backend
export async function submitExamAttempt(
  attemptId: string,
  arg2: Examination | Record<string, any>,
  arg3: Record<string, any> | Examination,
  arg4: boolean | 'submitted' | 'timeout' = false
): Promise<ExamAttempt> {
  const now = new Date().toISOString();

  const exam = ('questions' in arg2 ? arg2 : arg3) as Examination;
  const answers = ('questions' in arg2 ? arg3 : arg2) as Record<string, any>;
  const reason: 'submitted' | 'timeout' = typeof arg4 === 'boolean' ? (arg4 ? 'timeout' : 'submitted') : arg4;

  // Read existing attempt from Firestore if available to preserve accurate startTime, attemptNumber and prevent duplicate submissions
  let existingAttempt: ExamAttempt | null = null;
  try {
    const existingSnap = await getDoc(doc(db, EXAM_ATTEMPTS_COLLECTION, attemptId));
    if (existingSnap.exists()) {
      existingAttempt = { id: existingSnap.id, ...existingSnap.data() } as ExamAttempt;
      // Idempotency & immutability guard: if already submitted/graded with a valid score, return immediately
      if (
        isCompletedAttemptStatus(existingAttempt.status) &&
        typeof existingAttempt.score === 'number'
      ) {
        return existingAttempt;
      }
    }
  } catch (e) {
    console.warn('Could not read existing attempt before finalize:', e);
  }

  const effectiveStartTime = existingAttempt?.startTime || existingAttempt?.createdAt || now;
  const completionTimeSeconds = calculateCompletionTimeSeconds(
    {
      startTime: effectiveStartTime,
      submitTime: now,
    },
    exam.durationMinutes
  );

  let token: string | null = null;
  try {
    if (auth.currentUser) {
      token = await auth.currentUser.getIdToken();
    }
  } catch (e) {
    console.warn('Could not get auth token for exam submission:', e);
  }

  // Authoritative Backend Finalization Call (FAIL CLOSED — ZERO client-side score grading or Firestore score writes)
  let serverAttempt: ExamAttempt | null = null;
  let serverPersisted = false;

  const res = await fetch('/api/exams/finalize-attempt', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      attemptId,
      examId: exam.id,
      studentId: auth.currentUser?.uid || existingAttempt?.studentId || 'student_user',
      studentUid: auth.currentUser?.uid || existingAttempt?.studentUid || existingAttempt?.studentId,
      studentName: existingAttempt?.studentName || auth.currentUser?.displayName || 'Học sinh',
      classId: existingAttempt?.classId || exam.classId || exam.classIds?.[0] || '',
      className: existingAttempt?.className || exam.classNames?.[0] || '',
      attemptNumber: existingAttempt?.attemptNumber,
      startTime: effectiveStartTime,
      completionTimeSeconds,
      answers,
      examSnapshot: exam,
      reason,
      clientTimestamp: now
    })
  });

  const responseBody = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Idempotent recovery when attempt was already finalized & persisted on server (e.g. network retry after double-click)
    if (res.status === 409 && responseBody?.reasonCode === 'ATTEMPT_ALREADY_FINALIZED') {
      const alreadyFinalized = await fetchServerAuthoritativeAttemptById(attemptId);
      if (
        alreadyFinalized &&
        alreadyFinalized.serverPersisted === true &&
        isCompletedAttemptStatus(alreadyFinalized.status)
      ) {
        notifyExamAttemptListeners(exam.id);
        return alreadyFinalized;
      }
    }
    const err = new Error(
      responseBody?.error ||
        (res.status === 503
          ? 'Máy chủ chấm điểm hiện chưa thể lưu kết quả an toàn. Bài làm của bạn vẫn được giữ nguyên — vui lòng thử nộp lại sau giây lát hoặc liên hệ quản trị viên.'
          : 'Không thể nộp bài thi do vi phạm điều kiện hoặc lỗi xác thực máy chủ.')
    ) as Error & { reasonCode?: string };
    err.reasonCode =
      responseBody?.reasonCode ||
      (res.status === 503 ? 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE' : 'FINALIZE_REJECTED');
    throw err;
  }

  serverAttempt = responseBody?.attempt || null;
  serverPersisted = responseBody?.serverPersisted === true;

  if (!serverAttempt || !serverPersisted) {
    const err = new Error(
      responseBody?.error ||
        'Máy chủ chấm điểm không xác nhận đã lưu kết quả an toàn lên cơ sở dữ liệu. Bài làm của bạn vẫn được giữ nguyên — vui lòng liên hệ quản trị viên.'
    ) as Error & { reasonCode?: string };
    err.reasonCode = responseBody?.reasonCode || 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE';
    throw err;
  }

  // Normalize display metadata on the returned object without writing any score/grading fields from the client
  serverAttempt.attemptNumber =
    serverAttempt.attemptNumber || existingAttempt?.attemptNumber || 1;
  serverAttempt.startTime = serverAttempt.startTime || effectiveStartTime;
  serverAttempt.deadline = serverAttempt.deadline || existingAttempt?.deadline || now;
  serverAttempt.randomizedQuestionIds =
    serverAttempt.randomizedQuestionIds?.length
      ? serverAttempt.randomizedQuestionIds
      : existingAttempt?.randomizedQuestionIds || [];
  serverAttempt.randomizedOptionsMap =
    serverAttempt.randomizedOptionsMap || existingAttempt?.randomizedOptionsMap;
  serverAttempt.completionTimeSeconds =
    serverAttempt.completionTimeSeconds || completionTimeSeconds;
  serverAttempt.studentUid =
    serverAttempt.studentUid || auth.currentUser?.uid || serverAttempt.studentId;
  serverAttempt.classId =
    serverAttempt.classId || existingAttempt?.classId || exam.classId || exam.classIds?.[0] || '';
  serverAttempt.className =
    serverAttempt.className || existingAttempt?.className || exam.classNames?.[0] || '';

  // Notify active leaderboard/monitor subscribers immediately so UI updates with authoritative score
  notifyExamAttemptListeners(exam.id);

  // Trigger deterministic student analytics and weakness update
  if (serverAttempt.studentId) {
    updateStudentTopicStatsAndWeaknesses(serverAttempt.studentId, serverAttempt.studentName).catch(err =>
      console.warn('Background topic stats update failed:', err)
    );
  }

  return serverAttempt;
}

/**
 * Real-time subscription to an exam's attempts for the Exam Leaderboard & Live Monitoring.
 * Combines live Firestore `in_progress` / legacy snapshots with authoritative server-persisted attempts.
 */
export interface ExamAttemptsSubscriptionScope {
  teacherId?: string;
  studentId?: string;
  isAdmin?: boolean;
}

export function subscribeToExamAttempts(
  examId: string,
  onUpdate: (attempts: ExamAttempt[]) => void,
  onError?: (error: Error) => void,
  scope?: ExamAttemptsSubscriptionScope
): () => void {
  if (!examId || !isClientAuthorized()) {
    onUpdate([]);
    return () => {};
  }

  const perQueryFsBuckets = new Map<number, ExamAttempt[]>();
  let latestServer: ExamAttempt[] = [];
  let disposed = false;

  const emitMerged = () => {
    if (disposed) return;
    const fsById = new Map<string, ExamAttempt>();
    for (const bucket of perQueryFsBuckets.values()) {
      for (const att of bucket) {
        fsById.set(att.id, att);
      }
    }
    const merged = mergeAuthoritativeAttempts(Array.from(fsById.values()), latestServer);
    merged.sort(
      (a, b) =>
        (Date.parse(b.submitTime || b.submittedAt || b.updatedAt || b.createdAt || '') || 0) -
        (Date.parse(a.submitTime || a.submittedAt || a.updatedAt || a.createdAt || '') || 0)
    );
    const isStudentScoped = Boolean(scope?.studentId && !scope?.teacherId && !scope?.isAdmin);
    onUpdate(isStudentScoped ? merged.map((a) => sanitizeAttemptForStudentView(a)) : merged);
  };

  const refreshServer = () => {
    fetchServerAuthoritativeAttempts({
      examId,
      studentId: scope?.studentId && !scope?.teacherId && !scope?.isAdmin ? scope.studentId : undefined,
    })
      .then((srvList) => {
        if (disposed) return;
        latestServer = srvList;
        emitMerged();
      })
      .catch(() => null);
  };

  const currentUid = auth.currentUser?.uid?.trim();
  const fsQueries = scope?.isAdmin
    ? [query(collection(db, EXAM_ATTEMPTS_COLLECTION), where('examId', '==', examId), limit(500))]
    : scope?.teacherId
    ? [
        query(
          collection(db, EXAM_ATTEMPTS_COLLECTION),
          where('examId', '==', examId),
          where('teacherId', '==', scope.teacherId),
          limit(500)
        ),
      ]
    : scope?.studentId
    ? [
        query(
          collection(db, EXAM_ATTEMPTS_COLLECTION),
          where('examId', '==', examId),
          where('studentUid', '==', scope.studentId),
          limit(100)
        ),
        query(
          collection(db, EXAM_ATTEMPTS_COLLECTION),
          where('examId', '==', examId),
          where('studentId', '==', scope.studentId),
          limit(100)
        ),
      ]
    : currentUid
    ? [
        query(
          collection(db, EXAM_ATTEMPTS_COLLECTION),
          where('examId', '==', examId),
          where('studentUid', '==', currentUid),
          limit(100)
        ),
      ]
    : [];

  const unsubscribers = fsQueries.map((q, idx) =>
    onSnapshot(
      q,
      snapshot => {
        const list: ExamAttempt[] = [];
        snapshot.forEach(docSnap => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ExamAttempt);
        });
        perQueryFsBuckets.set(idx, list);
        emitMerged();
      },
      err => {
        console.warn('[subscribeToExamAttempts Error]', err);
        if (onError) onError(err as Error);
      }
    )
  );

  // Initial authoritative server load + immediate refresh hook + gentle polling for live teacher monitoring
  refreshServer();
  if (!examAttemptRefreshListeners.has(examId)) {
    examAttemptRefreshListeners.set(examId, new Set());
  }
  examAttemptRefreshListeners.get(examId)!.add(refreshServer);
  const pollTimer = setInterval(refreshServer, 10000);

  return () => {
    disposed = true;
    for (const unsub of unsubscribers) {
      try {
        unsub();
      } catch {
        // ignore
      }
    }
    clearInterval(pollTimer);
    const listeners = examAttemptRefreshListeners.get(examId);
    if (listeners) {
      listeners.delete(refreshServer);
      if (listeners.size === 0) {
        examAttemptRefreshListeners.delete(examId);
      }
    }
  };
}

/**
 * Allows a teacher/admin to publish or unpublish an exam's leaderboard and configure visibility mode
 */
export async function updateExamLeaderboardSettings(
  examId: string,
  settings: {
    leaderboardVisibility?: LeaderboardVisibilityMode;
    resultsPublished?: boolean;
  }
): Promise<void> {
  const docPath = `${EXAMS_COLLECTION}/${examId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(
      doc(db, EXAMS_COLLECTION, examId),
      stripUndefinedFields({
        ...settings,
        resultsPublishedAt: settings.resultsPublished ? now : undefined,
        updatedAt: now,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

// ============================================================================
// PART 1: CLASS CHAT REAL-TIME & PAGINATED SERVICES (FIRESTORE)
// ============================================================================

export const DEFAULT_CHAT_PAGE_SIZE = 25;

/**
 * Subscribes in real time to messages in a specific class.
 * Enforces pagination by returning the latest `limitCount` messages and indicating if older messages exist.
 */
export function subscribeToClassMessages(
  classId: string,
  limitCount: number = DEFAULT_CHAT_PAGE_SIZE,
  onUpdate: (messages: ClassMessage[], hasMoreOlder: boolean, totalCount: number) => void,
  onError?: (error: Error) => void
): () => void {
  if (!classId || !isClientAuthorized()) {
    onUpdate([], false, 0);
    return () => {};
  }

  const q = query(
    collection(db, CLASS_MESSAGES_COLLECTION),
    where('classId', '==', classId)
  );

  const unsubscribe = onSnapshot(
    q,
    snapshot => {
      const allMessages: ClassMessage[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        const createdAtStr = data.createdAt || new Date().toISOString();
        const createdAtMs =
          typeof data.createdAtMs === 'number'
            ? data.createdAtMs
            : new Date(createdAtStr).getTime() || 0;
        allMessages.push({
          id: docSnap.id,
          classId: data.classId,
          className: data.className,
          senderId: data.senderId,
          senderName: data.senderName || 'Thành viên lớp',
          senderRole: data.senderRole || 'student',
          senderAvatar: data.senderAvatar,
          content: data.content || '',
          createdAt: createdAtStr,
          createdAtMs,
          deliveryStatus: 'sent',
        });
      });

      // Sort chronologically ascending (oldest -> newest so newest appears at bottom)
      allMessages.sort((a, b) => {
        if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
        return a.id.localeCompare(b.id);
      });

      const totalCount = allMessages.length;
      const safeLimit = Math.max(10, limitCount);
      const hasMoreOlder = totalCount > safeLimit;
      const sliced = hasMoreOlder
        ? allMessages.slice(totalCount - safeLimit)
        : allMessages;

      onUpdate(sliced, hasMoreOlder, totalCount);
    },
    err => {
      console.warn('[subscribeToClassMessages Error]', err);
      if (onError) onError(err as Error);
    }
  );

  return unsubscribe;
}

/**
 * Sends a text message to a class chat after validating input and class membership.
 */
export async function sendClassMessage(params: {
  classId: string;
  className?: string;
  content: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderAvatar?: string;
  messageId?: string;
}): Promise<ClassMessage> {
  if (!isClientAuthorized()) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để gửi tin nhắn.');
  }

  const trimmedContent = (params.content || '').trim();
  if (!trimmedContent) {
    throw new Error('Nội dung tin nhắn không được để trống.');
  }
  if (trimmedContent.length > 2000) {
    throw new Error('Tin nhắn vượt quá độ dài tối đa cho phép (2000 ký tự).');
  }
  if (!params.classId) {
    throw new Error('Không xác định được lớp học nhận tin nhắn.');
  }

  const effectiveSenderId = auth.currentUser?.uid || params.senderId;
  const now = new Date();
  const createdAt = now.toISOString();
  const createdAtMs = now.getTime();
  const msgId =
    params.messageId && /^msg_[a-zA-Z0-9_\-]+$/.test(params.messageId)
      ? params.messageId
      : `msg_${createdAtMs}_${Math.random().toString(36).substring(2, 8)}`;

  const newMsg: ClassMessage = {
    id: msgId,
    classId: params.classId,
    className: params.className || '',
    senderId: effectiveSenderId,
    senderName: (params.senderName || auth.currentUser?.displayName || 'Thành viên').trim(),
    senderRole: params.senderRole || 'student',
    ...(params.senderAvatar ? { senderAvatar: params.senderAvatar } : {}),
    content: trimmedContent,
    createdAt,
    createdAtMs,
  };

  try {
    await setDoc(
      doc(db, CLASS_MESSAGES_COLLECTION, msgId),
      stripUndefinedFields(newMsg)
    );
    return {
      ...newMsg,
      deliveryStatus: 'sent',
    };
  } catch (error: any) {
    // Do not call handleFirestoreError if we want the caller UI to gracefully offer a Retry button,
    // or throw a clean descriptive error message.
    console.warn('[sendClassMessage Error]', error);
    throw new Error(
      error?.code === 'permission-denied'
        ? 'Bạn không có quyền gửi tin nhắn vào lớp học này.'
        : 'Không thể gửi tin nhắn do lỗi kết nối. Vui lòng nhấn "Thử lại".'
    );
  }
}

/**
 * Deletes a message from a class chat (Authorized only for Teachers managing the class or Admins).
 */
export async function deleteClassMessage(
  messageId: string,
  classId: string
): Promise<void> {
  if (!isClientAuthorized()) {
    throw new Error('Vui lòng đăng nhập để thực hiện thao tác này.');
  }
  if (!messageId || !classId) {
    throw new Error('Thiếu mã tin nhắn hoặc mã lớp học.');
  }
  const docPath = `${CLASS_MESSAGES_COLLECTION}/${messageId}`;
  try {
    await deleteDoc(doc(db, CLASS_MESSAGES_COLLECTION, messageId));
  } catch (error: any) {
    if (error?.code === 'permission-denied') {
      throw new Error('Từ chối truy cập: Chỉ Giáo viên phụ trách lớp hoặc Quản trị viên mới có quyền xóa tin nhắn.');
    }
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

// --- EXAM MONITORING TELEMETRY ---

export async function logExamMonitoringEvent(
  eventData: Omit<ExamMonitoringEvent, 'id' | 'createdAt'>
): Promise<void> {
  const colPath = MONITORING_LOGS_COLLECTION;
  const newId = `mon_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const currentUid = auth.currentUser?.uid;

  const newEvent: ExamMonitoringEvent & { studentUid?: string } = {
    id: newId,
    ...eventData,
    studentUid: currentUid || (eventData as any).studentUid || eventData.studentId,
    createdAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), stripUndefinedFields(newEvent));

    // Increment focus loss count on attempt if blur/hidden
    if (['tab_hidden', 'window_blur'].includes(eventData.eventType)) {
      try {
        const attRef = doc(db, EXAM_ATTEMPTS_COLLECTION, eventData.attemptId);
        const attDoc = await getDoc(attRef);
        if (attDoc.exists()) {
          const currentLosses = attDoc.data().focusLossCount || 0;
          await updateDoc(attRef, { focusLossCount: currentLosses + 1 });
        }
      } catch {
        // ignore
      }
    }
  } catch (error) {
    // Non-blocking telemetry
    console.warn('Could not record monitoring log:', error);
  }
}

export async function fetchMonitoringLogs(
  examId: string,
  teacherId?: string
): Promise<ExamMonitoringEvent[]> {
  if (!examId || !isClientAuthorized()) return [];
  const colPath = MONITORING_LOGS_COLLECTION;
  try {
    const q = teacherId
      ? query(
          collection(db, colPath),
          where('examId', '==', examId),
          where('teacherId', '==', teacherId),
          limit(500)
        )
      : query(collection(db, colPath), where('examId', '==', examId), limit(500));
    const snapshot = await getDocs(q);
    const logs: ExamMonitoringEvent[] = [];
    snapshot.forEach(docSnap => {
      logs.push({ id: docSnap.id, ...docSnap.data() } as ExamMonitoringEvent);
    });
    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error: any) {
    // Non-fatal: monitoring telemetry permission/network hiccups must never block exam attempt results
    console.warn('[fetchMonitoringLogs Firestore Notice]', error?.message || error);
    return [];
  }
}

// --- HOMEWORK ASSIGNMENTS & SUBMISSIONS ---

export async function fetchAssignments(teacherId: string, isStudent = false): Promise<Assignment[]> {
  if (!isClientAuthorized()) return [];
  const colPath = ASSIGNMENTS_COLLECTION;
  try {
    let q;
    if (isStudent) {
      q = query(collection(db, colPath), where('status', 'in', ['published', 'closed']));
    } else {
      q = query(collection(db, colPath), where('teacherId', '==', teacherId));
    }
    const snapshot = await getDocs(q);
    const assignments: Assignment[] = [];
    snapshot.forEach(docSnap => {
      const raw = docSnap.data();
      const normalizedClassIds = Array.isArray(raw.classIds)
        ? raw.classIds
        : raw.classId
        ? [raw.classId]
        : [];
      assignments.push({
        id: docSnap.id,
        type: 'homework',
        ...raw,
        classIds: normalizedClassIds,
        classId: raw.classId || normalizedClassIds[0] || ''
      } as Assignment);
    });
    return assignments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
    return [];
  }
}

export async function createAssignment(
  teacherId: string,
  data: Omit<Assignment, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'submissionsCount'>
): Promise<Assignment> {
  const colPath = ASSIGNMENTS_COLLECTION;
  const newId = `asg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const effectiveTeacherId = auth.currentUser?.uid || teacherId;
  const normalizedClassIds = Array.from(new Set(data.classIds || (data.classId ? [data.classId] : [])));

  const newAssignment: Assignment = {
    id: newId,
    type: 'homework',
    teacherId: effectiveTeacherId,
    ...data,
    classIds: normalizedClassIds,
    classId: normalizedClassIds[0] || '',
    submissionsCount: 0,
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, colPath, newId), stripUndefinedFields(newAssignment));
    return newAssignment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newId}`);
    throw error;
  }
}

export async function updateAssignment(
  id: string,
  updates: Partial<Omit<Assignment, 'id' | 'teacherId' | 'createdAt'>>
): Promise<void> {
  const docPath = `${ASSIGNMENTS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, ASSIGNMENTS_COLLECTION, id);
    const payload: Record<string, any> = stripUndefinedFields({
      ...updates,
      updatedAt: new Date().toISOString()
    });
    for (const key of CLASSIFICATION_CLEARABLE_FIELDS) {
      if (key in updates && (updates as any)[key] === undefined) {
        payload[key] = deleteField();
      }
    }
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

export async function updateAssignmentClassification(
  id: string,
  patch: ClassificationPatch,
  clearedFields: ClassificationClearableField[] = []
): Promise<string> {
  const docPath = `${ASSIGNMENTS_COLLECTION}/${id}`;
  const updatedAt = new Date().toISOString();
  try {
    const docRef = doc(db, ASSIGNMENTS_COLLECTION, id);
    const firestorePayload: Record<string, any> = {
      practiceCategory: patch.practiceCategory,
      subjectId: patch.subjectId,
      ...(patch.subjectName ? { subjectName: patch.subjectName } : {}),
      updatedAt,
    };

    for (const key of CLASSIFICATION_CLEARABLE_FIELDS) {
      const value = patch[key];
      if (value !== undefined && value !== '') {
        firestorePayload[key] = value;
      } else if (clearedFields.includes(key) || value === undefined) {
        firestorePayload[key] = deleteField();
      }
    }

    await updateDoc(docRef, firestorePayload);
    return updatedAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

export async function archiveAssignment(id: string): Promise<void> {
  const docPath = `${ASSIGNMENTS_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, ASSIGNMENTS_COLLECTION, id);
    await updateDoc(docRef, {
      status: 'archived',
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
    throw error;
  }
}

export async function deleteAssignment(
  id: string,
  options: { cascadeSubmissions?: boolean; deleteStorageFiles?: boolean } = { cascadeSubmissions: true, deleteStorageFiles: true }
): Promise<{ deletedSubmissionsCount: number; deletedFilesCount: number }> {
  const docPath = `${ASSIGNMENTS_COLLECTION}/${id}`;
  let deletedFilesCount = 0;
  let deletedSubmissionsCount = 0;

  try {
    // 1. Fetch assignment details to get attached files
    const asgDoc = await getDoc(doc(db, ASSIGNMENTS_COLLECTION, id));
    const asgData = asgDoc.exists() ? (asgDoc.data() as Assignment) : null;

    // 2. Delete assignment attachments from Supabase Storage
    if (options.deleteStorageFiles && asgData?.attachments && asgData.attachments.length > 0) {
      const authHeaders = await getApiAuthHeaders(true);
      for (const att of asgData.attachments) {
        if (att.storagePath) {
          try {
            await fetch('/api/storage/delete-file', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({ objectPath: att.storagePath, fileId: att.fileId })
            });
            deletedFilesCount++;
          } catch (storageErr) {
            console.warn('[Delete Assignment Storage File Error]', att.storagePath, storageErr);
          }
        }
      }
    }

    // 3. Cascade delete student submissions if requested
    if (options.cascadeSubmissions) {
      try {
        const subsQuery = query(collection(db, HOMEWORK_SUBMISSIONS_COLLECTION), where('assignmentId', '==', id));
        const subsSnapshot = await getDocs(subsQuery);

        if (!subsSnapshot.empty) {
          // Delete student submission attachments from storage
          if (options.deleteStorageFiles) {
            const authHeaders = await getApiAuthHeaders(true);
            for (const subDoc of subsSnapshot.docs) {
              const subData = subDoc.data() as HomeworkSubmission;
              if (subData.attachments && subData.attachments.length > 0) {
                for (const att of subData.attachments) {
                  if (att.storagePath) {
                    try {
                      await fetch('/api/storage/delete-file', {
                        method: 'POST',
                        headers: authHeaders,
                        body: JSON.stringify({ objectPath: att.storagePath, fileId: att.fileId })
                      });
                      deletedFilesCount++;
                    } catch (e) {
                      console.warn('[Delete Submission Attachment File Error]', att.storagePath, e);
                    }
                  }
                }
              }
            }
          }

          // Batch delete submission docs in chunks of 100
          const subDocs = subsSnapshot.docs;
          for (let i = 0; i < subDocs.length; i += 100) {
            const batch = writeBatch(db);
            const chunk = subDocs.slice(i, i + 100);
            for (const d of chunk) {
              batch.delete(d.ref);
            }
            await batch.commit();
            deletedSubmissionsCount += chunk.length;
          }
        }
      } catch (subErr) {
        console.warn('[Cascade Delete Submissions Warning]', subErr);
      }
    }

    // 4. Delete the assignment document
    await deleteDoc(doc(db, ASSIGNMENTS_COLLECTION, id));
    return { deletedSubmissionsCount, deletedFilesCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
    throw error;
  }
}

export async function fetchHomeworkSubmissions(
  assignmentId?: string,
  studentId?: string,
  teacherId?: string
): Promise<HomeworkSubmission[]> {
  const colPath = HOMEWORK_SUBMISSIONS_COLLECTION;
  const mergedById = new Map<string, HomeworkSubmission>();

  const matchesFilter = (sub: HomeworkSubmission): boolean => {
    if (!sub || !sub.assignmentId) return false;
    if (assignmentId && sub.assignmentId !== assignmentId) return false;
    if (studentId) {
      const target = studentId.trim();
      const matchesStu =
        sub.studentId === target ||
        sub.userId === target ||
        sub.studentUid === target;
      if (!matchesStu) return false;
    }
    return true;
  };

  const upsertSubmission = (sub: HomeworkSubmission) => {
    if (!matchesFilter(sub)) return;
    const key = sub.id || `subm_${sub.assignmentId}_${sub.studentId}`;
    const existing = mergedById.get(key);
    if (!existing) {
      mergedById.set(key, { ...sub, id: key });
    } else {
      const existingTime =
        new Date(existing.updatedAt || existing.gradedAt || existing.submittedAt || 0).getTime() || 0;
      const incomingTime =
        new Date(sub.updatedAt || sub.gradedAt || sub.submittedAt || 0).getTime() || 0;
      if (incomingTime >= existingTime || (sub.status === 'graded' && existing.status !== 'graded')) {
        mergedById.set(key, { ...existing, ...sub, id: key });
      }
    }
  };

  try {
    const queries = [];
    if (assignmentId && studentId) {
      queries.push(
        query(
          collection(db, colPath),
          where('assignmentId', '==', assignmentId),
          where('studentId', '==', studentId)
        ),
        query(
          collection(db, colPath),
          where('assignmentId', '==', assignmentId),
          where('studentUid', '==', studentId)
        )
      );
    } else if (assignmentId) {
      queries.push(query(collection(db, colPath), where('assignmentId', '==', assignmentId)));
    } else if (studentId) {
      queries.push(
        query(collection(db, colPath), where('studentId', '==', studentId)),
        query(collection(db, colPath), where('studentUid', '==', studentId))
      );
    } else if (teacherId) {
      queries.push(query(collection(db, colPath), where('teacherId', '==', teacherId)));
    } else {
      queries.push(collection(db, colPath));
    }

    const snapshots = await Promise.all(
      queries.map(q =>
        getDocs(q).catch(err => {
          console.warn('[fetchHomeworkSubmissions Firestore Query Notice]', err?.message || err);
          return null;
        })
      )
    );
    for (const snapshot of snapshots) {
      if (!snapshot) continue;
      snapshot.forEach(docSnap => {
        upsertSubmission({ id: docSnap.id, ...docSnap.data() } as HomeworkSubmission);
      });
    }
  } catch (error: any) {
    console.warn('[fetchHomeworkSubmissions Firestore Notice]', error?.message || error);
  }

  // Also merge authoritative server registry records with verified Firebase token
  try {
    const params = new URLSearchParams();
    if (assignmentId) params.set('assignmentId', assignmentId);
    if (studentId) params.set('studentId', studentId);
    if (teacherId) params.set('teacherId', teacherId);
    const qs = params.toString();
    const headers = await getApiAuthHeaders(false);
    const res = await fetch(`/api/homework/submissions${qs ? `?${qs}` : ''}`, { headers });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.submissions)) {
        for (const s of data.submissions) {
          upsertSubmission(s as HomeworkSubmission);
        }
      }
    }
  } catch (_serverErr) {
    // Non-fatal if offline or in pure unit test environment
  }

  return Array.from(mergedById.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

export interface HomeworkSubmissionsSubscriptionScope {
  role: 'admin' | 'teacher' | 'student';
  uid: string;
  teacherId?: string;
}

export function subscribeToHomeworkSubmissions(
  onUpdate: (submissions: HomeworkSubmission[]) => void,
  scope?: HomeworkSubmissionsSubscriptionScope
): () => void {
  const colPath = HOMEWORK_SUBMISSIONS_COLLECTION;
  const uid = scope?.uid?.trim();
  if (!scope || !uid) {
    return () => {};
  }

  try {
    const queries =
      scope.role === 'admin'
        ? [query(collection(db, colPath), limit(500))]
        : scope.role === 'teacher'
        ? [
            query(
              collection(db, colPath),
              where('teacherId', '==', scope.teacherId || uid),
              limit(500)
            )
          ]
        : [
            query(collection(db, colPath), where('studentUid', '==', uid), limit(200)),
            query(collection(db, colPath), where('studentId', '==', uid), limit(200))
          ];

    const perQueryBuckets = new Map<number, HomeworkSubmission[]>();
    const emitMerged = () => {
      const mergedById = new Map<string, HomeworkSubmission>();
      for (const bucket of perQueryBuckets.values()) {
        for (const sub of bucket) {
          const existing = mergedById.get(sub.id);
          if (!existing) {
            mergedById.set(sub.id, sub);
          } else {
            const existingTime =
              new Date(existing.updatedAt || existing.gradedAt || existing.submittedAt || 0).getTime() || 0;
            const incomingTime =
              new Date(sub.updatedAt || sub.gradedAt || sub.submittedAt || 0).getTime() || 0;
            if (incomingTime >= existingTime || (sub.status === 'graded' && existing.status !== 'graded')) {
              mergedById.set(sub.id, { ...existing, ...sub });
            }
          }
        }
      }
      const list = Array.from(mergedById.values()).sort(
        (a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
      );
      onUpdate(list);
    };

    const unsubscribers = queries.map((q, idx) =>
      onSnapshot(
        q,
        snapshot => {
          const list: HomeworkSubmission[] = [];
          snapshot.forEach(docSnap => {
            list.push({ id: docSnap.id, ...docSnap.data() } as HomeworkSubmission);
          });
          perQueryBuckets.set(idx, list);
          emitMerged();
        },
        err => {
          console.warn('[HomeworkSubmissions Live Sync Warning]', err?.message || err);
        }
      )
    );

    return () => {
      for (const unsub of unsubscribers) {
        try {
          unsub();
        } catch (_e) {
          // Ignore cleanup errors
        }
      }
    };
  } catch (e) {
    console.warn('[HomeworkSubmissions Subscribe Warning]', e);
    return () => {};
  }
}

export async function submitHomework(
  data: Omit<HomeworkSubmission, 'id' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<HomeworkSubmission> {
  if (!data.assignmentId || !data.studentId) {
    throw new Error('Thiếu mã bài tập hoặc mã học sinh khi nộp bài.');
  }
  const hasContent = Boolean(data.content && data.content.trim().length > 0);
  const hasAttachments = Array.isArray(data.attachments) && data.attachments.length > 0;
  if (!hasContent && !hasAttachments) {
    throw new Error('Vui lòng nhập nội dung bài làm hoặc đính kèm ít nhất 1 tệp bài làm.');
  }

  const colPath = HOMEWORK_SUBMISSIONS_COLLECTION;
  const newId = `subm_${data.assignmentId}_${data.studentId}`;
  const now = new Date().toISOString();
  const submittedAt = data.submittedAt || now;

  // Check assignment metadata for deadline (late detection) and teacherId
  let resolvedTeacherId = data.teacherId || '';
  let resolvedClassId = data.classId || '';
  let isLate = Boolean(data.isLate);

  try {
    const asgSnap = await getDoc(doc(db, ASSIGNMENTS_COLLECTION, data.assignmentId));
    if (asgSnap.exists()) {
      const asgData = asgSnap.data() as Assignment;
      if (!resolvedTeacherId && asgData.teacherId) {
        resolvedTeacherId = asgData.teacherId;
      }
      if (!resolvedClassId) {
        resolvedClassId = asgData.classId || asgData.classIds?.[0] || '';
      }
      const deadlineStr = asgData.deadline || asgData.dueDate;
      if (deadlineStr) {
        const dueMs = new Date(deadlineStr).getTime();
        const subMs = new Date(submittedAt).getTime();
        if (!Number.isNaN(dueMs) && !Number.isNaN(subMs) && subMs > dueMs) {
          isLate = true;
        }
      }
    }
  } catch (_e) {
    // Non-fatal
  }

  const enrichedPayload = {
    ...data,
    teacherId: resolvedTeacherId || data.teacherId || 'teacher_assigned',
    classId: resolvedClassId,
    studentUid: auth.currentUser?.uid || data.studentUid || data.studentId,
    userId: auth.currentUser?.uid || data.userId || data.studentId,
    studentEmail: auth.currentUser?.email || data.studentEmail || '',
    isLate,
    submittedAt
  };

  let token: string | null = null;
  try {
    if (auth.currentUser) {
      token = await auth.currentUser.getIdToken();
    }
  } catch (e) {
    console.warn('Could not get auth token for homework submission:', e);
  }

  // Authoritative submission via backend endpoint
  let serverSubmission: HomeworkSubmission | null = null;
  let serverSaved = false;
  try {
    const res = await fetch('/api/homework/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(enrichedPayload)
    });

    if (res.ok) {
      const result = await res.json();
      serverSubmission = result.submission;
      serverSaved = true;
    } else {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Lỗi máy chủ khi nộp bài (${res.status})`);
    }
  } catch (apiErr: any) {
    console.warn('[Backend Homework Submit Exception]', apiErr.message);
    if (!apiErr.message?.includes('Failed to fetch')) {
      throw apiErr;
    }
  }

  const finalSub: HomeworkSubmission = serverSubmission
    ? {
        ...serverSubmission,
        isLate: serverSubmission.isLate ?? isLate,
        studentUid: enrichedPayload.studentUid,
        userId: enrichedPayload.userId,
        studentEmail: enrichedPayload.studentEmail,
        classId: enrichedPayload.classId
      }
    : {
        id: newId,
        ...enrichedPayload,
        status: 'submitted',
        isLate,
        submittedAt,
        createdAt: now,
        updatedAt: now
      };

  // Sync to Firestore for real-time listener updates (using canonical submission ID matching server)
  const effectiveDocId = finalSub.id || newId;
  let firestoreSaved = false;
  try {
    await setDoc(doc(db, colPath, effectiveDocId), stripUndefinedFields(finalSub), { merge: true });
    firestoreSaved = true;
  } catch (fErr) {
    console.warn('Could not mirror homework submission into Firestore:', fErr);
  }

  if (!serverSaved && !firestoreSaved) {
    throw new Error('Không thể lưu bài nộp vào cơ sở dữ liệu. Vui lòng thử lại.');
  }

  return finalSub;
}

export async function gradeHomework(
  submissionId: string,
  grade: number,
  feedback: string
): Promise<void> {
  const numericGrade = Number(grade);
  if (!Number.isFinite(numericGrade) || numericGrade < 0 || numericGrade > 1000) {
    throw new Error('Điểm bài tập không hợp lệ.');
  }
  const docPath = `${HOMEWORK_SUBMISSIONS_COLLECTION}/${submissionId}`;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, HOMEWORK_SUBMISSIONS_COLLECTION, submissionId), {
      grade: numericGrade,
      feedback,
      status: 'graded',
      gradedAt: now,
      updatedAt: now
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }

  try {
    const headers = await getApiAuthHeaders(true);
    await fetch('/api/homework/grade', {
      method: 'POST',
      headers,
      body: JSON.stringify({ submissionId, grade: numericGrade, feedback, gradedAt: now })
    });
  } catch (_e) {
    // Non-fatal server registry mirror
  }
}

export async function gradeExamAttempt(
  attemptId: string,
  score: number,
  feedback: string
): Promise<void> {
  const numericScore = Number(score);
  if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 1000) {
    throw new Error('Điểm số bài thi không hợp lệ.');
  }
  const docPath = `${EXAM_ATTEMPTS_COLLECTION}/${attemptId}`;
  const now = new Date().toISOString();
  let examIdForNotify: string | undefined;

  // 1. Authoritative backend manual grading (persists to Supabase Private Storage + optional Firestore Admin)
  let serverGraded = false;
  try {
    const headers = await getApiAuthHeaders(true);
    const res = await fetch(`/api/exam-attempts/${encodeURIComponent(attemptId)}/grade`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ score: numericScore, feedback }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      serverGraded = Boolean(data?.serverPersisted);
      examIdForNotify = data?.attempt?.examId;
    } else if (res.status === 401 || res.status === 403) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error || 'Bạn không có quyền chấm điểm bài thi này.');
    }
  } catch (apiErr: any) {
    if (apiErr?.message?.includes('không có quyền') || apiErr?.message?.includes('từ chối')) {
      throw apiErr;
    }
    console.warn('[Teacher Grade Exam Attempt API Notice]', apiErr?.message || apiErr);
  }

  // 2. Sync Firestore attempt doc when teacher/admin has direct Firestore write permission (keeps legacy/in_progress docs aligned)
  try {
    const attRef = doc(db, EXAM_ATTEMPTS_COLLECTION, attemptId);
    const snap = await getDoc(attRef);
    if (snap.exists()) {
      const data = snap.data();
      examIdForNotify = examIdForNotify || data.examId;
      const maxScore = data.maxScore || 10;
      const percentage = maxScore > 0 ? Math.round((numericScore / maxScore) * 100) : 0;
      await updateDoc(attRef, {
        score: numericScore,
        totalScore: numericScore,
        percentage,
        passed: percentage >= 50,
        status: 'graded',
        gradingPending: false,
        hasPendingEssayGrading: false,
        feedback,
        gradedAt: now,
        updatedAt: now
      });
    } else if (!serverGraded) {
      throw new Error('Không tìm thấy bài làm để cập nhật điểm.');
    }
  } catch (error) {
    if (!serverGraded) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
      throw error;
    }
  }

  notifyExamAttemptListeners(examIdForNotify);
}

// Seed sample examinations and homework assignments for Phase 3 testing
export async function seedSampleExamsAndAssignments(
  teacherId: string,
  subjects: Subject[],
  classes: ClassRoom[],
  bankQuestions: Question[]
): Promise<{ examsCount: number; assignmentsCount: number }> {
  const mathSub = subjects.find(s => s.code.includes('TOAN')) || subjects[0];
  const csSub = subjects.find(s => s.code.includes('TIN')) || subjects[1] || subjects[0];
  const classA1 = classes[0];
  const classA2 = classes[1] || classes[0];

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // Create Sample Examination with immutable question snapshots
  const mathQuestions = bankQuestions.filter(q => q.subjectId === mathSub?.id);
  const examQuestions = mathQuestions.length >= 3 ? mathQuestions.slice(0, 4) : bankQuestions.slice(0, 4);

  const sampleExam = await createExamination(teacherId, {
    title: 'Kiểm Tra 15 Phút: Khảo Sát & Đồ Thị Hàm Số Bậc Hai',
    description: 'Bài kiểm tra trực tuyến 15 phút đánh giá năng lực nhận biết và thông hiểu chuyên đề parabol và tam thức bậc hai.',
    classIds: [classA1?.id || 'cls_10A1', classA2?.id || 'cls_10A2'],
    classNames: [classA1?.name || 'Lớp 10A1', classA2?.name || 'Lớp 10A2'],
    subjectId: mathSub?.id || 'sub_math',
    subjectName: mathSub?.name || 'Toán học 10',
    durationMinutes: 15,
    totalQuestions: examQuestions.length,
    totalPoints: 10,
    startTime: now.toISOString(),
    deadline: nextWeek,
    status: 'active',
    shuffleQuestions: true,
    shuffleOptions: true,
    allowNavigation: true,
    questions: examQuestions
  });

  // Create Sample Homework Assignment
  const sampleAssignment = await createAssignment(teacherId, {
    title: 'Bài Tập Về Nhà: Cấu Trúc Lặp & Mảng Trong Python',
    description: 'Học sinh hoàn thành các bài tập lập trình cơ bản về vòng lặp for/while và cấu trúc danh sách trong file đính kèm. Nộp code hoặc ảnh chụp kết quả chạy chương trình.',
    classIds: [classA1?.id || 'cls_10A1'],
    classNames: [classA1?.name || 'Lớp 10A1'],
    subjectId: csSub?.id || 'sub_cs',
    subjectName: csSub?.name || 'Tin học 10',
    deadline: tomorrow,
    totalPoints: 10,
    attachments: [
      {
        name: 'Phieu_bai_tap_vong_lap_Python.pdf',
        url: 'https://example.com/bai_tap_python.pdf',
        size: 245000
      }
    ],
    submissionRequirements: 'Nộp tệp mã nguồn .py hoặc tài liệu PDF/ảnh chụp màn hình bài làm.',
    status: 'published'
  });

  return { examsCount: 1, assignmentsCount: 1 };
}

// =========================================================================
// PHASE 4: AUTOMATIC GRADING, TOPIC ANALYTICS, WEAKNESS & PRACTICE SERVICES
// =========================================================================

// Deterministic Grading Evaluator (delegates to canonical examStandard grading engine
// so practice sets, analytics, and exams share identical scoring semantics)
export function evaluateQuestionAnswer(
  q: Question,
  studentAnswer: any
): QuestionGradingResult {
  const qType = getQuestionType(q);
  const qPoints = Number(q.points) > 0 ? Number(q.points) : 1;
  const syntheticExam: Examination = {
    id: '__practice_eval__',
    teacherId: q.teacherId || 'system',
    title: 'Practice Evaluation',
    subjectId: q.subjectId || '',
    subjectName: q.subjectName || '',
    examTemplateType: 'custom',
    resultReleaseMode: 'immediate_with_answers',
    classIds: [],
    durationMinutes: 60,
    totalQuestions: 1,
    totalPoints: qPoints,
    status: 'active',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions: [{ ...q, points: qPoints }],
    createdAt: q.createdAt || new Date().toISOString(),
    updatedAt: q.updatedAt || new Date().toISOString(),
  };

  const graded = gradeExaminationSubmission(
    syntheticExam,
    { [q.id]: studentAnswer },
    { revealCorrectAnswers: true }
  );
  const res = graded.gradingResults[q.id];

  return {
    ...(res || {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAnswer ?? '',
      score: 0,
      maxScore: qPoints,
      isCorrect: false,
      isPartial: false,
    }),
    questionId: q.id,
    questionType: qType,
    needsTeacherReview: qType === 'essay' || res?.gradingStatus === 'pending_review',
    ...(qType === 'essay'
      ? { rubricNotes: 'Chấm điểm tự luận theo rubric và xác nhận điểm cuối cùng.' }
      : {}),
    topicId: q.topicId,
    topicName: q.topicName,
    skillId: q.skillId,
    skillName: q.skillName,
    difficulty: q.difficulty,
    subjectId: q.subjectId,
  };
}

// Recompute student topic stats from all completed exam attempts and practice sessions
// Deterministic backend calculation with double-counting prevention (idempotent tracking)
export async function updateStudentTopicStatsAndWeaknesses(
  studentId: string,
  studentName?: string
): Promise<{ stats: StudentTopicStat[]; weaknesses: StudentWeakness[] }> {
  const colPath = EXAM_ATTEMPTS_COLLECTION;
  const now = new Date().toISOString();

  // 1. Fetch all completed exam attempts for this student (authoritative Supabase + legacy Firestore merged)
  const allStudentAttempts = await fetchExamAttempts(undefined, studentId);
  const completedAttempts: ExamAttempt[] = allStudentAttempts.filter(
    (data) => data.status === 'submitted' || data.status === 'graded' || data.status === 'timeout'
  );

  // Also fetch all completed practice sets for this student
  let completedPractices: PersonalizedPracticeSet[] = [];
  try {
    const qPractices = query(
      collection(db, PRACTICE_SETS_COLLECTION),
      where('studentId', '==', studentId),
      where('status', '==', 'completed')
    );
    const pSnap = await getDocs(qPractices);
    pSnap.forEach(d => {
      completedPractices.push(d.data() as PersonalizedPracticeSet);
    });
  } catch {
    // collection may be empty initially
  }

  // 2. Fetch examinations to get frozen question definitions
  const examsCache: Record<string, Examination> = {};
  for (const att of completedAttempts) {
    if (!examsCache[att.examId]) {
      try {
        const exDoc = await getDoc(doc(db, EXAMS_COLLECTION, att.examId));
        if (exDoc.exists()) {
          examsCache[att.examId] = exDoc.data() as Examination;
        }
      } catch {
        // ignore
      }
    }
  }

  // 3. Group by topic and skill with double-counting prevention
  // Each unique (attemptId, questionId) pair is counted exactly once
  const processedQuestions = new Set<string>();

  interface Accumulator {
    topicId: string;
    topicName: string;
    subjectId: string;
    subjectName: string;
    totalQuestions: number;
    correctAnswers: number;
    incorrectAnswers: number;
    totalScoreEarned: number;
    totalPossibleScore: number;
    easy: { total: number; correct: number };
    medium: { total: number; correct: number };
    hard: { total: number; correct: number };
    byType: Record<string, { total: number; correct: number }>;
    skills: Record<string, {
      skillId: string;
      skillName: string;
      total: number;
      correct: number;
      repeatedMistakes: number;
    }>;
    sessionScores: number[]; // Scores per session to detect improvement/decline
  }

  const topicMap: Record<string, Accumulator> = {};

  const processQuestionResult = (
    attemptUniqueId: string,
    q: Question,
    studentAnswer: any,
    authoritativeResult?: QuestionGradingResult,
    fallbackContext?: { topicId?: string; topicName?: string; subjectId?: string; subjectName?: string }
  ) => {
    const dedupeKey = `${attemptUniqueId}_${q.id}`;
    if (processedQuestions.has(dedupeKey)) return;

    // Prefer server-authoritative grading result (works even when exam questions have stripped answer keys).
    // For legacy attempts without stored gradingResults, only re-evaluate if question actually carries keys.
    let res: QuestionGradingResult;
    if (authoritativeResult) {
      if (authoritativeResult.gradingStatus === 'pending_review' || authoritativeResult.needsTeacherReview) {
        return;
      }
      res = authoritativeResult;
    } else {
      if (getQuestionType(q) === 'essay') return;
      if (!hasAuthoritativeAnswerKeys({ questions: [q] })) return;
      res = evaluateQuestionAnswer(q, studentAnswer);
    }

    processedQuestions.add(dedupeKey);

    const topicId = q.topicId || res.topicId || fallbackContext?.topicId || 'topic_general';
    const topicName = q.topicName || res.topicName || fallbackContext?.topicName || 'Kiến thức trọng tâm';
    const subjectId = q.subjectId || res.subjectId || fallbackContext?.subjectId || 'sub_general';
    const subjectName = q.subjectName || fallbackContext?.subjectName || 'Môn học chung';

    if (!topicMap[topicId]) {
      topicMap[topicId] = {
        topicId,
        topicName,
        subjectId,
        subjectName,
        totalQuestions: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        totalScoreEarned: 0,
        totalPossibleScore: 0,
        easy: { total: 0, correct: 0 },
        medium: { total: 0, correct: 0 },
        hard: { total: 0, correct: 0 },
        byType: {},
        skills: {},
        sessionScores: []
      };
    }

    const t = topicMap[topicId];

    t.totalQuestions++;
    t.totalScoreEarned += Number(res.score) || 0;
    t.totalPossibleScore += Number(res.maxScore) > 0 ? Number(res.maxScore) : (Number(q.points) || 1);

    if (res.isCorrect) {
      t.correctAnswers++;
    } else {
      t.incorrectAnswers++;
    }

    // Difficulty breakdown
    const diff = q.difficulty || 'medium';
    if (diff === 'easy') {
      t.easy.total++;
      if (res.isCorrect) t.easy.correct++;
    } else if (diff === 'hard') {
      t.hard.total++;
      if (res.isCorrect) t.hard.correct++;
    } else {
      t.medium.total++;
      if (res.isCorrect) t.medium.correct++;
    }

    // Question type breakdown
    const qType = getQuestionType(q);
    if (!t.byType[qType]) t.byType[qType] = { total: 0, correct: 0 };
    t.byType[qType].total++;
    if (res.isCorrect) t.byType[qType].correct++;

    // Skill breakdown & repeated mistakes
    if (q.skillId) {
      if (!t.skills[q.skillId]) {
        t.skills[q.skillId] = {
          skillId: q.skillId,
          skillName: q.skillName || 'Kỹ năng thành phần',
          total: 0,
          correct: 0,
          repeatedMistakes: 0
        };
      }
      t.skills[q.skillId].total++;
      if (res.isCorrect) {
        t.skills[q.skillId].correct++;
      } else {
        t.skills[q.skillId].repeatedMistakes++;
      }
    }
  };

  // Process standard exam attempts using server-authoritative gradingResults first
  completedAttempts.forEach(att => {
    const exam = examsCache[att.examId];
    if (!exam || !exam.questions) return;

    const fallbackContext = {
      topicId: exam.curriculumChapterId || undefined,
      topicName: exam.curriculumChapterName || undefined,
      subjectId: exam.subjectId || undefined,
      subjectName: exam.subjectName || undefined,
    };

    const listResultsById = new Map<string, QuestionGradingResult>();
    if (Array.isArray(att.questionGradingResults)) {
      for (const r of att.questionGradingResults) {
        if (r?.questionId) listResultsById.set(r.questionId, r);
      }
    }

    exam.questions.forEach(q => {
      const authRes =
        att.gradingResults?.[q.id] ||
        (q.questionId ? att.gradingResults?.[q.questionId] : undefined) ||
        listResultsById.get(q.id) ||
        (q.questionId ? listResultsById.get(q.questionId) : undefined);

      const rawEntry =
        att.answers?.[q.id] !== undefined
          ? att.answers[q.id]
          : q.questionId && att.answers?.[q.questionId] !== undefined
          ? att.answers[q.questionId]
          : undefined;
      const unwrappedAnswer =
        rawEntry && typeof rawEntry === 'object' && 'answer' in rawEntry
          ? rawEntry.answer
          : rawEntry;

      processQuestionResult(att.id, q, unwrappedAnswer, authRes, fallbackContext);
    });
  });

  // Process personalized practice sets only when stored gradingResults or answers exist
  // (never feed undefined answers into legacy practice sets and corrupt student accuracy)
  completedPractices.forEach(prac => {
    if (!prac.questions) return;
    const storedGradingResults = (prac as any).gradingResults as Record<string, QuestionGradingResult> | undefined;
    const storedAnswers = (prac as any).answers as Record<string, any> | undefined;
    if (!storedGradingResults && !storedAnswers) return;

    const fallbackContext = {
      topicId: prac.targetTopicId || undefined,
      topicName: prac.targetTopicName || undefined,
      subjectId: prac.subjectId || undefined,
      subjectName: prac.subjectName || undefined,
    };

    prac.questions.forEach(q => {
      const storedRes = storedGradingResults?.[q.id];
      const storedAns = storedAnswers?.[q.id];
      if (!storedRes && storedAns === undefined) return;
      processQuestionResult(prac.id, q, storedAns, storedRes, fallbackContext);
    });
  });

  // 4. Compute deterministic statuses and trends
  // Configurable thresholds:
  // - Evidence threshold: >= 4 questions to evaluate (avoid 1-error false positive)
  // - Accuracy >= 75%: Strong
  // - Accuracy 50% - 74%: Developing
  // - Accuracy < 50%: Needs improvement
  // - Total questions < 4: Insufficient data
  const calculatedStats: StudentTopicStat[] = [];
  const detectedWeaknesses: StudentWeakness[] = [];

  Object.values(topicMap).forEach(item => {
    const accRate = item.totalQuestions > 0
      ? Math.round((item.correctAnswers / item.totalQuestions) * 100)
      : 0;

    const avgScore = item.totalPossibleScore > 0
      ? Number(((item.totalScoreEarned / item.totalPossibleScore) * 10).toFixed(1))
      : 0;

    let status: MasteryStatus = 'Insufficient data';
    if (item.totalQuestions < 4) {
      status = 'Insufficient data';
    } else if (accRate >= 75) {
      status = 'Strong';
    } else if (accRate >= 50) {
      status = 'Developing';
    } else {
      status = 'Needs improvement';
    }

    // Trend analysis: compare hard vs easy or recent sessions
    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (item.totalQuestions >= 6) {
      if (accRate < 45) {
        trend = 'declining';
      } else if (accRate > 70) {
        trend = 'improving';
      }
    }

    const easyAccuracy = item.easy.total > 0 ? Math.round((item.easy.correct / item.easy.total) * 100) : 0;
    const medAccuracy = item.medium.total > 0 ? Math.round((item.medium.correct / item.medium.total) * 100) : 0;
    const hardAccuracy = item.hard.total > 0 ? Math.round((item.hard.correct / item.hard.total) * 100) : 0;

    const skillStats: Record<string, any> = {};
    Object.values(item.skills).forEach(sk => {
      skillStats[sk.skillId] = {
        skillId: sk.skillId,
        skillName: sk.skillName,
        totalQuestions: sk.total,
        correctAnswers: sk.correct,
        accuracyRate: sk.total > 0 ? Math.round((sk.correct / sk.total) * 100) : 0,
        repeatedMistakesCount: sk.repeatedMistakes
      };
    });

    const statDoc: StudentTopicStat = {
      id: `${studentId}_${item.topicId}`,
      studentId,
      studentName: studentName || 'Học sinh',
      subjectId: item.subjectId,
      subjectName: item.subjectName,
      topicId: item.topicId,
      topicName: item.topicName,
      totalQuestions: item.totalQuestions,
      correctAnswers: item.correctAnswers,
      incorrectAnswers: item.incorrectAnswers,
      accuracyRate: accRate,
      averageScore: avgScore,
      easyQuestions: { total: item.easy.total, correct: item.easy.correct, accuracy: easyAccuracy },
      mediumQuestions: { total: item.medium.total, correct: item.medium.correct, accuracy: medAccuracy },
      hardQuestions: { total: item.hard.total, correct: item.hard.correct, accuracy: hardAccuracy },
      skillStats,
      recentScores: [avgScore],
      trend,
      status,
      evidenceCount: item.totalQuestions,
      lastEvaluatedAt: now,
      updatedAt: now
    };

    calculatedStats.push(statDoc);

    // Identify Weakness:
    // MUST have sufficient evidence (item.totalQuestions >= 4) AND status is 'Needs improvement'
    if (item.totalQuestions >= 4 && status === 'Needs improvement') {
      let struggledDiff: 'easy' | 'medium' | 'hard' = 'medium';
      if (easyAccuracy < 50) struggledDiff = 'easy';
      else if (medAccuracy < 50) struggledDiff = 'medium';
      else if (hardAccuracy < 40) struggledDiff = 'hard';

      // Find skill with highest repeated mistakes
      const weakSkill = Object.values(item.skills).sort((a, b) => b.repeatedMistakes - a.repeatedMistakes)[0];

      detectedWeaknesses.push({
        id: `wk_${studentId}_${item.topicId}`,
        studentId,
        studentName: studentName || 'Học sinh',
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        topicId: item.topicId,
        topicName: item.topicName,
        skillId: weakSkill?.skillId,
        skillName: weakSkill?.skillName,
        struggledDifficulty: struggledDiff,
        status,
        trend,
        evidenceCount: item.totalQuestions,
        errorPatternDescription: `Tỉ lệ chính xác đạt ${accRate}% qua ${item.totalQuestions} câu hỏi. Gặp khó khăn nhất ở độ khó ${struggledDiff === 'easy' ? 'Nhận biết' : struggledDiff === 'medium' ? 'Thông hiểu' : 'Vận dụng'}.`,
        detectedAt: now,
        updatedAt: now
      });
    }
  });

  // 5. Persist to Firestore
  for (const st of calculatedStats) {
    try {
      await setDoc(doc(db, STUDENT_TOPIC_STATS_COLLECTION, st.id), st);
    } catch (e) {
      console.warn('Could not save topic stat doc:', e);
    }
  }

  for (const wk of detectedWeaknesses) {
    try {
      await setDoc(doc(db, STUDENT_WEAKNESSES_COLLECTION, wk.id), wk);
    } catch (e) {
      console.warn('Could not save weakness doc:', e);
    }
  }

  return { stats: calculatedStats, weaknesses: detectedWeaknesses };
}

// Fetch student topic stats
export async function fetchStudentTopicStats(studentId?: string): Promise<StudentTopicStat[]> {
  if (!isClientAuthorized()) return [];
  const colPath = STUDENT_TOPIC_STATS_COLLECTION;
  try {
    let q;
    if (studentId) {
      q = query(collection(db, colPath), where('studentId', '==', studentId));
    } else {
      q = collection(db, colPath);
    }
    const snapshot = await getDocs(q);
    const list: StudentTopicStat[] = [];
    snapshot.forEach(d => list.push(d.data() as StudentTopicStat));
    return list;
  } catch (error) {
    console.warn('fetchStudentTopicStats error:', error);
    return [];
  }
}

// Fetch student weaknesses
export async function fetchStudentWeaknesses(studentId?: string): Promise<StudentWeakness[]> {
  if (!isClientAuthorized()) return [];
  const colPath = STUDENT_WEAKNESSES_COLLECTION;
  try {
    let q;
    if (studentId) {
      q = query(collection(db, colPath), where('studentId', '==', studentId));
    } else {
      q = collection(db, colPath);
    }
    const snapshot = await getDocs(q);
    const list: StudentWeakness[] = [];
    snapshot.forEach(d => list.push(d.data() as StudentWeakness));
    return list;
  } catch (error) {
    console.warn('fetchStudentWeaknesses error:', error);
    return [];
  }
}

// Generate Personalized Practice Set tailored to student's weakness
export async function generatePersonalizedPracticeSet(
  teacherId: string,
  studentId: string,
  studentName: string,
  weakness: StudentWeakness,
  questionBank: Question[],
  distribution = { easy: 5, medium: 5, hard: 3 }
): Promise<PersonalizedPracticeSet> {
  const now = new Date().toISOString();
  const practiceId = `prac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  // 1. Identify matching questions in the question bank for target topic & skill
  let matchedQuestions = questionBank.filter(q =>
    (q.topicId === weakness.topicId || q.subjectId === weakness.subjectId) &&
    q.status === 'approved'
  );

  // If question bank has fewer matching topic questions, fallback to subject
  if (matchedQuestions.length === 0) {
    matchedQuestions = questionBank.filter(q => q.subjectId === weakness.subjectId && q.status === 'approved');
  }

  // 2. Filter by difficulty
  const easyPool = matchedQuestions.filter(q => q.difficulty === 'easy');
  const mediumPool = matchedQuestions.filter(q => q.difficulty === 'medium');
  const hardPool = matchedQuestions.filter(q => q.difficulty === 'hard');

  // Helper shuffle and slice
  const pick = (arr: Question[], count: number) => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  };

  const selectedEasy = pick(easyPool, distribution.easy);
  const selectedMedium = pick(mediumPool, distribution.medium);
  const selectedHard = pick(hardPool, distribution.hard);

  // Sequence: Start with easier questions -> medium -> hard (Step-by-step difficulty progression)
  const finalQuestions = [...selectedEasy, ...selectedMedium, ...selectedHard];

  const practiceSet: PersonalizedPracticeSet = {
    id: practiceId,
    studentId,
    studentName,
    teacherId,
    title: `Luyện tập cá nhân hóa: ${weakness.topicName}`,
    subjectId: weakness.subjectId,
    subjectName: weakness.subjectName || 'Toán học',
    weaknessId: weakness.id,
    targetTopicId: weakness.topicId,
    targetTopicName: weakness.topicName,
    targetSkillId: weakness.skillId,
    targetSkillName: weakness.skillName,
    questionDistribution: distribution,
    questionIds: finalQuestions.map(q => q.id),
    questions: finalQuestions,
    status: 'draft', // Requires teacher review & approval before assignment
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, PRACTICE_SETS_COLLECTION, practiceId), practiceSet);
    return practiceSet;
  } catch (error) {
    console.error('Error saving practice set:', error);
    throw error;
  }
}

// Fetch practice sets
export async function fetchPracticeSets(studentId?: string): Promise<PersonalizedPracticeSet[]> {
  if (!isClientAuthorized()) return [];
  const colPath = PRACTICE_SETS_COLLECTION;
  try {
    let q;
    if (studentId) {
      q = query(collection(db, colPath), where('studentId', '==', studentId));
    } else {
      q = collection(db, colPath);
    }
    const snapshot = await getDocs(q);
    const list: PersonalizedPracticeSet[] = [];
    snapshot.forEach(d => list.push(d.data() as PersonalizedPracticeSet));
    return list;
  } catch (error) {
    console.warn('fetchPracticeSets error:', error);
    return [];
  }
}

// Teacher approves and assigns practice set
export async function assignPracticeSet(practiceId: string): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(doc(db, PRACTICE_SETS_COLLECTION, practiceId), {
    status: 'assigned',
    assignedAt: now,
    updatedAt: now
  });
}

// Complete practice set and update student statistics
export async function completePracticeSet(
  practiceId: string,
  answers: Record<string, string | string[]>
): Promise<PersonalizedPracticeSet> {
  const pracRef = doc(db, PRACTICE_SETS_COLLECTION, practiceId);
  const pracDoc = await getDoc(pracRef);
  if (!pracDoc.exists()) {
    throw new Error('Không tìm thấy bài luyện tập.');
  }

  const practice = pracDoc.data() as PersonalizedPracticeSet;
  let earnedScore = 0;
  const totalQuestions = practice.questions.length;
  const gradingResults: Record<string, QuestionGradingResult> = {};

  practice.questions.forEach(q => {
    const studentAns = answers[q.id];
    const res = evaluateQuestionAnswer(q, studentAns);
    gradingResults[q.id] = res;
    if (res.isCorrect) earnedScore++;
  });

  const percentage = totalQuestions > 0 ? Math.round((earnedScore / totalQuestions) * 100) : 0;
  const now = new Date().toISOString();

  const updates = {
    status: 'completed' as const,
    score: earnedScore,
    maxScore: totalQuestions,
    percentage,
    answers,
    gradingResults,
    completedAt: now,
    updatedAt: now
  };

  await updateDoc(pracRef, stripUndefinedFields(updates));

  // Recalculate student statistics and learning status after practice
  await updateStudentTopicStatsAndWeaknesses(practice.studentId, practice.studentName);

  return {
    ...practice,
    ...updates
  };
}

// Seed Phase 4 sample analytics data with rich learning history across topics and difficulties
export async function seedPhase4AnalyticsData(
  teacherId: string,
  students: Student[],
  subjects: Subject[],
  topics: Topic[],
  skills: Skill[],
  questionBank: Question[]
): Promise<{ statsCount: number; weaknessesCount: number; practicesCount: number }> {
  const now = new Date().toISOString();

  const mathSub = subjects.find(s => s.name.toLowerCase().includes('toán')) || subjects[0] || {
    id: 'sub_math',
    name: 'Toán học 10'
  };

  const sampleStudent = students[0] || {
    id: 'stu_1001',
    fullName: 'Nguyễn Văn An'
  };

  // Sample Topics
  const topicList = topics.length > 0 ? topics : [
    { id: 'top_1', name: 'Phương trình & Bất phương trình bậc hai', subjectId: mathSub.id },
    { id: 'top_2', name: 'Hàm số bậc nhất và bậc hai', subjectId: mathSub.id },
    { id: 'top_3', name: 'Vectơ & Các phép toán vectơ', subjectId: mathSub.id },
    { id: 'top_4', name: 'Thống kê & Xác suất cơ bản', subjectId: mathSub.id }
  ];

  const sampleStats: StudentTopicStat[] = [
    // 1. Topic with Weakness (Needs improvement, >4 questions evidence, declining)
    {
      id: `${sampleStudent.id}_top_1`,
      studentId: sampleStudent.id,
      studentName: sampleStudent.fullName,
      subjectId: mathSub.id,
      subjectName: mathSub.name,
      topicId: 'top_1',
      topicName: 'Phương trình & Bất phương trình bậc hai',
      totalQuestions: 15,
      correctAnswers: 6,
      incorrectAnswers: 9,
      accuracyRate: 40,
      averageScore: 4.2,
      easyQuestions: { total: 5, correct: 4, accuracy: 80 },
      mediumQuestions: { total: 7, correct: 2, accuracy: 29 },
      hardQuestions: { total: 3, correct: 0, accuracy: 0 },
      recentScores: [5.0, 4.5, 4.0, 3.8, 4.2],
      trend: 'declining',
      status: 'Needs improvement',
      evidenceCount: 15,
      lastEvaluatedAt: now,
      updatedAt: now
    },
    // 2. Topic with Developing Mastery (Developing, good easy, struggles with hard)
    {
      id: `${sampleStudent.id}_top_2`,
      studentId: sampleStudent.id,
      studentName: sampleStudent.fullName,
      subjectId: mathSub.id,
      subjectName: mathSub.name,
      topicId: 'top_2',
      topicName: 'Hàm số bậc nhất và bậc hai',
      totalQuestions: 18,
      correctAnswers: 12,
      incorrectAnswers: 6,
      accuracyRate: 67,
      averageScore: 6.8,
      easyQuestions: { total: 6, correct: 6, accuracy: 100 },
      mediumQuestions: { total: 8, correct: 5, accuracy: 63 },
      hardQuestions: { total: 4, correct: 1, accuracy: 25 },
      recentScores: [6.0, 6.5, 7.0, 6.8, 7.2],
      trend: 'improving',
      status: 'Developing',
      evidenceCount: 18,
      lastEvaluatedAt: now,
      updatedAt: now
    },
    // 3. Strong Topic
    {
      id: `${sampleStudent.id}_top_3`,
      studentId: sampleStudent.id,
      studentName: sampleStudent.fullName,
      subjectId: mathSub.id,
      subjectName: mathSub.name,
      topicId: 'top_3',
      topicName: 'Vectơ & Các phép toán vectơ',
      totalQuestions: 20,
      correctAnswers: 18,
      incorrectAnswers: 2,
      accuracyRate: 90,
      averageScore: 9.1,
      easyQuestions: { total: 7, correct: 7, accuracy: 100 },
      mediumQuestions: { total: 9, correct: 8, accuracy: 89 },
      hardQuestions: { total: 4, correct: 3, accuracy: 75 },
      recentScores: [8.5, 9.0, 9.0, 9.5, 9.5],
      trend: 'improving',
      status: 'Strong',
      evidenceCount: 20,
      lastEvaluatedAt: now,
      updatedAt: now
    },
    // 4. Insufficient Data Topic (Only 2 questions, cannot conclude poor knowledge)
    {
      id: `${sampleStudent.id}_top_4`,
      studentId: sampleStudent.id,
      studentName: sampleStudent.fullName,
      subjectId: mathSub.id,
      subjectName: mathSub.name,
      topicId: 'top_4',
      topicName: 'Thống kê & Xác suất cơ bản',
      totalQuestions: 2,
      correctAnswers: 1,
      incorrectAnswers: 1,
      accuracyRate: 50,
      averageScore: 5.0,
      easyQuestions: { total: 1, correct: 1, accuracy: 100 },
      mediumQuestions: { total: 1, correct: 0, accuracy: 0 },
      hardQuestions: { total: 0, correct: 0, accuracy: 0 },
      recentScores: [5.0],
      trend: 'stable',
      status: 'Insufficient data',
      evidenceCount: 2,
      lastEvaluatedAt: now,
      updatedAt: now
    }
  ];

  for (const st of sampleStats) {
    await setDoc(doc(db, STUDENT_TOPIC_STATS_COLLECTION, st.id), st);
  }

  // Sample Weakness
  const sampleWeakness: StudentWeakness = {
    id: `wk_${sampleStudent.id}_top_1`,
    studentId: sampleStudent.id,
    studentName: sampleStudent.fullName,
    subjectId: mathSub.id,
    subjectName: mathSub.name,
    topicId: 'top_1',
    topicName: 'Phương trình & Bất phương trình bậc hai',
    struggledDifficulty: 'medium',
    status: 'Needs improvement',
    trend: 'declining',
    evidenceCount: 15,
    errorPatternDescription: 'Học sinh thường mắc lỗi xác định dấu tam thức bậc hai (Δ < 0 hoặc Δ = 0) và nhầm lẫn nghiệm trong các bài toán chứa tham số m.',
    aiExplanation: 'Học sinh nắm vững định nghĩa cơ bản nhưng gặp trở ngại khi áp dụng định lý Vi-ét vào bất phương trình bậc hai nâng cao.',
    recommendedAction: 'Giao phiếu bài tập củng cố 5 câu nhận biết, 5 câu thông hiểu và 3 câu vận dụng.',
    detectedAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, STUDENT_WEAKNESSES_COLLECTION, sampleWeakness.id), sampleWeakness);

  // Generate Sample Practice Set
  let practiceSetQuestions = questionBank.filter(q => q.difficulty === 'easy').slice(0, 5);
  practiceSetQuestions = practiceSetQuestions.concat(questionBank.filter(q => q.difficulty === 'medium').slice(0, 5));
  practiceSetQuestions = practiceSetQuestions.concat(questionBank.filter(q => q.difficulty === 'hard').slice(0, 3));

  const samplePracticeSet: PersonalizedPracticeSet = {
    id: `prac_sample_${Date.now()}`,
    studentId: sampleStudent.id,
    studentName: sampleStudent.fullName,
    teacherId,
    title: 'Luyện tập cá nhân hóa: Phương trình & Bất phương trình bậc hai',
    subjectId: mathSub.id,
    subjectName: mathSub.name,
    weaknessId: sampleWeakness.id,
    targetTopicId: 'top_1',
    targetTopicName: 'Phương trình & Bất phương trình bậc hai',
    questionDistribution: { easy: 5, medium: 5, hard: 3 },
    questionIds: practiceSetQuestions.map(q => q.id),
    questions: practiceSetQuestions,
    status: 'assigned',
    assignedAt: now,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, PRACTICE_SETS_COLLECTION, samplePracticeSet.id), samplePracticeSet);

  return {
    statsCount: sampleStats.length,
    weaknessesCount: 1,
    practicesCount: 1
  };
}

// =========================================================================
// DEMO SESSION IN-MEMORY DATA HYDRATION (NO FIRESTORE CALLS REQUIRED)
// =========================================================================

export interface DemoDataset {
  students: Student[];
  classes: ClassRoom[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  documents: UploadedDocument[];
  questions: Question[];
  examinations: Examination[];
  assignments: Assignment[];
  examAttempts: ExamAttempt[];
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  practiceSets: PersonalizedPracticeSet[];
}

export function getDemoSampleData(role: string = 'teacher'): DemoDataset {
  const now = new Date().toISOString();
  const demoTeacherId = 'teacher_demo_nguyenviethoang';

  // 1. Subjects
  const subjects: Subject[] = [
    {
      id: 'sub_math_demo',
      teacherId: demoTeacherId,
      name: 'Toán học 10',
      code: 'TOAN10',
      color: '#2563eb',
      description: 'Chương trình Toán học THPT - Khối 10: Đại số, Hình học và Thống kê',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'sub_cs_demo',
      teacherId: demoTeacherId,
      name: 'Tin học 10',
      code: 'TIN10',
      color: '#059669',
      description: 'Khoa học máy tính, Ngôn ngữ lập trình Python và Cơ sở dữ liệu',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'sub_eng_demo',
      teacherId: demoTeacherId,
      name: 'Tiếng Anh 10',
      code: 'ENG10',
      color: '#7c3aed',
      description: 'Tiếng Anh trung học phổ thông, Ngữ pháp và Kỹ năng giao tiếp',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 2. Topics & Skills
  const topics: Topic[] = [
    {
      id: 'top_math_1_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      name: 'Chương 1: Mệnh đề và Tập hợp',
      order: 1,
      description: 'Khái niệm mệnh đề toán học, các phép toán trên tập hợp',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'top_math_2_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      name: 'Chương 2: Hàm số và Đồ thị bậc hai',
      order: 2,
      description: 'Khảo sát và vẽ đồ thị hàm số bậc hai y = ax^2 + bx + c',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'top_cs_1_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      name: 'Chương 1: Kiểu dữ liệu và Biến trong Python',
      order: 1,
      description: 'Biến, các kiểu dữ liệu cơ bản int, float, str, bool',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'top_cs_2_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      name: 'Chương 2: Cấu trúc rẽ nhánh và Vòng lặp',
      order: 2,
      description: 'Cấu trúc if-else và vòng lặp for/while trong Python',
      createdAt: now,
      updatedAt: now
    }
  ];

  const skills: Skill[] = [
    {
      id: 'skl_1_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      topicId: 'top_math_1_demo',
      name: 'Xác định mệnh đề đúng / sai',
      code: 'MD-01',
      difficulty: 'easy',
      description: 'Phân biệt câu nói thông thường và mệnh đề toán học',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'skl_2_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      topicId: 'top_math_2_demo',
      name: 'Xác định tọa độ đỉnh và trục đối xứng parabol',
      code: 'HS-02',
      difficulty: 'medium',
      description: 'Vận dụng công thức x = -b/(2a)',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'skl_3_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      topicId: 'top_cs_1_demo',
      name: 'Khai báo biến và ép kiểu dữ liệu Python',
      code: 'PY-01',
      difficulty: 'easy',
      description: 'Sử dụng các hàm int(), float(), str()',
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'skl_4_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      topicId: 'top_cs_2_demo',
      name: 'Sử dụng vòng lặp for và hàm range()',
      code: 'PY-02',
      difficulty: 'medium',
      description: 'Lặp qua danh sách và tính tổng dãy số',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 3. 50 Students & 3 Classes
  const classA1Id = 'cls_10A1_demo';
  const classA2Id = 'cls_10A2_demo';
  const classB1Id = 'cls_11B1_demo';

  const class10A1Students: string[] = [];
  const class10A2Students: string[] = [];
  const class11B1Students: string[] = [];
  const students: Student[] = [];

  for (let i = 0; i < SAMPLE_STUDENT_NAMES.length; i++) {
    const fullName = SAMPLE_STUDENT_NAMES[i];
    const stuId = `stu_sample_demo_${(i + 1).toString().padStart(3, '0')}`;
    const code = `HS2025-${(i + 1).toString().padStart(3, '0')}`;
    const emailName = fullName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.');
    const email = `${emailName}@student.smartexam.edu.vn`;
    const gender = i % 2 === 0 ? 'male' : 'female';
    const baseScore = 6.5 + (Math.sin(i) * 3);
    const avgScore = Math.min(10, Math.max(4.5, Number(baseScore.toFixed(1))));

    let assignedClasses: string[] = [];
    if (i < 20) {
      assignedClasses = [classA1Id];
      class10A1Students.push(stuId);
    } else if (i < 38) {
      assignedClasses = [classA2Id];
      class10A2Students.push(stuId);
    } else {
      assignedClasses = [classB1Id];
      class11B1Students.push(stuId);
    }

    students.push({
      id: stuId,
      teacherId: demoTeacherId,
      fullName,
      studentCode: code,
      email,
      phone: `09${Math.floor(10000000 + Math.random() * 89999999)}`,
      dateOfBirth: `2010-${(1 + (i % 12)).toString().padStart(2, '0')}-${(1 + (i % 28)).toString().padStart(2, '0')}`,
      gender,
      classIds: assignedClasses,
      status: 'active',
      averageScore: avgScore,
      isSample: true,
      examHistory: [
        {
          id: `eh_${i}_1`,
          examTitle: 'Kiểm tra 15 phút: Hàm số bậc hai',
          subjectName: 'Toán học 10',
          score: Math.min(10, Math.max(5, Math.round((avgScore + 0.5) * 10) / 10)),
          maxScore: 10,
          date: '2026-10-15',
          status: 'passed'
        }
      ],
      createdAt: now,
      updatedAt: now
    });
  }

  const classes: ClassRoom[] = [
    {
      id: classA1Id,
      teacherId: demoTeacherId,
      name: 'Lớp 10A1',
      code: 'CLS-10A1',
      grade: 'Lớp 10',
      academicYear: '2025 - 2026',
      subjectIds: ['sub_math_demo', 'sub_cs_demo'],
      studentIds: class10A1Students,
      status: 'active',
      description: 'Lớp chuyên Toán - Tin học',
      createdAt: now,
      updatedAt: now
    },
    {
      id: classA2Id,
      teacherId: demoTeacherId,
      name: 'Lớp 10A2',
      code: 'CLS-10A2',
      grade: 'Lớp 10',
      academicYear: '2025 - 2026',
      subjectIds: ['sub_math_demo', 'sub_eng_demo'],
      studentIds: class10A2Students,
      status: 'active',
      description: 'Lớp tự nhiên chất lượng cao',
      createdAt: now,
      updatedAt: now
    },
    {
      id: classB1Id,
      teacherId: demoTeacherId,
      name: 'Lớp 11B1',
      code: 'CLS-11B1',
      grade: 'Lớp 11',
      academicYear: '2025 - 2026',
      subjectIds: ['sub_math_demo', 'sub_cs_demo', 'sub_eng_demo'],
      studentIds: class11B1Students,
      status: 'active',
      description: 'Lớp nâng cao Khối 11',
      createdAt: now,
      updatedAt: now
    }
  ];

  // 4. Questions
  const questions: Question[] = [
    {
      id: 'qst_math_1_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      topicId: 'top_math_2_demo',
      topicName: 'Chương 2: Hàm số và Đồ thị bậc hai',
      skillId: 'skl_2_demo',
      skillName: 'Xác định tọa độ đỉnh và trục đối xứng parabol',
      questionType: 'single_choice',
      difficulty: 'easy',
      questionText: 'Tọa độ đỉnh $I$ của parabol $(P): y = 2x^2 - 4x + 1$ là:',
      options: [
        { id: 'A', text: '$I(1; -1)$', isCorrect: true },
        { id: 'B', text: '$I(-1; 7)$', isCorrect: false },
        { id: 'C', text: '$I(2; 1)$', isCorrect: false },
        { id: 'D', text: '$I(1; 1)$', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 2.5,
      explanation: 'Ta có $x_I = -\\frac{b}{2a} = -\\frac{-4}{2 \\times 2} = 1$. Thay $x = 1$ vào phương trình parabol: $y_I = 2(1)^2 - 4(1) + 1 = -1$. Vậy $I(1; -1)$.',
      tags: ['Parabol', 'Tọa độ đỉnh'],
      images: [],
      status: 'approved',
      usageCount: 2,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'qst_math_2_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      topicId: 'top_math_2_demo',
      topicName: 'Chương 2: Hàm số và Đồ thị bậc hai',
      skillId: 'skl_2_demo',
      skillName: 'Xác định tọa độ đỉnh và trục đối xứng parabol',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'Trục đối xứng của parabol $(P): y = -x^2 + 6x - 5$ là đường thẳng:',
      options: [
        { id: 'A', text: '$x = 3$', isCorrect: true },
        { id: 'B', text: '$x = -3$', isCorrect: false },
        { id: 'C', text: '$y = 3$', isCorrect: false },
        { id: 'D', text: '$x = 6$', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 2.5,
      explanation: 'Trục đối xứng có phương trình $x = -\\frac{b}{2a} = -\\frac{6}{2(-1)} = 3$.',
      tags: ['Parabol', 'Trục đối xứng'],
      images: [],
      status: 'approved',
      usageCount: 2,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'qst_cs_1_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      subjectName: 'Tin học 10',
      topicId: 'top_cs_1_demo',
      topicName: 'Chương 1: Kiểu dữ liệu và Biến trong Python',
      skillId: 'skl_3_demo',
      skillName: 'Khai báo biến và ép kiểu dữ liệu Python',
      questionType: 'single_choice',
      difficulty: 'easy',
      questionText: 'Trong Python, kết quả của biểu thức `type(10 / 2)` trả về kiểu dữ liệu nào?',
      options: [
        { id: 'A', text: '`<class \'float\'>`', isCorrect: true },
        { id: 'B', text: '`<class \'int\'>`', isCorrect: false },
        { id: 'C', text: '`<class \'double\'>`', isCorrect: false },
        { id: 'D', text: '`<class \'number\'>`', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 2.5,
      explanation: 'Phép chia `/` trong Python 3 luôn trả về kiểu số thực float, ngay cả khi chia hết.',
      tags: ['Python', 'Kiểu dữ liệu'],
      images: [],
      status: 'approved',
      usageCount: 1,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'qst_cs_2_demo',
      teacherId: demoTeacherId,
      subjectId: 'sub_cs_demo',
      subjectName: 'Tin học 10',
      topicId: 'top_cs_2_demo',
      topicName: 'Chương 2: Cấu trúc rẽ nhánh và Vòng lặp',
      skillId: 'skl_4_demo',
      skillName: 'Sử dụng vòng lặp for và hàm range()',
      questionType: 'single_choice',
      difficulty: 'medium',
      questionText: 'Đoạn mã sau in ra giá trị gì: `print(sum(range(1, 6)))`?',
      options: [
        { id: 'A', text: '`15`', isCorrect: true },
        { id: 'B', text: '`10`', isCorrect: false },
        { id: 'C', text: '`21`', isCorrect: false },
        { id: 'D', text: '`20`', isCorrect: false }
      ],
      correctAnswer: 'A',
      points: 2.5,
      explanation: '`range(1, 6)` sinh ra các số 1, 2, 3, 4, 5. Tổng là 1 + 2 + 3 + 4 + 5 = 15.',
      tags: ['Python', 'Vòng lặp'],
      images: [],
      status: 'approved',
      usageCount: 1,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 5. Examinations
  const examinations: Examination[] = [
    {
      id: 'exm_math_15min_demo',
      teacherId: demoTeacherId,
      title: 'Kiểm Tra 15 Phút: Khảo Sát & Đồ Thị Hàm Số Bậc Hai',
      description: 'Đánh giá năng lực nhận biết và thông hiểu chuyên đề parabol và tam thức bậc hai.',
      classIds: [classA1Id, classA2Id],
      classNames: ['Lớp 10A1', 'Lớp 10A2'],
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      durationMinutes: 15,
      totalQuestions: 2,
      totalPoints: 10,
      startTime: now,
      deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      status: 'active',
      shuffleQuestions: true,
      shuffleOptions: true,
      allowNavigation: true,
      questions: [questions[0], questions[1]],
      submissionsCount: 18,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'exm_cs_quiz_demo',
      teacherId: demoTeacherId,
      title: 'Thi Thử Giữa Kỳ I - Tin Học 10',
      description: 'Kiểm tra kiến thức cơ bản về cú pháp Python, biến, rẽ nhánh và vòng lặp.',
      classIds: [classA1Id, classB1Id],
      classNames: ['Lớp 10A1', 'Lớp 11B1'],
      subjectId: 'sub_cs_demo',
      subjectName: 'Tin học 10',
      durationMinutes: 45,
      totalQuestions: 2,
      totalPoints: 10,
      startTime: now,
      deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'active',
      shuffleQuestions: true,
      shuffleOptions: true,
      allowNavigation: true,
      questions: [questions[2], questions[3]],
      submissionsCount: 12,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 6. Assignments
  const assignments: Assignment[] = [
    {
      id: 'asg_py_loops_demo',
      teacherId: demoTeacherId,
      title: 'Bài Tập Về Nhà: Cấu Trúc Lặp Trong Python',
      description: 'Hoàn thành các bài tập lập trình về vòng lặp for/while trong phiếu đính kèm.',
      classIds: [classA1Id],
      classNames: ['Lớp 10A1'],
      subjectId: 'sub_cs_demo',
      subjectName: 'Tin học 10',
      deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
      totalPoints: 10,
      attachments: [
        {
          name: 'Phieu_bai_tap_vong_lap_Python.pdf',
          url: 'https://example.com/bai_tap_python.pdf',
          size: 245000
        }
      ],
      submissionRequirements: 'Nộp tệp mã nguồn .py hoặc PDF tài liệu lời giải.',
      status: 'published',
      submissionsCount: 15,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'asg_math_parabol_demo',
      teacherId: demoTeacherId,
      title: 'Bài Tập Về Nhà: Đồ Thị Parabol & Ứng Dụng Thực Tế',
      description: 'Luyện tập vẽ đồ thị hàm bậc hai và các bài toán tìm giá trị cực trị thực tế.',
      classIds: [classA1Id, classA2Id],
      classNames: ['Lớp 10A1', 'Lớp 10A2'],
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      deadline: new Date(Date.now() + 5 * 86400000).toISOString(),
      totalPoints: 10,
      attachments: [],
      status: 'published',
      submissionsCount: 22,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 7. Documents
  const documents: UploadedDocument[] = [
    {
      id: 'doc_toan10_demo',
      teacherId: demoTeacherId,
      fileName: 'De_kiem_tra_Toan10_GiuaKy.pdf',
      fileType: 'pdf',
      fileSize: 345000,
      fileUrl: '/uploads/De_kiem_tra_Toan10_GiuaKy.pdf',
      storagePath: 'documents/De_kiem_tra_Toan10_GiuaKy.pdf',
      status: 'extracted',
      extractedQuestionsCount: 12,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'doc_tin10_demo',
      teacherId: demoTeacherId,
      fileName: 'Bai_tap_Python_Co_ban.pdf',
      fileType: 'pdf',
      fileSize: 280000,
      fileUrl: '/uploads/Bai_tap_Python_Co_ban.pdf',
      storagePath: 'documents/Bai_tap_Python_Co_ban.pdf',
      status: 'uploaded',
      extractedQuestionsCount: 0,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 8. Exam Attempts
  const examAttempts: ExamAttempt[] = [
    {
      id: 'att_demo_01',
      examId: 'exm_math_15min_demo',
      examTitle: 'Kiểm Tra 15 Phút: Khảo Sát & Đồ Thị Hàm Số Bậc Hai',
      subjectName: 'Toán học 10',
      studentId: 'stu_sample_demo_001',
      studentName: 'Nguyễn Văn An',
      teacherId: demoTeacherId,
      startTime: new Date(Date.now() - 3600000).toISOString(),
      deadline: now,
      status: 'submitted',
      randomizedQuestionIds: ['qst_math_1_demo', 'qst_math_2_demo'],
      answers: {
        qst_math_1_demo: { questionId: 'qst_math_1_demo', answer: 'A', updatedAt: now },
        qst_math_2_demo: { questionId: 'qst_math_2_demo', answer: 'A', updatedAt: now }
      },
      score: 10,
      maxScore: 10,
      percentage: 100,
      focusLossCount: 0,
      submitTime: now,
      createdAt: now,
      updatedAt: now
    }
  ];

  // 9. Topic Stats
  const topicStats: StudentTopicStat[] = [
    {
      id: 'stat_demo_01',
      studentId: 'stu_sample_demo_001',
      studentName: 'Nguyễn Văn An',
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      topicId: 'top_math_2_demo',
      topicName: 'Chương 2: Hàm số và Đồ thị bậc hai',
      totalQuestions: 8,
      correctAnswers: 7,
      incorrectAnswers: 1,
      accuracyRate: 88,
      averageScore: 8.8,
      easyQuestions: { total: 4, correct: 4, accuracy: 100 },
      mediumQuestions: { total: 3, correct: 3, accuracy: 100 },
      hardQuestions: { total: 1, correct: 0, accuracy: 0 },
      recentScores: [8.8],
      trend: 'improving',
      status: 'Strong',
      evidenceCount: 8,
      lastEvaluatedAt: now,
      updatedAt: now
    }
  ];

  const weaknesses: StudentWeakness[] = [
    {
      id: 'wk_demo_01',
      studentId: 'stu_sample_demo_001',
      studentName: 'Nguyễn Văn An',
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      topicId: 'top_math_2_demo',
      topicName: 'Chương 2: Hàm số và Đồ thị bậc hai',
      skillId: 'skl_2_demo',
      skillName: 'Xác định tọa độ đỉnh và trục đối xứng parabol',
      struggledDifficulty: 'hard',
      status: 'Developing',
      trend: 'stable',
      evidenceCount: 8,
      errorPatternDescription: 'Học sinh xử lý tốt các câu nhận biết và thông hiểu, cần rèn luyện thêm bài toán cực trị vận dụng cao.',
      detectedAt: now,
      updatedAt: now
    }
  ];

  const practiceSets: PersonalizedPracticeSet[] = [
    {
      id: 'prac_demo_01',
      studentId: 'stu_sample_demo_001',
      studentName: 'Nguyễn Văn An',
      teacherId: demoTeacherId,
      title: 'Luyện tập cá nhân hóa: Phương trình & Bất phương trình bậc hai',
      subjectId: 'sub_math_demo',
      subjectName: 'Toán học 10',
      weaknessId: 'wk_demo_01',
      targetTopicId: 'top_math_2_demo',
      targetTopicName: 'Chương 2: Hàm số và Đồ thị bậc hai',
      questionDistribution: { easy: 2, medium: 2, hard: 1 },
      questionIds: ['qst_math_1_demo', 'qst_math_2_demo'],
      questions: [questions[0], questions[1]],
      status: 'assigned',
      assignedAt: now,
      createdAt: now,
      updatedAt: now
    }
  ];

  return {
    students,
    classes,
    subjects,
    topics,
    skills,
    documents,
    questions,
    examinations,
    assignments,
    examAttempts,
    topicStats,
    weaknesses,
    practiceSets
  };
}



