import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  gradeExaminationSubmission,
  hasAuthoritativeAnswerKeys,
  mergeAnswerKeysIntoExamination,
  sanitizeAttemptForStudentView,
  shouldRevealAnswersToStudent,
  stripAnswerKeysFromExamination,
} from './src/utils/examStandard.js';
import type { ProtectedExamAnswerKeyDocument } from './src/utils/examStandard.js';
import {
  authorizeAdminBootstrap,
  authorizeAnswerKeyAccess,
  authorizeAttemptFinalization,
  authorizeExtractionJobAccess,
  authorizeLearningAnalysis,
  authorizeStorageDelete,
  authorizeStorageDownload,
  isPathTraversalAttempt,
  isPublicSafeImageObjectPath,
  isValidAttemptIdFormat,
  normalizeObjectPath,
  sanitizeUidForStoragePath,
} from './src/utils/serverAuthPolicy.js';
import type { AuthContext } from './src/utils/serverAuthPolicy.js';
import {
  adminGetFirestoreDocument,
  adminUpsertFirestoreDocument,
  isServerFirestoreAdminConfigured,
} from './src/utils/firestoreAdminClient.js';
import { loadServerFirebaseConfig } from './src/utils/serverFirebaseConfig.js';
import {
  authorizeTeacherManualGrade,
  filterAttemptsForCaller,
  getSupabaseAttemptObjectPath,
  mergeAuthoritativeAttempts,
  persistFinalizedAttemptUnified,
  type AuthoritativeAttemptRecord,
} from './src/utils/authoritativeAttemptStore.js';
import { parseLatexDeterministic } from './src/utils/latexParser.js';
import crypto from 'crypto';
import { extractAndRenderLatexDiagrams, svgToDataUrl } from './src/utils/tikzRenderer.js';
import {
  MAX_QUESTION_IMAGE_BYTES,
  normalizeImageMimeType,
  validateImageBuffer,
} from './src/utils/clipboardImage.js';
import {
  analyzeDocumentForSharedStimuli,
  buildGroupAwareQuestionOrder,
  parseSharedStimulusDirective,
  reconcileExtractedStimuli,
} from './src/utils/sharedStimulus.js';
import {
  evaluateAttemptStartEligibility,
  generateUniqueAttemptId,
  isCompletedAttemptStatus,
  normalizeAttemptsOrder,
  normalizeMaxAttempts,
} from './src/utils/examAttempts.js';
import {
  computeEffectiveAttemptDeadlineIso,
} from './src/utils/examDeadline.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const IS_VERCEL = Boolean(process.env.VERCEL);

// Ensure private runtime directory exists OUTSIDE public/ (never served statically!)
const UPLOADS_ROOT = IS_VERCEL
  ? path.join(os.tmpdir(), 'smartexam-uploads')
  : path.resolve(__dirname, '.smartexam-runtime');
try {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
} catch (mkdirErr) {
  console.warn('[Storage] Could not initialize UPLOADS_ROOT:', mkdirErr);
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Security headers for Express responses (mirrors vercel.json for non-Vercel deployments)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});


// Initialize GoogleGenAI SDK as per skill instructions
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Zod Schema for Extracted Questions
const ExtractedOptionSchema = z.object({
  id: z.string(),
  text: z.string(),
  isCorrect: z.boolean().optional()
});

const ExtractedQuestionSchema = z.object({
  questionText: z.string(),
  questionType: z.enum([
    'single_choice',
    'multiple_choice',
    'true_false',
    'fill_in_the_blank',
    'numeric',
    'short_answer',
    'essay'
  ]),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  options: z.array(ExtractedOptionSchema).default([]),
  correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
  points: z.number().default(1),
  explanation: z.string().optional(),
  tags: z.array(z.string()).default([]),
  sourcePage: z.number().optional(),
  isUncertain: z.boolean().default(false),
  uncertaintyReason: z.string().optional(),
  confidenceScore: z.number().min(0).max(1).default(0.9)
});

const ExtractedDocumentResponseSchema = z.object({
  documentTitle: z.string().optional(),
  subjectEstimated: z.string().optional(),
  totalQuestions: z.number(),
  questions: z.array(ExtractedQuestionSchema)
});

// --- FIREBASE CONFIGURATION & REST HELPERS (UNIFIED ENV-FIRST, FAIL-CLOSED) ---
const serverFirebaseConfig = loadServerFirebaseConfig({
  env: process.env,
  candidateJsonPaths: [
    path.resolve(__dirname, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
  ],
});
const FIREBASE_API_KEY = serverFirebaseConfig.apiKey;
const PRIMARY_TEACHER_EMAIL = (process.env.PRIMARY_ADMIN_EMAIL || '').trim();
const fsDb = serverFirebaseConfig.databaseId;
const firebaseProjectId = serverFirebaseConfig.projectId;
const baseDocUrl = serverFirebaseConfig.baseDocUrl;

if (!serverFirebaseConfig.ok) {
  console.error(
    `[Firebase Config] FAIL-CLOSED (${serverFirebaseConfig.errorCode || 'UNCONFIGURED'}): ${serverFirebaseConfig.error}`
  );
}

// Fail-closed guard: refuse API requests (except /api/health) when Firebase server config is missing or split-brain
app.use('/api', (req, res, next) => {
  if (req.path === '/health') {
    return next();
  }
  if (!serverFirebaseConfig.ok) {
    return res.status(503).json({
      error: 'Máy chủ chưa được cấu hình Firebase hợp lệ. Vui lòng liên hệ quản trị viên.',
      code: serverFirebaseConfig.errorCode || 'FIREBASE_SERVER_CONFIG_MISSING',
    });
  }
  return next();
});

function normalizeBearerHeader(authHeader?: string): string {
  if (!authHeader) return '';
  return authHeader.startsWith('Bearer ') ? authHeader : `Bearer ${authHeader}`;
}

// --- RATE LIMITING & SLIDING WINDOW ABUSIVE PROTECTION ---
interface RateLimitRecord {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateLimitRecord>();

function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const record = rateLimitMap.get(key);
  if (!record || now > record.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  if (record.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: record.resetAt };
  }
  record.count += 1;
  return { allowed: true, remaining: limit - record.count, resetAt: record.resetAt };
}

// --- GEMINI DAILY AI EXTRACTION QUOTA PER TEACHER ---
const dailyAiUsageMap = new Map<string, { count: number; dateString: string }>();
const MAX_DAILY_AI_EXTRACTIONS = 20;

function checkAndIncrementAiQuota(userId: string): { allowed: boolean; count: number; max: number; error?: string } {
  const today = new Date().toISOString().split('T')[0];
  const usage = dailyAiUsageMap.get(userId);
  if (!usage || usage.dateString !== today) {
    dailyAiUsageMap.set(userId, { count: 1, dateString: today });
    return { allowed: true, count: 1, max: MAX_DAILY_AI_EXTRACTIONS };
  }
  if (usage.count >= MAX_DAILY_AI_EXTRACTIONS) {
    return {
      allowed: false,
      count: usage.count,
      max: MAX_DAILY_AI_EXTRACTIONS,
      error: `Bạn đã sử dụng hết hạn mức trích xuất tài liệu AI hôm nay (${usage.count}/${MAX_DAILY_AI_EXTRACTIONS} lần). Vui lòng thử lại vào ngày mai hoặc liên hệ Quản trị viên.`
    };
  }
  usage.count += 1;
  return { allowed: true, count: usage.count, max: MAX_DAILY_AI_EXTRACTIONS };
}

// --- ADMIN SYSTEM STATE (ONE-TIME BOOTSTRAP & RBAC STORAGE) ---
const ADMIN_SYSTEM_FILE = path.resolve(UPLOADS_ROOT, 'admin_system_records.json');

interface AdminSystemState {
  bootstrapLocked: boolean;
  bootstrappedAt?: string;
  initialAdminEmail?: string;
  initialAdminUid?: string;
  adminUids: string[];
  teacherApprovals: Record<string, { status: 'approved' | 'revoked' | 'pending'; updatedAt: string; email?: string; name?: string }>;
  userStatusOverrides: Record<string, 'active' | 'suspended'>;
}

function loadAdminSystemState(): AdminSystemState {
  try {
    if (fs.existsSync(ADMIN_SYSTEM_FILE)) {
      const data = fs.readFileSync(ADMIN_SYSTEM_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.warn('Could not read admin system file:', e);
  }
  return {
    bootstrapLocked: false,
    adminUids: [],
    teacherApprovals: {},
    userStatusOverrides: {}
  };
}

function saveAdminSystemState(state: AdminSystemState): void {
  try {
    fs.writeFileSync(ADMIN_SYSTEM_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save admin system file:', e);
  }
}

// --- TOKEN VERIFICATION ---
interface VerifiedAuthUser {
  uid: string;
  email: string;
  displayName?: string;
}

const tokenVerificationCache = new Map<string, { user: VerifiedAuthUser; expiresAt: number }>();

async function verifyFirebaseTokenFromHeader(authHeader?: string): Promise<VerifiedAuthUser | null> {
  if (!serverFirebaseConfig.ok || !FIREBASE_API_KEY) return null;
  if (!authHeader) return null;
  const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : authHeader.trim();
  if (!token) return null;

  const cached = tokenVerificationCache.get(token);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.user;
  }

  try {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!data.users || data.users.length === 0) return null;
    const u = data.users[0];
    const verifiedUser: VerifiedAuthUser = {
      uid: u.localId,
      email: u.email || '',
      displayName: u.displayName || ''
    };
    tokenVerificationCache.set(token, { user: verifiedUser, expiresAt: Date.now() + 5 * 60 * 1000 });

    // Optional env-configured primary admin UID sync (only active if PRIMARY_ADMIN_EMAIL env var is explicitly set)
    if (PRIMARY_TEACHER_EMAIL && verifiedUser.email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) {
      const systemState = loadAdminSystemState();
      if (!systemState.adminUids.includes(verifiedUser.uid)) {
        systemState.adminUids.push(verifiedUser.uid);
        systemState.initialAdminUid = verifiedUser.uid;
        systemState.initialAdminEmail = verifiedUser.email;
        systemState.bootstrapLocked = true;
        systemState.teacherApprovals[verifiedUser.uid] = {
          status: 'approved',
          updatedAt: new Date().toISOString(),
          email: verifiedUser.email,
          name: verifiedUser.displayName || 'Quản trị viên Hệ thống'
        };
        systemState.userStatusOverrides[verifiedUser.uid] = 'active';
        saveAdminSystemState(systemState);
        console.log(`[Authoritative Admin Promoted] Verified Firebase UID: ${verifiedUser.uid}`);
      }
    }

    return verifiedUser;
  } catch (err) {
    console.warn('[Token Verification Exception]', err);
    return null;
  }
}

function isUserAdmin(uid: string, email?: string): boolean {
  if (PRIMARY_TEACHER_EMAIL && email && email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) return true;
  const systemState = loadAdminSystemState();
  return systemState.adminUids.includes(uid);
}

function isUserApprovedTeacher(uid: string, email?: string): boolean {
  if (isUserAdmin(uid, email)) return true;
  if (PRIMARY_TEACHER_EMAIL && email && email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) return true;
  const systemState = loadAdminSystemState();
  if (systemState.userStatusOverrides[uid] === 'suspended') return false;
  const approval = systemState.teacherApprovals[uid];
  return approval?.status === 'approved';
}

async function resolveAuthoritativeUserRole(
  caller: VerifiedAuthUser,
  authHeader?: string
): Promise<'admin' | 'teacher' | 'student'> {
  if (isUserAdmin(caller.uid, caller.email)) return 'admin';
  const localTeacher = isUserApprovedTeacher(caller.uid, caller.email);

  if (authHeader) {
    const authHeaders = {
      Authorization: normalizeBearerHeader(authHeader),
    };
    try {
      const adminResp = await fetch(
        `${baseDocUrl}/admins/${encodeURIComponent(caller.uid)}`,
        { headers: authHeaders }
      ).catch(() => null);
      if (adminResp && adminResp.ok) {
        return 'admin';
      }

      const userResp = await fetch(
        `${baseDocUrl}/users/${encodeURIComponent(caller.uid)}`,
        { headers: authHeaders }
      ).catch(() => null);
      if (userResp && userResp.ok) {
        const userDoc = await userResp.json().catch(() => null);
        const fsRole = userDoc?.fields?.role?.stringValue;
        const fsApproval = userDoc?.fields?.teacherApprovalStatus?.stringValue;
        const fsStatus = userDoc?.fields?.status?.stringValue;
        if (fsStatus === 'suspended') return 'student';
        if (fsRole === 'admin') return 'admin';
        if (fsRole === 'teacher' && fsApproval !== 'revoked' && fsApproval !== 'pending') {
          return 'teacher';
        }
      }

      if (localTeacher) return 'teacher';

      const teacherResp = await fetch(
        `${baseDocUrl}/teachers/${encodeURIComponent(caller.uid)}`,
        { headers: authHeaders }
      ).catch(() => null);
      if (teacherResp && teacherResp.ok) {
        return 'teacher';
      }
    } catch {
      // Fallback safely if Firestore lookup fails
    }
  }

  return localTeacher ? 'teacher' : 'student';
}

async function authenticateRequest(
  req: express.Request
): Promise<(VerifiedAuthUser & AuthContext) | null> {
  const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
  if (!caller) return null;
  const role = await resolveAuthoritativeUserRole(caller, req.headers.authorization);
  return { ...caller, role };
}

async function requireAuthenticatedCaller(
  req: express.Request,
  res: express.Response
): Promise<(VerifiedAuthUser & AuthContext) | null> {
  const authUser = await authenticateRequest(req);
  if (!authUser) {
    res.status(401).json({ success: false, error: 'Yêu cầu đăng nhập hợp lệ.' });
    return null;
  }
  return authUser;
}

async function requireTeacherOrAdmin(
  req: express.Request,
  res: express.Response
): Promise<(VerifiedAuthUser & AuthContext) | null> {
  const authUser = await requireAuthenticatedCaller(req, res);
  if (!authUser) return null;
  if (authUser.role !== 'teacher' && authUser.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: 'Từ chối truy cập: Yêu cầu quyền Giáo viên hoặc Quản trị viên.',
    });
    return null;
  }
  return authUser;
}

async function requireAdminCaller(
  req: express.Request,
  res: express.Response
): Promise<(VerifiedAuthUser & AuthContext) | null> {
  const authUser = await requireAuthenticatedCaller(req, res);
  if (!authUser) return null;
  if (authUser.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên (Admin).',
    });
    return null;
  }
  return authUser;
}

function readFsString(fields: any, key: string): string | undefined {
  return fields?.[key]?.stringValue;
}
function readFsNumber(fields: any, key: string): number | undefined {
  const v = fields?.[key];
  if (!v) return undefined;
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  if (v.integerValue !== undefined) return Number(v.integerValue);
  return undefined;
}
function readFsBoolean(fields: any, key: string): boolean | undefined {
  const v = fields?.[key];
  return typeof v?.booleanValue === 'boolean' ? v.booleanValue : undefined;
}
function readFsStringArray(fields: any, key: string): string[] | undefined {
  const vals = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(vals)) return undefined;
  return vals.map((item: any) => item?.stringValue).filter(Boolean);
}

/**
 * Fetches authoritative exam configuration fields from Firestore using the caller's verified token
 * so client-supplied examSnapshot values (maxAttempts, deadline, resultReleaseMode, teacherId) cannot be spoofed.
 */
async function fetchAuthoritativeExamMetadata(
  examId: string,
  authHeader?: string
): Promise<{
  id: string;
  teacherId?: string;
  title?: string;
  subjectName?: string;
  status?: string;
  maxAttempts?: number;
  deadline?: string;
  endTime?: string;
  allowLateSubmission?: boolean;
  resultReleaseMode?: string;
  examTemplateType?: string;
  templateType?: string;
  totalPoints?: number;
  passingScore?: number;
  durationMinutes?: number;
  classId?: string;
  classIds?: string[];
  classNames?: string[];
} | null> {
  if (!examId) return null;
  if (isServerFirestoreAdminConfigured()) {
    const adminDoc = await adminGetFirestoreDocument('examinations', examId);
    if (adminDoc) {
      return {
        id: examId,
        teacherId: typeof adminDoc.teacherId === 'string' ? adminDoc.teacherId : undefined,
        title: typeof adminDoc.title === 'string' ? adminDoc.title : undefined,
        subjectName: typeof adminDoc.subjectName === 'string' ? adminDoc.subjectName : undefined,
        status: typeof adminDoc.status === 'string' ? adminDoc.status : undefined,
        maxAttempts: typeof adminDoc.maxAttempts === 'number' ? adminDoc.maxAttempts : undefined,
        deadline: typeof adminDoc.deadline === 'string' ? adminDoc.deadline : undefined,
        endTime: typeof adminDoc.endTime === 'string' ? adminDoc.endTime : undefined,
        allowLateSubmission: typeof adminDoc.allowLateSubmission === 'boolean' ? adminDoc.allowLateSubmission : undefined,
        resultReleaseMode: typeof adminDoc.resultReleaseMode === 'string' ? adminDoc.resultReleaseMode : undefined,
        examTemplateType: typeof adminDoc.examTemplateType === 'string' ? adminDoc.examTemplateType : undefined,
        templateType: typeof adminDoc.templateType === 'string' ? adminDoc.templateType : undefined,
        totalPoints: typeof adminDoc.totalPoints === 'number' ? adminDoc.totalPoints : undefined,
        passingScore: typeof adminDoc.passingScore === 'number' ? adminDoc.passingScore : undefined,
        durationMinutes: typeof adminDoc.durationMinutes === 'number' ? adminDoc.durationMinutes : undefined,
        classId: typeof adminDoc.classId === 'string' ? adminDoc.classId : undefined,
        classIds: Array.isArray(adminDoc.classIds) ? adminDoc.classIds : undefined,
        classNames: Array.isArray(adminDoc.classNames) ? adminDoc.classNames : undefined,
      };
    }
  }
  if (!authHeader) return null;
  try {
    const resp = await fetch(`${baseDocUrl}/examinations/${encodeURIComponent(examId)}`, {
      headers: {
        Authorization: authHeader.startsWith('Bearer ') ? authHeader : `Bearer ${authHeader}`,
      },
    });
    if (!resp.ok) return null;
    const docData = await resp.json();
    const f = docData?.fields;
    if (!f) return null;
    return {
      id: examId,
      teacherId: readFsString(f, 'teacherId'),
      title: readFsString(f, 'title'),
      subjectName: readFsString(f, 'subjectName'),
      status: readFsString(f, 'status'),
      maxAttempts: readFsNumber(f, 'maxAttempts'),
      deadline: readFsString(f, 'deadline'),
      endTime: readFsString(f, 'endTime'),
      allowLateSubmission: readFsBoolean(f, 'allowLateSubmission'),
      resultReleaseMode: readFsString(f, 'resultReleaseMode'),
      examTemplateType: readFsString(f, 'examTemplateType'),
      templateType: readFsString(f, 'templateType'),
      totalPoints: readFsNumber(f, 'totalPoints'),
      passingScore: readFsNumber(f, 'passingScore'),
      durationMinutes: readFsNumber(f, 'durationMinutes'),
      classId: readFsString(f, 'classId'),
      classIds: readFsStringArray(f, 'classIds'),
      classNames: readFsStringArray(f, 'classNames'),
    };
  } catch {
    return null;
  }
}

async function fetchAuthoritativeAttemptMetadata(
  attemptId: string,
  authHeader?: string
): Promise<{
  id: string;
  examId?: string;
  teacherId?: string;
  studentId?: string;
  studentUid?: string;
  userId?: string;
  status?: string;
  attemptNumber?: number;
  startTime?: string;
  createdAt?: string;
} | null> {
  if (!isValidAttemptIdFormat(attemptId)) return null;
  if (isServerFirestoreAdminConfigured()) {
    const adminDoc = await adminGetFirestoreDocument('exam_attempts', attemptId);
    if (adminDoc) {
      return {
        id: attemptId,
        examId: typeof adminDoc.examId === 'string' ? adminDoc.examId : undefined,
        teacherId: typeof adminDoc.teacherId === 'string' ? adminDoc.teacherId : undefined,
        studentId: typeof adminDoc.studentId === 'string' ? adminDoc.studentId : undefined,
        studentUid: typeof adminDoc.studentUid === 'string' ? adminDoc.studentUid : undefined,
        userId: typeof adminDoc.userId === 'string' ? adminDoc.userId : undefined,
        status: typeof adminDoc.status === 'string' ? adminDoc.status : undefined,
        attemptNumber: typeof adminDoc.attemptNumber === 'number' ? adminDoc.attemptNumber : undefined,
        startTime: typeof adminDoc.startTime === 'string' ? adminDoc.startTime : undefined,
        createdAt: typeof adminDoc.createdAt === 'string' ? adminDoc.createdAt : undefined,
      };
    }
  }
  if (!authHeader) return null;
  try {
    const resp = await fetch(`${baseDocUrl}/exam_attempts/${encodeURIComponent(attemptId)}`, {
      headers: {
        Authorization: authHeader.startsWith('Bearer ') ? authHeader : `Bearer ${authHeader}`,
      },
    });
    if (!resp.ok) return null;
    const docData = await resp.json();
    const f = docData?.fields;
    if (!f) return null;
    return {
      id: attemptId,
      examId: readFsString(f, 'examId'),
      teacherId: readFsString(f, 'teacherId'),
      studentId: readFsString(f, 'studentId'),
      studentUid: readFsString(f, 'studentUid'),
      userId: readFsString(f, 'userId'),
      status: readFsString(f, 'status'),
      attemptNumber: readFsNumber(f, 'attemptNumber'),
      startTime: readFsString(f, 'startTime'),
      createdAt: readFsString(f, 'createdAt'),
    };
  } catch {
    return null;
  }
}

async function syncTeacherApprovalToFirestore(
  authToken: string,
  uid: string,
  email: string,
  displayName: string,
  action: 'approve' | 'reject' | 'revoke',
  approverUid: string
): Promise<void> {
  const encodedUid = encodeURIComponent(uid);
  const headers = {
    'Content-Type': 'application/json',
    Authorization: normalizeBearerHeader(authToken)
  };

  const now = new Date().toISOString();

  if (action === 'approve') {
    // 1. Write /teachers/{uid}
    try {
      await fetch(`${baseDocUrl}/teachers/${encodedUid}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            uid: { stringValue: uid },
            email: { stringValue: email || '' },
            displayName: { stringValue: displayName || 'Giáo viên' },
            approvedAt: { stringValue: now },
            approvedBy: { stringValue: approverUid }
          }
        })
      });
      console.log(`[Firestore Synced] /teachers/${uid} written`);
    } catch (e) {
      console.warn('[Sync Firestore /teachers Exception]', e);
    }

    // 2. Patch /users/{uid}
    try {
      const userPatchUrl = `${baseDocUrl}/users/${encodedUid}?updateMask.fieldPaths=role&updateMask.fieldPaths=teacherApprovalStatus&updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`;
      await fetch(userPatchUrl, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            role: { stringValue: 'teacher' },
            teacherApprovalStatus: { stringValue: 'approved' },
            status: { stringValue: 'active' },
            updatedAt: { stringValue: now }
          }
        })
      });
      console.log(`[Firestore Synced] /users/${uid} updated to role: teacher`);
    } catch (e) {
      console.warn('[Sync Firestore /users Exception]', e);
    }

    // 3. Patch matching /teacher_applications
    try {
      const appsUrl = `${baseDocUrl}/teacher_applications?pageSize=100`;
      const appsResp = await fetch(appsUrl, { headers }).catch(() => null);
      if (appsResp && appsResp.ok) {
        const appsData = await appsResp.json();
        if (appsData.documents) {
          for (const appDoc of appsData.documents) {
            if (appDoc.fields?.userId?.stringValue === uid) {
              const patchUrl = `https://firestore.googleapis.com/v1/${appDoc.name}?updateMask.fieldPaths=status&updateMask.fieldPaths=approvedAt&updateMask.fieldPaths=approvedBy&updateMask.fieldPaths=updatedAt`;
              await fetch(patchUrl, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                  fields: {
                    status: { stringValue: 'approved' },
                    approvedAt: { stringValue: now },
                    approvedBy: { stringValue: approverUid },
                    updatedAt: { stringValue: now }
                  }
                })
              }).catch(() => null);
            }
          }
        }
      }
    } catch (e) {
      console.warn('[Sync Firestore /teacher_applications Exception]', e);
    }
  } else {
    // Action is 'reject' or 'revoke'
    // 1. Delete /teachers/{uid}
    try {
      await fetch(`${baseDocUrl}/teachers/${encodedUid}`, {
        method: 'DELETE',
        headers
      });
      console.log(`[Firestore Synced] /teachers/${uid} deleted`);
    } catch (e) {
      console.warn('[Delete Firestore /teachers Exception]', e);
    }

    // 2. Patch /users/{uid}
    try {
      const statusValue = action === 'reject' ? 'rejected' : 'revoked';
      const userPatchUrl = `${baseDocUrl}/users/${encodedUid}?updateMask.fieldPaths=role&updateMask.fieldPaths=teacherApprovalStatus&updateMask.fieldPaths=updatedAt`;
      await fetch(userPatchUrl, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            role: { stringValue: 'student' },
            teacherApprovalStatus: { stringValue: statusValue },
            updatedAt: { stringValue: now }
          }
        })
      });
      console.log(`[Firestore Synced] /users/${uid} updated to role: student, status: ${statusValue}`);
    } catch (e) {
      console.warn('[Sync Firestore /users Exception]', e);
    }

    // 3. Patch matching /teacher_applications (firestore.rules permits status in ['pending', 'approved', 'rejected'])
    try {
      const appsUrl = `${baseDocUrl}/teacher_applications?pageSize=100`;
      const appsResp = await fetch(appsUrl, { headers }).catch(() => null);
      if (appsResp && appsResp.ok) {
        const appsData = await appsResp.json();
        if (appsData.documents) {
          for (const appDoc of appsData.documents) {
            if (appDoc.fields?.userId?.stringValue === uid) {
              const patchUrl = `https://firestore.googleapis.com/v1/${appDoc.name}?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`;
              await fetch(patchUrl, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                  fields: {
                    status: { stringValue: 'rejected' },
                    updatedAt: { stringValue: now }
                  }
                })
              }).catch(() => null);
            }
          }
        }
      }
    } catch (e) {
      console.warn('[Sync Firestore /teacher_applications Exception]', e);
    }
  }
}

// --- API ROUTES ---

// Me: get authoritative current authenticated user profile & roles
app.get('/api/auth/me', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller) {
      return res.status(401).json({ error: 'Yêu cầu đăng nhập.' });
    }
    const isMaster = Boolean(PRIMARY_TEACHER_EMAIL && caller.email?.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase());
    let isAdmin = isUserAdmin(caller.uid, caller.email) || isMaster;
    let isTeacher = isUserApprovedTeacher(caller.uid, caller.email);
    const systemState = loadAdminSystemState();
    const teacherApproval = systemState.teacherApprovals[caller.uid];
    let statusOverride = systemState.userStatusOverrides[caller.uid] || 'active';

    let teacherApprovalStatus: string = isAdmin ? 'approved' : (teacherApproval?.status || (isTeacher ? 'approved' : 'none'));

    // Authoritative Firestore check for serverless cold starts (Vercel)
    if (req.headers.authorization) {
      const authHeaders = { Authorization: normalizeBearerHeader(req.headers.authorization) };
      if (!isAdmin) {
        const adminResp = await fetch(`${baseDocUrl}/admins/${encodeURIComponent(caller.uid)}`, { headers: authHeaders }).catch(() => null);
        if (adminResp && adminResp.ok) {
          isAdmin = true;
          isTeacher = true;
          teacherApprovalStatus = 'approved';
        }
      }
      const userResp = await fetch(`${baseDocUrl}/users/${encodeURIComponent(caller.uid)}`, { headers: authHeaders }).catch(() => null);
      if (userResp && userResp.ok) {
        const userDoc = await userResp.json().catch(() => null);
        const fsRole = userDoc?.fields?.role?.stringValue;
        const fsApproval = userDoc?.fields?.teacherApprovalStatus?.stringValue;
        const fsStatus = userDoc?.fields?.status?.stringValue;
        if (fsStatus) {
          statusOverride = fsStatus;
        }
        if (fsRole === 'admin') {
          isAdmin = true;
          isTeacher = true;
          teacherApprovalStatus = 'approved';
        } else if (!isAdmin) {
          if (fsApproval) {
            teacherApprovalStatus = fsApproval;
          }
          if (fsRole === 'teacher' && fsApproval !== 'revoked' && fsApproval !== 'pending' && fsStatus !== 'suspended') {
            isTeacher = true;
            if (teacherApprovalStatus === 'none') teacherApprovalStatus = 'approved';
          }
        }
      }
      if (!isAdmin && !isTeacher && statusOverride !== 'suspended') {
        const teacherResp = await fetch(`${baseDocUrl}/teachers/${encodeURIComponent(caller.uid)}`, { headers: authHeaders }).catch(() => null);
        if (teacherResp && teacherResp.ok) {
          isTeacher = true;
          teacherApprovalStatus = 'approved';
        }
      }
      if (!isAdmin && !isTeacher && teacherApprovalStatus === 'none') {
        const appResp = await fetch(`${baseDocUrl}/teacher_applications/${encodeURIComponent(caller.uid)}`, { headers: authHeaders }).catch(() => null);
        if (appResp && appResp.ok) {
          const appDoc = await appResp.json().catch(() => null);
          const fsStatus = appDoc?.fields?.status?.stringValue;
          if (fsStatus) {
            teacherApprovalStatus = fsStatus;
            if (fsStatus === 'approved' && statusOverride !== 'suspended') isTeacher = true;
          }
        }
      }
    }

    if (statusOverride === 'suspended' && !isAdmin) {
      isTeacher = false;
    }

    const role: string = isAdmin ? 'admin' : (isTeacher ? 'teacher' : 'student');

    return res.json({
      success: true,
      uid: caller.uid,
      email: caller.email,
      displayName: caller.displayName,
      role,
      teacherApprovalStatus,
      status: statusOverride
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi xác thực.', details: err.message });
  }
});

// Health check (minimal surface, no internal config disclosure)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'SmartExam API'
  });
});

// 1. Admin Bootstrap Endpoint — Strictly hardened: NEVER allows unauthenticated or non-admin escalation
app.post('/api/admin/setup-initial-admin', async (req, res) => {
  try {
    const systemState = loadAdminSystemState();
    const authHeader = req.headers.authorization || '';
    const verifiedCaller = await authenticateRequest(req);

    // Also check Firestore /admins to ensure serverless cold starts cannot reset bootstrap lock
    let durableAdminExists = systemState.bootstrapLocked || systemState.adminUids.length > 0;
    if (!durableAdminExists && authHeader) {
      const adminsResp = await fetch(`${baseDocUrl}/admins?pageSize=1`, {
        headers: { Authorization: authHeader.startsWith('Bearer ') ? authHeader : `Bearer ${authHeader}` },
      }).catch(() => null);
      if (adminsResp && adminsResp.ok) {
        const adminsData = await adminsResp.json().catch(() => null);
        if (Array.isArray(adminsData?.documents) && adminsData.documents.length > 0) {
          durableAdminExists = true;
        }
      }
    }

    const decision = authorizeAdminBootstrap({
      caller: verifiedCaller,
      bootstrapLocked: durableAdminExists,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({
        error: decision.error,
        code: durableAdminExists ? 'ADMIN_SETUP_LOCKED' : 'ADMIN_SETUP_FORBIDDEN',
      });
    }

    const adminUid = verifiedCaller!.uid;
    const adminEmail = verifiedCaller!.email;

    systemState.bootstrapLocked = true;
    systemState.bootstrappedAt = new Date().toISOString();
    systemState.initialAdminUid = adminUid;
    systemState.initialAdminEmail = adminEmail;
    if (!systemState.adminUids.includes(adminUid)) {
      systemState.adminUids.push(adminUid);
    }
    systemState.teacherApprovals[adminUid] = {
      status: 'approved',
      updatedAt: new Date().toISOString(),
      email: adminEmail,
      name: verifiedCaller!.displayName || 'Quản trị viên Hệ thống'
    };

    saveAdminSystemState(systemState);

    return res.json({
      success: true,
      message: 'Đã xác nhận trạng thái Quản trị viên ban đầu và khóa quy trình khởi tạo.',
      adminUid,
      bootstrappedAt: systemState.bootstrappedAt
    });
  } catch (error: any) {
    console.error('[Admin Setup Error]', error);
    return res.status(500).json({ error: 'Lỗi khi khởi tạo tài khoản Admin ban đầu.' });
  }
});

// 2. Check Admin Bootstrap Status (Admin-only to avoid reconnaissance)
app.get('/api/admin/check-bootstrap-status', async (req, res) => {
  const caller = await requireAdminCaller(req, res);
  if (!caller) return;
  const systemState = loadAdminSystemState();
  res.json({
    bootstrapLocked: true,
    bootstrappedAt: systemState.bootstrappedAt || null,
    hasAdmin: true
  });
});

// 3. Admin Users Management (Supports pagination, search, and role filtering)
app.get('/api/admin/users', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const systemState = loadAdminSystemState();
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(String(req.query.limit || '10'), 10) || 10));
    const searchQuery = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();

    const allUsersMap = new Map<string, any>();

    // Query Firestore /users collection with the admin's Bearer token
    if (req.headers.authorization) {
      const authHeader = normalizeBearerHeader(req.headers.authorization);
      try {
        const fsUrl = `${baseDocUrl}/users?pageSize=300`;
        const fsResp = await fetch(fsUrl, {
          headers: { Authorization: authHeader }
        });
        if (fsResp.ok) {
          const fsData = await fsResp.json();
          if (fsData.documents && Array.isArray(fsData.documents)) {
            for (const doc of fsData.documents) {
              const fields = doc.fields || {};
              const docId = doc.name ? doc.name.split('/').pop() : '';
              const uid = fields.uid?.stringValue || docId;
              if (uid) {
                allUsersMap.set(uid, {
                  uid,
                  email: fields.email?.stringValue || '',
                  displayName: fields.displayName?.stringValue || 'Người dùng',
                  role: fields.role?.stringValue || 'student',
                  requestedRole: fields.requestedRole?.stringValue || 'student',
                  teacherApprovalStatus: fields.teacherApprovalStatus?.stringValue || 'none',
                  status: fields.status?.stringValue || 'active',
                  createdAt: fields.createdAt?.stringValue || doc.createTime,
                  updatedAt: fields.updatedAt?.stringValue || doc.updateTime
                });
              }
            }
          }
        }
      } catch (fsErr) {
        console.warn('[Admin List Users Firestore Fetch Warning]', fsErr);
      }

      // Also query Firestore /teacher_applications so pending requests persist across serverless instances
      try {
        const appsUrl = `${baseDocUrl}/teacher_applications?pageSize=200`;
        const appsResp = await fetch(appsUrl, {
          headers: { Authorization: authHeader }
        });
        if (appsResp.ok) {
          const appsData = await appsResp.json();
          if (appsData.documents && Array.isArray(appsData.documents)) {
            // Sort chronologically so the most recent application status wins on re-applications
            const sortedApps = [...appsData.documents].sort((a: any, b: any) => {
              const aTs = Date.parse(a?.fields?.updatedAt?.stringValue || a?.fields?.createdAt?.stringValue || a?.updateTime || '') || 0;
              const bTs = Date.parse(b?.fields?.updatedAt?.stringValue || b?.fields?.createdAt?.stringValue || b?.updateTime || '') || 0;
              return aTs - bTs;
            });
            for (const appDoc of sortedApps) {
              const fields = appDoc.fields || {};
              const appUid = fields.userId?.stringValue;
              if (!appUid) continue;
              const appStatus = fields.status?.stringValue || 'pending';
              const appEmail = fields.userEmail?.stringValue || '';
              const appName = fields.userName?.stringValue || 'Giáo viên ứng tuyển';
              const appUpdatedAt = fields.updatedAt?.stringValue || fields.createdAt?.stringValue || appDoc.updateTime;
              const existing = allUsersMap.get(appUid);
              if (existing) {
                if (existing.role !== 'admin' && existing.role !== 'teacher') {
                  existing.requestedRole = 'teacher';
                  if (existing.teacherApprovalStatus !== 'approved') {
                    existing.teacherApprovalStatus = appStatus;
                  }
                  if (appStatus === 'approved') {
                    existing.role = 'teacher';
                  }
                }
                existing.schoolName = fields.schoolName?.stringValue || existing.schoolName;
                existing.subjectSpecialty = fields.subjectSpecialty?.stringValue || existing.subjectSpecialty;
                existing.phone = fields.phone?.stringValue || existing.phone;
                existing.bio = fields.bio?.stringValue || existing.bio;
                allUsersMap.set(appUid, existing);
              } else {
                const isAdm = isUserAdmin(appUid, appEmail);
                allUsersMap.set(appUid, {
                  uid: appUid,
                  email: appEmail,
                  displayName: appName,
                  role: isAdm ? 'admin' : (appStatus === 'approved' ? 'teacher' : 'student'),
                  requestedRole: 'teacher',
                  teacherApprovalStatus: appStatus,
                  status: systemState.userStatusOverrides[appUid] || 'active',
                  schoolName: fields.schoolName?.stringValue || '',
                  subjectSpecialty: fields.subjectSpecialty?.stringValue || '',
                  phone: fields.phone?.stringValue || '',
                  bio: fields.bio?.stringValue || '',
                  updatedAt: appUpdatedAt
                });
              }
            }
          }
        }
      } catch (appErr) {
        console.warn('[Admin List Teacher Applications Fetch Warning]', appErr);
      }
    }

    // Merge systemState teacher approvals (only when newer than Firestore record or missing in Firestore)
    Object.entries(systemState.teacherApprovals).forEach(([uid, info]) => {
      const isAdm = isUserAdmin(uid, info.email);
      const existing = allUsersMap.get(uid);
      if (existing) {
        const localMs = Date.parse(info.updatedAt || '') || 0;
        const fsMs = Date.parse(existing.updatedAt || '') || 0;
        if (localMs >= fsMs) {
          existing.teacherApprovalStatus = info.status;
          if (isAdm) existing.role = 'admin';
          else if (info.status === 'approved') existing.role = 'teacher';
        }
        if (systemState.userStatusOverrides[uid] && localMs >= fsMs) {
          existing.status = systemState.userStatusOverrides[uid];
        }
        allUsersMap.set(uid, existing);
      } else {
        allUsersMap.set(uid, {
          uid,
          email: info.email || 'user@smartexam.edu.vn',
          displayName: info.name || 'Người dùng SmartExam',
          role: isAdm ? 'admin' : (info.status === 'approved' ? 'teacher' : 'student'),
          requestedRole: 'teacher',
          teacherApprovalStatus: info.status,
          status: systemState.userStatusOverrides[uid] || 'active',
          updatedAt: info.updatedAt
        });
      }
    });

    // Optional env-configured Master Admin enrichment (only when PRIMARY_ADMIN_EMAIL env var is explicitly set)
    if (PRIMARY_TEACHER_EMAIL) {
      const masterEmail = PRIMARY_TEACHER_EMAIL.toLowerCase();
      allUsersMap.forEach((u) => {
        if (u.email.toLowerCase() === masterEmail) {
          u.role = 'admin';
          u.teacherApprovalStatus = 'approved';
        }
      });
    }

    let allUsers = Array.from(allUsersMap.values());

    // Filter by search query
    if (searchQuery) {
      allUsers = allUsers.filter(u =>
        u.displayName?.toLowerCase().includes(searchQuery) ||
        u.email?.toLowerCase().includes(searchQuery) ||
        u.uid?.toLowerCase().includes(searchQuery)
      );
    }

    // Filter by role
    if (roleFilter && roleFilter !== 'all') {
      allUsers = allUsers.filter(u => u.role === roleFilter);
    }

    // Pagination
    const total = allUsers.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const pagedUsers = allUsers.slice(startIndex, startIndex + limit);

    return res.json({
      success: true,
      adminUids: systemState.adminUids,
      users: pagedUsers,
      total,
      page,
      limit,
      totalPages
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi tải danh sách người dùng.', details: err.message });
  }
});

// 4. Student Submits Teacher Application (Requirement 6)
app.post('/api/teachers/apply', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller) {
      return res.status(401).json({ success: false, error: 'Yêu cầu đăng nhập để gửi đơn xét duyệt Giáo viên.' });
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, error: 'Dữ liệu đăng ký không hợp lệ.' });
    }

    const rawSchool = req.body.schoolName;
    const rawSubject = req.body.subjectSpecialty;
    const rawPhone = req.body.phone;
    const rawBio = req.body.bio;

    if (
      (rawSchool !== undefined && typeof rawSchool !== 'string') ||
      (rawSubject !== undefined && typeof rawSubject !== 'string') ||
      (rawPhone !== undefined && typeof rawPhone !== 'string') ||
      (rawBio !== undefined && typeof rawBio !== 'string')
    ) {
      return res.status(400).json({ success: false, error: 'Định dạng thông tin hồ sơ giáo viên không hợp lệ.' });
    }

    const schoolName = (rawSchool || '').trim().slice(0, 200);
    const subjectSpecialty = (rawSubject || '').trim().slice(0, 200);
    const phone = (rawPhone || '').trim().slice(0, 30);
    const bio = (rawBio || '').trim().slice(0, 2000);

    const systemState = loadAdminSystemState();
    const now = new Date().toISOString();
    const applicantName = caller.displayName || (caller.email ? caller.email.split('@')[0] : 'Giáo viên ứng tuyển');

    systemState.teacherApprovals[caller.uid] = {
      status: 'pending',
      updatedAt: now,
      email: caller.email,
      name: applicantName
    };
    saveAdminSystemState(systemState);

    // Persist teacher application to Firestore /teacher_applications using caller's verified Firebase token
    let persistedToDatabase = false;
    let applicationId = caller.uid;
    if (req.headers.authorization) {
      const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: req.headers.authorization.startsWith('Bearer ')
          ? req.headers.authorization
          : `Bearer ${req.headers.authorization}`
      };
      const buildFirestoreBody = (docId: string) => JSON.stringify({
        fields: {
          id: { stringValue: docId },
          userId: { stringValue: caller.uid },
          userEmail: { stringValue: caller.email || '' },
          userName: { stringValue: applicantName },
          status: { stringValue: 'pending' },
          schoolName: { stringValue: schoolName },
          subjectSpecialty: { stringValue: subjectSpecialty },
          phone: { stringValue: phone },
          bio: { stringValue: bio },
          createdAt: { stringValue: now },
          updatedAt: { stringValue: now }
        }
      });

      try {
        const createPrimary = await fetch(
          `${baseDocUrl}/teacher_applications?documentId=${encodeURIComponent(caller.uid)}`,
          {
            method: 'POST',
            headers: authHeaders,
            body: buildFirestoreBody(caller.uid)
          }
        );
        if (createPrimary.ok) {
          persistedToDatabase = true;
          applicationId = caller.uid;
        } else if (createPrimary.status === 409) {
          // Document for caller.uid already exists (e.g., re-application or profile form submission after signup).
          // Create a timestamped application document so the new submission details are persisted under firestore.rules.
          const nextDocId = `app_${caller.uid}_${Date.now()}`;
          const createRetry = await fetch(
            `${baseDocUrl}/teacher_applications?documentId=${encodeURIComponent(nextDocId)}`,
            {
              method: 'POST',
              headers: authHeaders,
              body: buildFirestoreBody(nextDocId)
            }
          );
          if (createRetry.ok) {
            persistedToDatabase = true;
            applicationId = nextDocId;
          } else {
            const errTxt = await createRetry.text().catch(() => '');
            console.warn('[Teacher Application Firestore Retry Warning]', createRetry.status, errTxt.slice(0, 200));
          }
        } else {
          const errTxt = await createPrimary.text().catch(() => '');
          console.warn('[Teacher Application Firestore Create Warning]', createPrimary.status, errTxt.slice(0, 200));
        }
      } catch (fsErr) {
        console.warn('[Teacher Application Firestore Persist Exception]', fsErr);
      }
    }

    console.log(`[Teacher Application Submitted] UID: ${caller.uid} (${caller.email}) persisted=${persistedToDatabase}`);
    return res.status(200).json({
      success: true,
      message: 'Đơn đăng ký quyền Giáo viên đã được gửi thành công. Quản trị viên sẽ sớm xét duyệt hồ sơ của bạn.',
      status: 'pending',
      applicationId,
      persisted: persistedToDatabase,
      updatedAt: now
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Lỗi khi gửi đơn đăng ký giáo viên.', details: err.message });
  }
});

// 5. Approve Teacher Request (Requirement 3 & 4)
app.post('/api/admin/teachers/:uid/approve', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const { uid } = req.params;
    const { email, displayName } = req.body || {};

    // Requirement 3.5: Prevent the user from approving their own application
    if (caller.uid === uid) {
      return res.status(400).json({ error: 'Quản trị viên không thể tự phê duyệt đơn giáo viên của chính mình.' });
    }

    const systemState = loadAdminSystemState();
    const targetEmail = email || systemState.teacherApprovals[uid]?.email || '';
    const targetName = displayName || systemState.teacherApprovals[uid]?.name || 'Giáo viên';

    systemState.teacherApprovals[uid] = {
      status: 'approved',
      updatedAt: new Date().toISOString(),
      email: targetEmail,
      name: targetName
    };
    systemState.userStatusOverrides[uid] = 'active';
    saveAdminSystemState(systemState);

    // Authoritative Sync to Firestore /teachers, /users, and /teacher_applications
    if (req.headers.authorization) {
      await syncTeacherApprovalToFirestore(
        req.headers.authorization,
        uid,
        targetEmail,
        targetName,
        'approve',
        caller.uid
      );
    }

    console.log(`[Teacher Approved by Admin] UID: ${uid} (${targetEmail}) by Admin: ${caller.uid}`);
    return res.json({
      success: true,
      message: 'Đã phê duyệt tài khoản Giáo viên thành công.',
      uid,
      role: 'teacher',
      teacherApprovalStatus: 'approved',
      status: 'approved'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi phê duyệt giáo viên.', details: err.message });
  }
});

// 6. Reject Teacher Request (Requirement 6)
app.post('/api/admin/teachers/:uid/reject', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const { uid } = req.params;
    const { reason } = req.body || {};
    const systemState = loadAdminSystemState();

    systemState.teacherApprovals[uid] = {
      status: 'revoked',
      updatedAt: new Date().toISOString(),
      email: systemState.teacherApprovals[uid]?.email || '',
      name: systemState.teacherApprovals[uid]?.name || ''
    };
    saveAdminSystemState(systemState);

    if (req.headers.authorization) {
      await syncTeacherApprovalToFirestore(
        req.headers.authorization,
        uid,
        '',
        '',
        'reject',
        caller.uid
      );
    }

    console.log(`[Teacher Rejected by Admin] UID: ${uid}. Lý do: ${reason || 'Chưa đạt'}`);
    return res.json({
      success: true,
      message: 'Đã từ chối đơn xét duyệt Giáo viên.',
      uid,
      role: 'student',
      teacherApprovalStatus: 'rejected',
      status: 'revoked'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi từ chối đơn giáo viên.', details: err.message });
  }
});

// 7. Revoke Teacher Request (Requirement 3 & 4)
app.post('/api/admin/teachers/:uid/revoke', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const { uid } = req.params;
    const systemState = loadAdminSystemState();

    if (systemState.teacherApprovals[uid]) {
      systemState.teacherApprovals[uid].status = 'revoked';
      systemState.teacherApprovals[uid].updatedAt = new Date().toISOString();
    } else {
      systemState.teacherApprovals[uid] = {
        status: 'revoked',
        updatedAt: new Date().toISOString()
      };
    }
    saveAdminSystemState(systemState);

    if (req.headers.authorization) {
      await syncTeacherApprovalToFirestore(
        req.headers.authorization,
        uid,
        '',
        '',
        'revoke',
        caller.uid
      );
    }

    console.log(`[Teacher Revoked by Admin] UID: ${uid}`);
    return res.json({
      success: true,
      message: 'Đã thu hồi quyền Giáo viên.',
      uid,
      role: 'student',
      teacherApprovalStatus: 'revoked',
      status: 'revoked'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi thu hồi quyền giáo viên.', details: err.message });
  }
});

// 8. Reconcile Existing Approved Teachers (Requirement 8)
app.post('/api/admin/reconcile-teachers', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const systemState = loadAdminSystemState();
    const reconciledUsers: { uid: string; email: string; reason: string }[] = [];

    const headers = {
      'Content-Type': 'application/json',
      Authorization: normalizeBearerHeader(req.headers.authorization)
    };

    // 1. Reconcile from systemState.teacherApprovals
    for (const [uid, info] of Object.entries(systemState.teacherApprovals)) {
      if (info.status === 'approved' && !isUserAdmin(uid, info.email)) {
        await syncTeacherApprovalToFirestore(
          req.headers.authorization!,
          uid,
          info.email || '',
          info.name || '',
          'approve',
          caller.uid
        );
        reconciledUsers.push({ uid, email: info.email || '', reason: 'Đồng bộ từ hồ sơ hệ thống' });
      }
    }

    // 2. Reconcile from Firestore /teacher_applications
    try {
      const appsResp = await fetch(`${baseDocUrl}/teacher_applications?pageSize=100`, { headers }).catch(() => null);
      if (appsResp && appsResp.ok) {
        const appsData = await appsResp.json();
        if (appsData.documents) {
          for (const appDoc of appsData.documents) {
            const fields = appDoc.fields || {};
            const appUid = fields.userId?.stringValue;
            const appStatus = fields.status?.stringValue;
            if (appUid && appStatus === 'approved' && !reconciledUsers.some(u => u.uid === appUid)) {
              await syncTeacherApprovalToFirestore(
                req.headers.authorization!,
                appUid,
                fields.userEmail?.stringValue || '',
                fields.userName?.stringValue || '',
                'approve',
                caller.uid
              );
              reconciledUsers.push({ uid: appUid, email: fields.userEmail?.stringValue || '', reason: 'Đồng bộ từ đơn xét duyệt teacher_applications' });
            }
          }
        }
      }
    } catch (appsErr) {
      console.warn('[Reconcile Applications Exception]', appsErr);
    }

    return res.json({
      success: true,
      message: `Đã đối soát và chuẩn hóa thành công ${reconciledUsers.length} tài khoản Giáo viên.`,
      reconciledCount: reconciledUsers.length,
      reconciledUsers
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi đối soát giáo viên.', details: err.message });
  }
});

// 6. Toggle User Account Status (active / suspended)
app.post('/api/admin/users/:uid/status', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const { uid } = req.params;
    const { status } = req.body || {};
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ. Chọn active hoặc suspended.' });
    }
    if (caller.uid === uid && status === 'suspended') {
      return res.status(400).json({ error: 'Quản trị viên không thể tự khóa tài khoản của chính mình.' });
    }

    const now = new Date().toISOString();
    const systemState = loadAdminSystemState();
    systemState.userStatusOverrides[uid] = status;
    saveAdminSystemState(systemState);

    // Durable Firestore sync so suspension persists across serverless instances & enforces rules
    if (req.headers.authorization) {
      try {
        const encodedUid = encodeURIComponent(uid);
        const patchUrl = `${baseDocUrl}/users/${encodedUid}?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`;
        const patchResp = await fetch(patchUrl, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: normalizeBearerHeader(req.headers.authorization),
          },
          body: JSON.stringify({
            fields: {
              status: { stringValue: status },
              updatedAt: { stringValue: now },
            },
          }),
        });
        if (!patchResp.ok) {
          console.warn(`[User Status Firestore Sync Warning] UID: ${uid} HTTP ${patchResp.status}`);
        }
      } catch (fsErr) {
        console.warn('[User Status Firestore Sync Exception]', fsErr);
      }
    }

    console.log(`[User Status Changed] UID: ${uid} -> ${status}`);
    return res.json({ success: true, uid, status });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật trạng thái tài khoản.', details: err.message });
  }
});

// 7. System Analytics & Metrics (Requirement 3)
app.get('/api/admin/stats', async (req, res) => {
  try {
    const caller = await requireAdminCaller(req, res);
    if (!caller) return;

    const systemState = loadAdminSystemState();
    const approvedTeachers = Object.values(systemState.teacherApprovals).filter(a => a.status === 'approved').length;
    const pendingTeachers = Object.values(systemState.teacherApprovals).filter(a => a.status === 'pending').length;
    const files = loadRegistry().filter(f => f.status !== 'deleted');
    const totalBytes = files.reduce((acc, f) => acc + (f.fileSize || 0), 0);

    return res.json({
      success: true,
      totalAdmins: systemState.adminUids.length || 1,
      totalApprovedTeachers: approvedTeachers || 1,
      pendingTeacherRequests: pendingTeachers,
      totalUploadedFiles: files.length,
      storageUsedMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      storageLimitMB: 1024,
      aiDailyLimitPerTeacher: MAX_DAILY_AI_EXTRACTIONS,
      systemStatus: 'healthy',
      bootstrapLocked: systemState.bootstrapLocked
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi tải thống kê hệ thống.', details: err.message });
  }
});

// 7. Sample-data seeding endpoint intentionally removed (production uses real user-created data only).

// 8. Class Join / Request Workflow (Requires verified Firebase token)
app.post('/api/classes/join', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;
    const { classCode, studentName, studentEmail } = req.body;
    const cleanCode = (classCode || '').trim().toUpperCase();

    if (!cleanCode) {
      return res.status(400).json({ error: 'Vui lòng cung cấp mã lớp học (classCode).' });
    }

    const effectiveUid = caller.uid;

    // Rate limit class join attempts to prevent brute force: 10 per 5 mins
    const rateCheck = checkRateLimit(`join_class_${effectiveUid}`, 10, 5 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Bạn đã thử nhập mã lớp quá nhiều lần. Vui lòng chờ 5 phút.' });
    }

    // Query Firestore to find class by code
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: normalizeBearerHeader(req.headers.authorization) } : {})
    };

    const classesResp = await fetch(`${baseDocUrl}/classes?pageSize=100`, { headers }).catch(() => null);
    let targetClass: { id: string; name: string; code: string; teacherId: string; studentIds: string[]; status: string } | null = null;

    if (classesResp && classesResp.ok) {
      const data = await classesResp.json();
      const docs = data.documents || [];
      for (const d of docs) {
        const fields = d.fields || {};
        const codeVal = fields.code?.stringValue || '';
        if (codeVal.toUpperCase() === cleanCode) {
          const docId = d.name.split('/').pop() || '';
          const rawStudentIds = fields.studentIds?.arrayValue?.values || [];
          const studentIds = rawStudentIds.map((v: any) => v.stringValue).filter(Boolean);
          targetClass = {
            id: docId,
            name: fields.name?.stringValue || 'Lớp học',
            code: codeVal,
            teacherId: fields.teacherId?.stringValue || '',
            studentIds,
            status: fields.status?.stringValue || 'active'
          };
          break;
        }
      }
    }

    if (!targetClass) {
      return res.status(404).json({ error: `Không tìm thấy lớp học với mã "${cleanCode}". Vui lòng hỏi lại Giáo viên.` });
    }

    if (targetClass.status === 'archived') {
      return res.status(400).json({ error: `Lớp "${targetClass.name}" đã lưu trữ và không nhận học sinh mới.` });
    }

    if (targetClass.studentIds.includes(effectiveUid)) {
      return res.status(400).json({ error: `Bạn đã là thành viên chính thức của lớp "${targetClass.name}".` });
    }

    // Create pending join request in Firestore
    const reqId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const reqPayload = {
      fields: {
        id: { stringValue: reqId },
        classId: { stringValue: targetClass.id },
        className: { stringValue: targetClass.name },
        classCode: { stringValue: targetClass.code },
        studentId: { stringValue: effectiveUid },
        studentUid: { stringValue: effectiveUid },
        studentName: { stringValue: studentName || caller?.displayName || 'Học sinh' },
        studentEmail: { stringValue: studentEmail || caller?.email || '' },
        teacherId: { stringValue: targetClass.teacherId },
        status: { stringValue: 'pending' },
        requestedAt: { stringValue: now }
      }
    };

    const createResp = await fetch(`${baseDocUrl}/class_join_requests?documentId=${encodeURIComponent(reqId)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqPayload)
    }).catch(() => null);

    if (!createResp || !createResp.ok) {
      return res.status(502).json({
        success: false,
        error: 'Không thể lưu yêu cầu tham gia lớp vào cơ sở dữ liệu. Vui lòng thử lại sau.'
      });
    }

    return res.json({
      success: true,
      message: `Đã gửi yêu cầu tham gia lớp "${targetClass.name}". Vui lòng đợi Giáo viên phê duyệt.`,
      requestId: reqId,
      status: 'pending',
      classId: targetClass.id,
      className: targetClass.name
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi gửi yêu cầu tham gia lớp.', details: err.message });
  }
});

// Teacher views join requests for their classes
app.get('/api/classes/requests', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: normalizeBearerHeader(req.headers.authorization) } : {})
    };

    const resp = await fetch(`${baseDocUrl}/class_join_requests?pageSize=100`, { headers }).catch(() => null);
    const requests: any[] = [];
    if (resp && resp.ok) {
      const data = await resp.json();
      const docs = data.documents || [];
      const isAdminUser = caller.role === 'admin';

      for (const d of docs) {
        const fields = d.fields || {};
        const tId = fields.teacherId?.stringValue || '';
        if (isAdminUser || tId === caller.uid) {
          requests.push({
            id: fields.id?.stringValue || d.name.split('/').pop(),
            classId: fields.classId?.stringValue || '',
            className: fields.className?.stringValue || '',
            classCode: fields.classCode?.stringValue || '',
            studentId: fields.studentId?.stringValue || '',
            studentUid: fields.studentUid?.stringValue || '',
            studentName: fields.studentName?.stringValue || '',
            studentEmail: fields.studentEmail?.stringValue || '',
            teacherId: tId,
            status: fields.status?.stringValue || 'pending',
            requestedAt: fields.requestedAt?.stringValue || '',
            reviewedAt: fields.reviewedAt?.stringValue,
            reviewedBy: fields.reviewedBy?.stringValue
          });
        }
      }
    }

    return res.json({ success: true, requests });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi tải danh sách yêu cầu tham gia.', details: err.message });
  }
});

// Teacher approves join request
app.post('/api/classes/requests/:id/approve', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { id } = req.params;
    const encodedId = encodeURIComponent(id);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: normalizeBearerHeader(req.headers.authorization) } : {})
    };

    // 1. Fetch join request
    const reqResp = await fetch(`${baseDocUrl}/class_join_requests/${encodedId}`, { headers }).catch(() => null);
    if (!reqResp || !reqResp.ok) {
      return res.status(404).json({ error: 'Không tìm thấy yêu cầu tham gia lớp.' });
    }

    const reqDoc = await reqResp.json();
    const reqFields = reqDoc.fields || {};
    const teacherId = reqFields.teacherId?.stringValue || '';
    const classId = reqFields.classId?.stringValue || '';
    const studentUid = reqFields.studentUid?.stringValue || reqFields.studentId?.stringValue || '';
    const studentName = reqFields.studentName?.stringValue || 'Học sinh';
    const className = reqFields.className?.stringValue || 'Lớp học';

    if (teacherId !== caller.uid && caller.role !== 'admin') {
      return res.status(403).json({ error: 'Từ chối: Bạn không sở hữu lớp học này.' });
    }
    if (!classId || !studentUid) {
      return res.status(400).json({ error: 'Dữ liệu yêu cầu tham gia lớp không đầy đủ (thiếu classId hoặc studentUid).' });
    }

    const encodedClassId = encodeURIComponent(classId);
    const encodedStudentUid = encodeURIComponent(studentUid);
    const now = new Date().toISOString();

    // 2. Patch join request status to approved
    await fetch(`${baseDocUrl}/class_join_requests/${encodedId}?updateMask.fieldPaths=status&updateMask.fieldPaths=approvedAt&updateMask.fieldPaths=approvedBy&updateMask.fieldPaths=reviewedAt&updateMask.fieldPaths=reviewedBy`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        fields: {
          status: { stringValue: 'approved' },
          approvedAt: { stringValue: now },
          approvedBy: { stringValue: caller.uid },
          reviewedAt: { stringValue: now },
          reviewedBy: { stringValue: caller.uid }
        }
      })
    });

    // 3. Fetch class and append studentUid
    const clsResp = await fetch(`${baseDocUrl}/classes/${encodedClassId}`, { headers }).catch(() => null);
    if (clsResp && clsResp.ok) {
      const clsDoc = await clsResp.json();
      const existingValues = clsDoc.fields?.studentIds?.arrayValue?.values || [];
      const studentIdsSet = new Set(existingValues.map((v: any) => v.stringValue).filter(Boolean));
      studentIdsSet.add(studentUid);

      const updatedArray = Array.from(studentIdsSet).map(s => ({ stringValue: s }));
      await fetch(`${baseDocUrl}/classes/${encodedClassId}?updateMask.fieldPaths=studentIds&updateMask.fieldPaths=updatedAt`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            studentIds: { arrayValue: { values: updatedArray } },
            updatedAt: { stringValue: now }
          }
        })
      });
    }

    // 4. Update or create student profile in /students/{studentUid}
    const stuResp = await fetch(`${baseDocUrl}/students/${encodedStudentUid}`, { headers }).catch(() => null);
    if (stuResp && stuResp.ok) {
      const stuDoc = await stuResp.json();
      const existingClassValues = stuDoc.fields?.classIds?.arrayValue?.values || [];
      const classIdsSet = new Set(existingClassValues.map((v: any) => v.stringValue).filter(Boolean));
      classIdsSet.add(classId);
      const updatedClassArray = Array.from(classIdsSet).map(c => ({ stringValue: c }));

      await fetch(`${baseDocUrl}/students/${encodedStudentUid}?updateMask.fieldPaths=classIds&updateMask.fieldPaths=classId&updateMask.fieldPaths=updatedAt`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          fields: {
            classIds: { arrayValue: { values: updatedClassArray } },
            classId: { stringValue: classId },
            updatedAt: { stringValue: now }
          }
        })
      }).catch(() => null);
    }

    // 5. Create/Update deterministic class_enrollments record
    const enrId = `enr_${classId}_${studentUid}`;
    await fetch(`${baseDocUrl}/class_enrollments/${encodeURIComponent(enrId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        fields: {
          id: { stringValue: enrId },
          classId: { stringValue: classId },
          studentId: { stringValue: studentUid },
          studentUid: { stringValue: studentUid },
          teacherId: { stringValue: teacherId },
          enrolledAt: { stringValue: now },
          approvedAt: { stringValue: now },
          approvedBy: { stringValue: caller.uid },
          status: { stringValue: 'approved' }
        }
      })
    }).catch(() => null);

    console.log(`[Class Join Approved] Class: ${className} (${classId}), Student: ${studentName} (${studentUid}) by Teacher: ${caller.uid}`);
    return res.json({
      success: true,
      message: `Đã phê duyệt cho học sinh ${studentName} tham gia lớp ${className}.`,
      classId,
      studentUid
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi phê duyệt tham gia lớp.', details: err.message });
  }
});

// Teacher rejects join request
app.post('/api/classes/requests/:id/reject', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { id } = req.params;
    const encodedId = encodeURIComponent(id);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(req.headers.authorization ? { Authorization: normalizeBearerHeader(req.headers.authorization) } : {})
    };

    const reqResp = await fetch(`${baseDocUrl}/class_join_requests/${encodedId}`, { headers }).catch(() => null);
    if (!reqResp || !reqResp.ok) {
      return res.status(404).json({ error: 'Không tìm thấy yêu cầu tham gia lớp.' });
    }

    const reqDoc = await reqResp.json();
    const reqFields = reqDoc.fields || {};
    const teacherId = reqFields.teacherId?.stringValue || '';
    const studentName = reqFields.studentName?.stringValue || 'Học sinh';

    if (teacherId !== caller.uid && caller.role !== 'admin') {
      return res.status(403).json({ error: 'Từ chối: Bạn không sở hữu lớp học này.' });
    }

    const now = new Date().toISOString();
    await fetch(`${baseDocUrl}/class_join_requests/${encodedId}?updateMask.fieldPaths=status&updateMask.fieldPaths=reviewedAt&updateMask.fieldPaths=reviewedBy`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        fields: {
          status: { stringValue: 'rejected' },
          reviewedAt: { stringValue: now },
          reviewedBy: { stringValue: caller.uid }
        }
      })
    });

    console.log(`[Class Join Rejected] Request: ${id}, Student: ${studentName} by Teacher: ${caller.uid}`);
    return res.json({
      success: true,
      message: `Đã từ chối yêu cầu của học sinh ${studentName}.`
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi từ chối yêu cầu.', details: err.message });
  }
});

// --- SUPABASE STORAGE CONFIGURATION & CLIENT (Free Tier) ---
export function sanitizeSupabaseUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  let url = rawUrl.trim();
  // Strip /rest/v1 or /rest/v1/ or /storage/v1 or /auth/v1 suffixes
  url = url.replace(/\/(rest|storage|auth)\/v[0-9]+\/?$/i, '');
  // Strip trailing slashes
  url = url.replace(/\/+$/, '');
  return url;
}

const SUPABASE_RAW_URL = process.env.SUPABASE_URL;
const SUPABASE_URL = sanitizeSupabaseUrl(SUPABASE_RAW_URL);
const SUPABASE_SECRET_KEY = (process.env.SUPABASE_SECRET_KEY || '').trim();
const SUPABASE_BUCKET = (process.env.SUPABASE_BUCKET || 'smartexam-files').trim();

const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);
export const supabaseAdmin: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      }
    })
  : null;

// Registry file to track uploaded files and calculate storage quota usage (1 GB limit)
const UPLOADS_REGISTRY_FILE = path.resolve(UPLOADS_ROOT, 'uploaded_files_registry.json');
interface StoredFileMetadata {
  fileId: string;
  originalName: string;
  storageProvider: 'supabase' | 'server';
  bucketName: string;
  objectPath: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedByRole: 'teacher' | 'student';
  classId?: string | null;
  assignmentId?: string | null;
  examId?: string | null;
  createdAt: string;
  status: 'uploaded' | 'verified' | 'completed' | 'failed' | 'deleted';
  localFilePath?: string;
  downloadUrl?: string;
}

function loadRegistry(): StoredFileMetadata[] {
  try {
    if (fs.existsSync(UPLOADS_REGISTRY_FILE)) {
      const data = fs.readFileSync(UPLOADS_REGISTRY_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.warn('Could not read uploads registry:', e);
  }
  return [];
}

function saveRegistry(records: StoredFileMetadata[]): void {
  try {
    fs.writeFileSync(UPLOADS_REGISTRY_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save uploads registry:', e);
  }
}

// Homework submissions registry for server-side persistence & idempotency
const SUBMISSIONS_REGISTRY_FILE = path.resolve(UPLOADS_ROOT, 'homework_submissions_registry.json');
function loadSubmissionsRegistry(): any[] {
  try {
    if (fs.existsSync(SUBMISSIONS_REGISTRY_FILE)) {
      return JSON.parse(fs.readFileSync(SUBMISSIONS_REGISTRY_FILE, 'utf-8'));
    }
  } catch (e) {
    console.warn('Could not read submissions registry:', e);
  }
  return [];
}
function saveSubmissionsRegistry(records: any[]): void {
  try {
    fs.writeFileSync(SUBMISSIONS_REGISTRY_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save submissions registry:', e);
  }
}

// Online exam attempts registry for authoritative server scoring & idempotency
const EXAM_ATTEMPTS_REGISTRY_FILE = path.resolve(UPLOADS_ROOT, 'exam_attempts_registry.json');
function loadAttemptsRegistry(): any[] {
  try {
    if (fs.existsSync(EXAM_ATTEMPTS_REGISTRY_FILE)) {
      return JSON.parse(fs.readFileSync(EXAM_ATTEMPTS_REGISTRY_FILE, 'utf-8'));
    }
  } catch (e) {
    console.warn('Could not read attempts registry:', e);
  }
  return [];
}
function saveAttemptsRegistry(records: any[]): void {
  try {
    fs.writeFileSync(EXAM_ATTEMPTS_REGISTRY_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not save attempts registry:', e);
  }
}

// In-memory pending upload tokens for direct-upload fallback
const pendingUploadsMap = new Map<string, {
  fileId: string;
  objectPath: string;
  originalName: string;
  mimeType: string;
  expectedSize: number;
  purpose?: string;
  uploadedBy: string;
  uploadedByRole: 'teacher' | 'student';
  assignmentId?: string;
  classId?: string;
  examId?: string;
  createdAt: number;
}>();

// Auto-ensure private Supabase bucket exists if Supabase is configured
async function initSupabaseBucket() {
  if (!supabaseAdmin) {
    console.log('[Storage Notice] SUPABASE_URL / SUPABASE_SECRET_KEY not set. Using server storage fallback.');
    return;
  }
  try {
    const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
    if (error) {
      console.warn('[Supabase Storage] List buckets error:', error.message);
      return;
    }
    const found = buckets?.some(b => b.name === SUPABASE_BUCKET);
    if (!found) {
      console.log(`[Supabase Storage] Creating private bucket: ${SUPABASE_BUCKET}`);
      const { error: createErr } = await supabaseAdmin.storage.createBucket(SUPABASE_BUCKET, {
        public: false, // Must be private as required
        fileSizeLimit: 25 * 1024 * 1024 // 25MB max
      });
      if (createErr) {
        console.warn('[Supabase Storage] Bucket creation error:', createErr.message);
      } else {
        console.log(`[Supabase Storage] Private bucket "${SUPABASE_BUCKET}" ready.`);
      }
    } else {
      console.log(`[Supabase Storage] Private bucket "${SUPABASE_BUCKET}" verified.`);
    }
  } catch (e: any) {
    console.warn('[Supabase Storage Init Warning]', e.message || e);
  }
}

if (!IS_VERCEL) {
  initSupabaseBucket().catch(console.warn);
}

// --- RAW BINARY MIDDLEWARE FOR DIRECT UPLOADS ---
app.put('/api/storage/direct-upload/:fileId', express.raw({ type: '*/*', limit: '30mb' }), (req, res) => {
  try {
    const { fileId } = req.params;
    if (!fileId || !/^[a-zA-Z0-9_-]{6,80}$/.test(fileId)) {
      return res.status(400).json({ error: 'Mã tệp tải lên không hợp lệ.' });
    }

    const pending = pendingUploadsMap.get(fileId);
    if (!pending) {
      return res.status(404).json({ error: 'Phiên tải tệp không tồn tại hoặc đã hết hạn. Vui lòng thử lại.' });
    }

    const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

    if (!bodyBuffer || bodyBuffer.length === 0) {
      return res.status(400).json({ error: 'Nội dung tệp rỗng.' });
    }

    const isQuestionImage = pending.purpose === 'question_images';
    const maxAllowedBytes = isQuestionImage ? MAX_QUESTION_IMAGE_BYTES : 25 * 1024 * 1024;
    if (bodyBuffer.length > maxAllowedBytes) {
      return res.status(400).json({
        error: `Dung lượng tệp vượt quá giới hạn tối đa ${Math.round(maxAllowedBytes / (1024 * 1024))}MB.`,
      });
    }

    let safeExt = (pending.objectPath.split('.').pop() || 'bin')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'bin';

    const normalizedMime = normalizeImageMimeType(pending.mimeType);
    const shouldInspectImageMagicBytes =
      isQuestionImage ||
      (normalizedMime.startsWith('image/') && normalizedMime !== 'image/svg+xml');

    if (shouldInspectImageMagicBytes) {
      if (normalizedMime === 'image/svg+xml') {
        const svgText = bodyBuffer.toString('utf-8');
        const hasUnsafeSvg =
          /<script[\s>]/i.test(svgText) ||
          /<foreignObject[\s>]/i.test(svgText) ||
          /\bon[a-z]+\s*=/i.test(svgText) ||
          /javascript:/i.test(svgText);
        if (!/<svg[\s>]/i.test(svgText) || hasUnsafeSvg) {
          return res.status(400).json({ error: 'Tệp SVG không hợp lệ hoặc chứa nội dung không an toàn.' });
        }
        safeExt = 'svg';
      } else {
        const imgCheck = validateImageBuffer(
          new Uint8Array(bodyBuffer),
          normalizedMime || undefined,
          { allowGif: true, maxBytes: maxAllowedBytes }
        );
        if (!imgCheck.valid || !imgCheck.detectedExt) {
          return res.status(400).json({
            error: imgCheck.error || 'Dữ liệu hình ảnh không hợp lệ hoặc sai định dạng.',
          });
        }
        safeExt = imgCheck.detectedExt;
      }
    }

    const subFolder =
      isQuestionImage
        ? 'question-images'
        : pending.uploadedByRole === 'student'
        ? 'submissions'
        : 'attachments';
    const targetDir = path.resolve(UPLOADS_ROOT, subFolder);
    const resolvedUploadsRoot = path.resolve(UPLOADS_ROOT);
    if (!targetDir.startsWith(resolvedUploadsRoot + path.sep)) {
      return res.status(400).json({ error: 'Đường dẫn lưu trữ không hợp lệ.' });
    }
    fs.mkdirSync(targetDir, { recursive: true });

    const localFileName = `${fileId}.${safeExt}`;
    const destPath = path.resolve(targetDir, localFileName);
    if (!destPath.startsWith(targetDir + path.sep)) {
      return res.status(400).json({ error: 'Tên tệp lưu trữ không hợp lệ.' });
    }
    fs.writeFileSync(destPath, bodyBuffer);

    const safeDownloadUrl = isQuestionImage
      ? `/api/storage/download/${encodeURIComponent(fileId)}?path=${encodeURIComponent(pending.objectPath)}`
      : `/api/storage/download/${encodeURIComponent(fileId)}`;

    const records = loadRegistry().filter(r => r.fileId !== fileId);
    const record: StoredFileMetadata = {
      fileId,
      originalName: pending.originalName,
      storageProvider: 'server',
      bucketName: SUPABASE_BUCKET,
      objectPath: pending.objectPath,
      mimeType: pending.mimeType,
      fileSize: bodyBuffer.length,
      uploadedBy: pending.uploadedBy,
      uploadedByRole: pending.uploadedByRole,
      classId: pending.classId,
      assignmentId: pending.assignmentId,
      examId: pending.examId,
      createdAt: new Date().toISOString(),
      status: 'verified',
      localFilePath: destPath,
      downloadUrl: safeDownloadUrl
    };
    records.push(record);
    saveRegistry(records);
    pendingUploadsMap.delete(fileId);

    console.log(`[Direct Upload Success] Saved ${bodyBuffer.length} bytes for ${fileId}`);
    return res.json({ success: true, fileId, size: bodyBuffer.length });
  } catch (err: any) {
    console.error('[Direct Upload Error]', err);
    return res.status(500).json({ error: 'Lỗi khi lưu trữ tệp tin.', details: err.message });
  }
});

// Storage Provider & Configuration Status Endpoint (Teacher/Admin only, no env var leak)
app.get('/api/storage/status', async (req, res) => {
  const caller = await requireTeacherOrAdmin(req, res);
  if (!caller) return;

  res.json({
    configured: isSupabaseConfigured,
    provider: isSupabaseConfigured ? 'supabase' : 'server_fallback',
    bucket: SUPABASE_BUCKET,
    message: isSupabaseConfigured
      ? 'Đã kết nối Supabase Storage (Free Tier - Private Bucket) thành công.'
      : 'Đang kích hoạt chế độ lưu trữ dự phòng trên máy chủ.'
  });
});

// Free Tier Storage Quota Usage Management (Teacher/Admin only)
app.get('/api/storage/usage', async (req, res) => {
  const caller = await requireTeacherOrAdmin(req, res);
  if (!caller) return;
  try {
    const registry = loadRegistry();
    const activeFiles = registry.filter(r => r.status !== 'deleted');
    const totalBytes = activeFiles.reduce((acc, f) => acc + (f.fileSize || 0), 0);
    const LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB
    const usedMB = Number((totalBytes / (1024 * 1024)).toFixed(2));
    const limitMB = 1024;
    const percentUsed = Number(((totalBytes / LIMIT_BYTES) * 100).toFixed(1));
    const warningThreshold = 80; // 80%
    const isNearLimit = percentUsed >= warningThreshold;

    res.json({
      success: true,
      totalBytes,
      limitBytes: LIMIT_BYTES,
      usedMB,
      limitMB,
      percentUsed,
      warningThreshold,
      isNearLimit,
      totalFiles: activeFiles.length,
      provider: isSupabaseConfigured ? 'supabase' : 'server_fallback',
      bucket: SUPABASE_BUCKET
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Không thể tính toán dung lượng lưu trữ.' });
  }
});

// Workflow Step 1 & 2: Frontend requests signed upload URL, Backend strictly verifies Firebase token & role
app.post('/api/storage/signed-upload-url', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      fileName,
      fileSize,
      mimeType,
      purpose = 'attachments', // 'attachments' | 'submissions' | 'documents' | 'materials' | 'question_images'
      assignmentId,
      classId,
      examId
    } = req.body;

    if (!fileName || typeof fileName !== 'string') {
      return res.status(400).json({ error: 'Tên tệp không hợp lệ (fileName is required).' });
    }

    const isQuestionImage = purpose === 'question_images';
    const effectiveUserId = caller.uid;
    const effectiveRole: 'teacher' | 'student' =
      caller.role === 'teacher' || caller.role === 'admin' ? 'teacher' : 'student';

    if (isQuestionImage && effectiveRole !== 'teacher') {
      return res.status(403).json({
        error: 'Truy cập bị từ chối: Chỉ giáo viên hoặc quản trị viên mới có quyền tải ảnh câu hỏi.'
      });
    }

    const normalizedMime = normalizeImageMimeType(mimeType);
    const QUESTION_IMAGE_MIME_TO_EXT: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg',
    };

    const ext = (fileName.split('.').pop() || '').toLowerCase();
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
      'mp3',
      'wav',
      'tex',
      'latex',
      'txt',
      'zip',
    ];

    let safeExt = (ext.replace(/[^a-zA-Z0-9]/g, '') || 'bin').toLowerCase();

    if (isQuestionImage) {
      const extFromMime = QUESTION_IMAGE_MIME_TO_EXT[normalizedMime];
      if (!extFromMime) {
        return res.status(400).json({
          error: 'Định dạng ảnh không được hỗ trợ. Vui lòng dùng PNG, JPEG hoặc WebP.'
        });
      }
      if (typeof fileSize === 'number' && fileSize > MAX_QUESTION_IMAGE_BYTES) {
        return res.status(400).json({
          error: `Dung lượng ảnh (${(fileSize / (1024 * 1024)).toFixed(1)}MB) vượt quá giới hạn tối đa 10MB.`
        });
      }
      safeExt = extFromMime;
    } else {
      if (!ALLOWED_EXTS.includes(ext)) {
        return res.status(400).json({
          error: `Định dạng tệp .${ext} không được hỗ trợ. Vui lòng chọn tệp PDF, DOCX, XLSX, PPTX, TEX, ZIP hoặc ảnh JPG/PNG/WebP/SVG.`
        });
      }

      // Size limit check: max 25MB
      const MAX_SIZE = 25 * 1024 * 1024;
      if (typeof fileSize === 'number' && fileSize > MAX_SIZE) {
        return res.status(400).json({
          error: `Dung lượng tệp (${(fileSize / (1024 * 1024)).toFixed(1)}MB) vượt quá giới hạn tối đa cho phép là 25MB.`
        });
      }
    }

    // Role-based security validation (Requirements 3 & 4)
    if (effectiveRole === 'student') {
      if (purpose !== 'submissions') {
        return res.status(403).json({
          error: 'Học sinh chỉ được phép tải lên bài làm cho bài tập được giao (purpose must be submissions).'
        });
      }
      if (!assignmentId) {
        return res.status(400).json({
          error: 'Thiếu mã bài tập (assignmentId is required for student submissions).'
        });
      }
    }

    // Generate unique cryptographically randomized fileId and safe ASCII storage object path
    const timestamp = Date.now();
    const randHex = crypto.randomBytes(6).toString('hex');
    const fileId = isQuestionImage
      ? `qimg_${timestamp}_${randHex}`
      : `file_${timestamp}_${randHex}`;
    const safeUserId = (effectiveUserId || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeAssignmentId = (assignmentId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueFileName = `${fileId}.${safeExt}`;

    let objectPath = '';
    if (isQuestionImage) {
      objectPath = `question-images/${safeUserId}/${uniqueFileName}`;
    } else if (effectiveRole === 'student' || purpose === 'submissions') {
      objectPath = `submissions/${safeAssignmentId}/${safeUserId}/${uniqueFileName}`;
    } else if (purpose === 'documents' || examId) {
      objectPath = `exam-documents/${safeUserId}/${uniqueFileName}`;
    } else if (purpose === 'materials') {
      objectPath = `materials/${safeUserId}/${uniqueFileName}`;
    } else {
      objectPath = `attachments/${safeAssignmentId}/${safeUserId}/${uniqueFileName}`;
    }

    // Structured backend logging (safe: no secret keys or full credentials)
    console.log('[Storage Upload Request]', {
      fileId,
      originalName: fileName,
      fileSize,
      mimeType: normalizedMime || mimeType,
      purpose,
      safeUserId,
      userRole: effectiveRole,
      objectPath,
      provider: supabaseAdmin ? 'supabase' : 'server_fallback'
    });

    // Register pending upload
    pendingUploadsMap.set(fileId, {
      fileId,
      objectPath,
      originalName: fileName,
      mimeType: normalizedMime || mimeType || 'application/octet-stream',
      expectedSize: fileSize || 0,
      purpose,
      uploadedBy: effectiveUserId,
      uploadedByRole: effectiveRole,
      assignmentId,
      classId,
      examId,
      createdAt: Date.now()
    });

    // If Supabase Storage is configured, generate real signed upload URL
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUploadUrl(objectPath);

      if (error) {
        console.warn('[Supabase createSignedUploadUrl Error]', {
          message: error.message,
          objectPath,
          bucket: SUPABASE_BUCKET
        });

        let friendlyMessage = 'Lỗi khi tạo đường dẫn tải lên Supabase Storage.';
        if (error.message?.includes('Bucket not found') || (error as any).status === 404) {
          friendlyMessage = `Kho lưu trữ (bucket "${SUPABASE_BUCKET}") chưa tồn tại hoặc bị từ chối truy cập.`;
        } else if ((error as any).status === 403 || error.message?.includes('permission')) {
          friendlyMessage = 'Từ chối quyền truy cập Supabase Storage (Kiểm tra lại service_role key).';
        }

        return res.status(500).json({
          error: friendlyMessage,
          details: error.message
        });
      }

      console.log(`[Signed Upload URL Issued] for ${objectPath} (Supabase)`);
      return res.json({
        success: true,
        fileId,
        objectPath,
        bucketName: SUPABASE_BUCKET,
        storageProvider: 'supabase',
        signedUrl: data.signedUrl,
        token: data.token,
        uploadMethod: 'PUT',
        fileName: uniqueFileName,
        fileSize
      });
    }

    // Fallback: Local direct upload URL
    console.log(`[Fallback Upload URL Issued] for ${objectPath} (Server Storage)`);
    return res.json({
      success: true,
      fileId,
      objectPath,
      bucketName: SUPABASE_BUCKET,
      storageProvider: 'server',
      signedUrl: `/api/storage/direct-upload/${fileId}`,
      uploadMethod: 'PUT',
      fileName: uniqueFileName,
      fileSize,
      notice: 'Hệ thống đang hoạt động với kho lưu trữ máy chủ an toàn.'
    });
  } catch (error: any) {
    console.error('[Generate Signed Upload URL Error]', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi chuẩn bị tải lên tệp.', details: error.message });
  }
});

// Workflow Step 7: Frontend notifies backend to verify upload & save metadata (Strict auth & ownership)
app.post('/api/storage/verify-and-save', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      fileId,
      objectPath,
      originalName,
      fileSize,
      mimeType,
      purpose,
      assignmentId,
      classId,
      examId
    } = req.body;

    if (!fileId || !objectPath || typeof objectPath !== 'string' || isPathTraversalAttempt(objectPath)) {
      return res.status(400).json({ error: 'Thiếu hoặc sai định dạng fileId/objectPath để xác thực.' });
    }

    const uploadedBy = caller.uid;
    const uploadedByRole: 'teacher' | 'student' =
      caller.role === 'teacher' || caller.role === 'admin' ? 'teacher' : 'student';
    const safeCallerUid = sanitizeUidForStoragePath(caller.uid);

    const normalizedPath = normalizeObjectPath(objectPath);
    if (normalizedPath.startsWith('private/') || normalizedPath.includes('exam-answer-keys')) {
      return res.status(403).json({ error: 'Không được phép xác thực tệp trong vùng nội bộ hệ thống.' });
    }

    const isQuestionImage =
      purpose === 'question_images' ||
      normalizedPath.startsWith('question-images/');

    if (isQuestionImage) {
      if (caller.role !== 'teacher' && caller.role !== 'admin') {
        return res.status(403).json({ error: 'Chỉ giáo viên hoặc quản trị viên mới có quyền lưu ảnh câu hỏi.' });
      }
      const validQImgPath =
        /^question-images\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp|gif|svg)$/i.test(normalizedPath);
      if (!validQImgPath) {
        return res.status(400).json({ error: 'Đường dẫn lưu trữ hình ảnh câu hỏi không hợp lệ.' });
      }
      if (caller.role !== 'admin' && !normalizedPath.startsWith(`question-images/${safeCallerUid}/`)) {
        return res.status(403).json({ error: 'Không có quyền xác thực tệp thuộc tài khoản khác.' });
      }
    } else if (caller.role !== 'admin') {
      const segments = normalizedPath.split('/');
      if (!segments.includes(safeCallerUid) && !segments.includes(caller.uid)) {
        return res.status(403).json({ error: 'Không có quyền xác thực tệp thuộc tài khoản khác.' });
      }
      if (uploadedByRole === 'student' && !normalizedPath.startsWith('submissions/')) {
        return res.status(403).json({ error: 'Học sinh chỉ có quyền xác thực tệp bài nộp của mình.' });
      }
    }

    let downloadUrl = '';
    let preservedLocalFilePath: string | undefined;
    const isSupabase = Boolean(supabaseAdmin);

    if (supabaseAdmin) {
      // For question images uploaded directly to Supabase signed URL, inspect binary magic bytes or SVG safety server-side
      if (isQuestionImage) {
        const { data: blobData, error: dlError } = await supabaseAdmin.storage
          .from(SUPABASE_BUCKET)
          .download(normalizedPath);
        if (dlError || !blobData) {
          return res.status(404).json({
            error: 'Xác thực ảnh thất bại: Không tìm thấy ảnh trong kho lưu trữ.',
            details: dlError?.message
          });
        }
        const arrBuf = await blobData.arrayBuffer();
        const bytes = new Uint8Array(arrBuf);
        const isSvgFile =
          normalizedPath.toLowerCase().endsWith('.svg') &&
          (normalizeImageMimeType(mimeType) === 'image/svg+xml' || !mimeType);
        if (isSvgFile) {
          const svgText = Buffer.from(bytes).toString('utf-8');
          const hasUnsafeSvg =
            /<script[\s>]/i.test(svgText) ||
            /<foreignObject[\s>]/i.test(svgText) ||
            /\bon[a-z]+\s*=/i.test(svgText) ||
            /javascript:/i.test(svgText);
          if (bytes.length > MAX_QUESTION_IMAGE_BYTES || !/<svg[\s>]/i.test(svgText) || hasUnsafeSvg) {
            await supabaseAdmin.storage.from(SUPABASE_BUCKET).remove([normalizedPath]).catch(() => {});
            return res.status(400).json({ error: 'Tệp SVG không hợp lệ hoặc chứa mã không an toàn.' });
          }
        } else {
          const imgCheck = validateImageBuffer(bytes, normalizeImageMimeType(mimeType) || undefined, {
            allowGif: true,
            maxBytes: MAX_QUESTION_IMAGE_BYTES,
          });
          if (!imgCheck.valid) {
            // Immediately remove rejected/spoofed object from Supabase Storage
            await supabaseAdmin.storage.from(SUPABASE_BUCKET).remove([normalizedPath]).catch(() => {});
            return res.status(400).json({
              error: imgCheck.error || 'Tệp tải lên không phải hình ảnh hợp lệ.'
            });
          }
        }
      }

      // Verify that the object actually exists in the private Supabase Storage bucket
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(normalizedPath, 3600); // 1 hour test signed URL

      if (error || !data?.signedUrl) {
        console.error('[Supabase Verification Failed]', error);
        return res.status(404).json({
          error: 'Xác thực tệp thất bại: Không tìm thấy tệp trong Supabase Storage hoặc tải lên chưa hoàn tất.',
          details: error?.message
        });
      }
      // For question images, return a durable download redirect URL so saved questions keep working
      // even after signed URLs expire or serverless instances cold-start.
      downloadUrl = isQuestionImage
        ? `/api/storage/download/${encodeURIComponent(fileId)}?path=${encodeURIComponent(normalizedPath)}`
        : data.signedUrl;
    } else {
      // Local fallback verification: preserve localFilePath written by /api/storage/direct-upload/:fileId
      const records = loadRegistry();
      const existing = records.find(r => r.fileId === fileId);
      if (isQuestionImage && !existing) {
        return res.status(404).json({
          error: 'Xác thực ảnh thất bại: Không tìm thấy tệp đã tải lên trên máy chủ.'
        });
      }
      preservedLocalFilePath = existing?.localFilePath;
      downloadUrl = isQuestionImage
        ? `/api/storage/download/${encodeURIComponent(fileId)}?path=${encodeURIComponent(normalizedPath)}`
        : `/api/storage/download/${encodeURIComponent(fileId)}`;
    }

    // Construct metadata strictly according to Requirement 6
    const metadataRecord: StoredFileMetadata = {
      fileId,
      originalName: originalName || 'file',
      storageProvider: isSupabase ? 'supabase' : 'server',
      bucketName: SUPABASE_BUCKET,
      objectPath: normalizedPath,
      mimeType: mimeType || 'application/octet-stream',
      fileSize: Number(fileSize) || 0,
      uploadedBy: uploadedBy || 'anonymous',
      uploadedByRole: uploadedByRole as 'teacher' | 'student',
      classId: classId || null,
      assignmentId: assignmentId || null,
      examId: examId || null,
      createdAt: new Date().toISOString(),
      status: 'verified',
      ...(preservedLocalFilePath ? { localFilePath: preservedLocalFilePath } : {}),
      downloadUrl
    };

    // Save to server registry
    const registry = loadRegistry().filter(r => r.fileId !== fileId);
    registry.push(metadataRecord);
    saveRegistry(registry);

    // Clean up pending map
    pendingUploadsMap.delete(fileId);

    console.log(`[File Verified & Saved] ${fileId} (${objectPath}) Provider: ${metadataRecord.storageProvider}`);
    return res.json({
      success: true,
      fileRecord: {
        ...metadataRecord,
        // Backward compatibility
        teacherId: uploadedByRole === 'teacher' ? uploadedBy : (assignmentId ? 'assigned_teacher' : uploadedBy),
        studentId: uploadedByRole === 'student' ? uploadedBy : null,
        originalFileName: metadataRecord.originalName,
        storagePath: metadataRecord.objectPath,
        uploadedAt: metadataRecord.createdAt,
        uploadStatus: 'completed'
      }
    });
  } catch (error: any) {
    console.error('[Verify & Save Error]', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi xác thực và lưu thông tin tệp.', details: error.message });
  }
});

// Workflow Step 5: Time-limited signed download URLs with strict server-side auth & authorization
app.post('/api/storage/signed-download-url', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const { fileId, objectPath } = req.body || {};
    let resolvedFileId = typeof fileId === 'string' ? fileId.trim() : '';
    let rawObjectPath = typeof objectPath === 'string' ? objectPath.trim() : '';

    // Support clients passing internal /api/storage/download/:fileId(?path=...) URLs as objectPath
    if (rawObjectPath.startsWith('/api/storage/download/')) {
      try {
        const parsed = new URL(rawObjectPath, 'http://localhost');
        const qp = parsed.searchParams.get('path');
        const idMatch = parsed.pathname.match(/\/api\/storage\/download\/([a-zA-Z0-9_-]+)/);
        if (idMatch && !resolvedFileId) {
          resolvedFileId = idMatch[1];
        }
        rawObjectPath = qp ? qp.trim() : '';
      } catch {
        // leave rawObjectPath as-is so validation rejects malformed input
      }
    }

    const registry = loadRegistry();
    const matchById = resolvedFileId ? registry.find(r => r.fileId === resolvedFileId) : undefined;
    const pathToCheck = normalizeObjectPath(rawObjectPath || matchById?.objectPath || '');

    const decision = authorizeStorageDownload({
      caller,
      objectPath: pathToCheck,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    if (supabaseAdmin && pathToCheck) {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(pathToCheck, 3600);

      if (error) {
        console.warn('[Supabase createSignedUrl Error]', error);
        return res.status(404).json({ error: 'Không thể tạo liên kết tải tệp từ Supabase.' });
      }

      return res.json({
        success: true,
        downloadUrl: data.signedUrl,
        expiresInSeconds: 3600,
        provider: 'supabase'
      });
    }

    const match = matchById || registry.find(r => r.objectPath === pathToCheck);
    if (!match) {
      return res.status(404).json({ error: 'Không tìm thấy tệp tin yêu cầu.' });
    }

    return res.json({
      success: true,
      downloadUrl: `/api/storage/download/${encodeURIComponent(match.fileId)}`,
      expiresInSeconds: 3600,
      provider: 'server_fallback'
    });
  } catch (error: any) {
    console.error('[Signed Download URL Error]', error);
    return res.status(500).json({ error: 'Lỗi khi tạo liên kết tải tệp an toàn.' });
  }
});

// GET /api/storage/download/:fileId — Public-safe question/material images for <img>; private files strictly require auth
app.get('/api/storage/download/:fileId', async (req, res) => {
  try {
    const { fileId } = req.params;
    const registry = loadRegistry();
    const record = registry.find(r => r.fileId === fileId);

    const rawQueryPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';

    const supabaseObjectPath = normalizeObjectPath(
      record?.objectPath || rawQueryPath
    );

    if (!supabaseObjectPath || isPathTraversalAttempt(supabaseObjectPath)) {
      return res.status(404).send('Không tìm thấy tệp tin yêu cầu.');
    }

    // Only question illustrations and learning-material images may be served without an Authorization header (for <img> tags)
    if (!isPublicSafeImageObjectPath(supabaseObjectPath)) {
      const caller = await authenticateRequest(req);
      const decision = authorizeStorageDownload({ caller, objectPath: supabaseObjectPath });
      if (!decision.allowed) {
        return res.status(decision.statusCode).json({ error: decision.error });
      }
    }

    if (supabaseAdmin && supabaseObjectPath) {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(supabaseObjectPath, 3600);
      if (!error && data?.signedUrl) {
        return res.redirect(data.signedUrl);
      }
    }

    if (record?.localFilePath && fs.existsSync(record.localFilePath)) {
      const resolvedRoot = path.resolve(UPLOADS_ROOT);
      const resolvedFile = path.resolve(record.localFilePath);
      if (resolvedFile.startsWith(resolvedRoot + path.sep)) {
        return res.sendFile(resolvedFile);
      }
    }

    return res.status(404).send('Không tìm thấy tệp tin yêu cầu.');
  } catch (err: any) {
    return res.status(500).send('Lỗi khi tải tệp tin.');
  }
});

// Delete file endpoint (Strictly authenticated & server-authorized)
app.post('/api/storage/delete-file', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const { objectPath, fileId, fileUrl } = req.body || {};

    let resolvedFileId = fileId;
    if (!resolvedFileId && typeof fileUrl === 'string') {
      const m = fileUrl.match(/\/api\/storage\/download\/([a-zA-Z0-9_-]+)/);
      if (m) resolvedFileId = m[1];
    }

    const registry = loadRegistry();
    const targetRecords = registry.filter(
      r =>
        (resolvedFileId && r.fileId === resolvedFileId) ||
        (objectPath && r.objectPath === objectPath) ||
        (fileUrl && r.downloadUrl === fileUrl)
    );

    const pathToAuthorize =
      normalizeObjectPath(objectPath || targetRecords[0]?.objectPath || '');
    const recordOwner = targetRecords[0]?.uploadedBy || null;

    const decision = authorizeStorageDelete({
      caller,
      objectPath: pathToAuthorize,
      recordUploadedBy: recordOwner,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    const pathsToRemove = new Set<string>();
    if (pathToAuthorize) pathsToRemove.add(pathToAuthorize);
    targetRecords.forEach(r => {
      if (r.objectPath && !r.objectPath.startsWith('private/')) {
        pathsToRemove.add(r.objectPath);
      }
    });

    if (supabaseAdmin && pathsToRemove.size > 0) {
      await supabaseAdmin.storage.from(SUPABASE_BUCKET).remove(Array.from(pathsToRemove)).catch(e => {
        console.warn('[Supabase Delete Warning]', e);
      });
    }

    for (const rec of targetRecords) {
      if (rec.localFilePath && fs.existsSync(rec.localFilePath)) {
        try {
          fs.unlinkSync(rec.localFilePath);
        } catch (uErr) {
          console.warn('[Local File Unlink Warning]', uErr);
        }
      }
    }

    const updated = registry.map(r => {
      if (
        (resolvedFileId && r.fileId === resolvedFileId) ||
        (objectPath && r.objectPath === objectPath) ||
        (fileUrl && r.downloadUrl === fileUrl)
      ) {
        return { ...r, status: 'deleted' as const };
      }
      return r;
    });
    saveRegistry(updated);

    return res.json({
      success: true,
      deletedCount: targetRecords.length || (pathToAuthorize ? 1 : 0),
      message: 'Đã xóa tệp thành công.'
    });
  } catch (error: any) {
    console.error('[Delete File Error]', error);
    return res.status(500).json({ error: 'Lỗi khi xóa tệp.' });
  }
});

// Legacy Upload Endpoint (Strictly requires auth & role enforcement)
app.post('/api/storage/upload', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      fileData,
      fileName,
      fileType,
      folder = 'attachments',
      assignmentId
    } = req.body;

    if (!fileData || !fileName) {
      return res.status(400).json({ error: 'Dữ liệu tệp không hợp lệ.' });
    }

    const uploaderId = caller.uid;
    const effectiveRole: 'teacher' | 'student' =
      caller.role === 'teacher' || caller.role === 'admin' ? 'teacher' : 'student';

    if (effectiveRole === 'student' && folder !== 'submissions') {
      return res.status(403).json({ error: 'Học sinh chỉ được phép tải lên bài nộp.' });
    }

    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const ALLOWED_EXTS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'jpg', 'jpeg', 'png', 'svg', 'webp', 'gif', 'tex', 'latex', 'txt', 'zip'];

    if (!ALLOWED_EXTS.includes(ext)) {
      return res.status(400).json({ error: `Định dạng tệp .${ext} không được hỗ trợ.` });
    }

    let rawBase64 = fileData;
    if (fileData.includes(',')) rawBase64 = fileData.split(',')[1];
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length > 25 * 1024 * 1024) {
      return res.status(400).json({ error: 'Dung lượng tệp vượt quá giới hạn 25MB.' });
    }

    const safeFolder = ['attachments', 'submissions', 'documents'].includes(folder) ? folder : 'attachments';
    const safeUploader = uploaderId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetDir = path.join(UPLOADS_ROOT, safeFolder, safeUploader);
    fs.mkdirSync(targetDir, { recursive: true });

    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '_');
    const timestamp = Date.now();
    const fileId = `file_${timestamp}_${Math.random().toString(36).substring(2, 8)}`;
    const savedFileName = `${timestamp}_${sanitizedName}`;
    const destinationPath = path.resolve(targetDir, savedFileName);
    if (!destinationPath.startsWith(path.resolve(targetDir) + path.sep)) {
      return res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
    }

    fs.writeFileSync(destinationPath, buffer);

    const fileUrl = `/api/storage/download/${fileId}`;
    const storagePath = `homework/${safeFolder}/${safeUploader}/${savedFileName}`;
    const mimeType = fileType || (ext === 'pdf' ? 'application/pdf' : 'application/octet-stream');

    // Also register metadata
    const records = loadRegistry().filter(r => r.fileId !== fileId);
    records.push({
      fileId,
      originalName: fileName,
      storageProvider: 'server',
      bucketName: SUPABASE_BUCKET,
      objectPath: storagePath,
      mimeType,
      fileSize: buffer.length,
      uploadedBy: uploaderId,
      uploadedByRole: effectiveRole,
      assignmentId,
      createdAt: new Date().toISOString(),
      status: 'verified',
      localFilePath: destinationPath,
      downloadUrl: fileUrl
    });
    saveRegistry(records);

    return res.json({
      success: true,
      fileId,
      fileUrl,
      storagePath,
      name: fileName,
      size: buffer.length,
      type: mimeType,
      uploadedAt: new Date().toISOString(),
      assignmentId
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi máy chủ khi lưu tệp.', details: error.message });
  }
});

// ============================================================
// TASK 1: AUTHORITATIVE HOMEWORK SUBMISSION ENDPOINTS
// ============================================================

app.post('/api/homework/submit', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      assignmentId,
      assignmentTitle,
      studentId: bodyStudentId,
      studentName,
      classId,
      teacherId,
      content,
      attachments = [],
      isLate = false,
      submittedAt
    } = req.body;

    const isStaff = caller.role === 'teacher' || caller.role === 'admin';
    const studentId = isStaff && bodyStudentId ? String(bodyStudentId) : caller.uid;
    const studentUid = caller.uid;
    const userId = caller.uid;
    const studentEmail = caller.email || '';

    if (!assignmentId || !studentId) {
      return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: assignmentId hoặc studentId.' });
    }

    if (!content?.trim() && (!Array.isArray(attachments) || attachments.length === 0)) {
      return res.status(400).json({ error: 'Vui lòng nhập câu trả lời hoặc đính kèm tệp bài làm.' });
    }

    // Verify attachments in Supabase Storage or server storage
    const verifiedAttachments: any[] = [];
    if (Array.isArray(attachments) && attachments.length > 0) {
      for (const att of attachments) {
        if (!att || !att.name) continue;

        // If Supabase is configured and storagePath is present, verify file exists in private bucket
        if (supabaseAdmin && att.storagePath) {
          try {
            const { data, error } = await supabaseAdmin.storage
              .from(SUPABASE_BUCKET)
              .createSignedUrl(att.storagePath, 3600);
            if (error || !data?.signedUrl) {
              console.warn('[Homework Submit Storage Check] Notice for attachment:', att.storagePath, error?.message);
            }
          } catch (storageCheckErr) {
            console.warn('[Homework Submit Storage Check Exception]', storageCheckErr);
          }
        }

        verifiedAttachments.push({
          name: att.name,
          url: att.url || (att.fileId ? `/api/storage/download/${att.fileId}` : ''),
          size: Number(att.size) || 0,
          type: att.type || 'application/octet-stream',
          fileId: att.fileId || `file_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          storagePath: att.storagePath || ''
        });
      }
    }

    const subId = `subm_${assignmentId}_${studentId}`;
    const now = new Date().toISOString();
    const submissionTime = submittedAt || now;

    const newSubmission = {
      id: subId,
      assignmentId,
      assignmentTitle: assignmentTitle || 'Bài tập về nhà',
      studentId,
      studentUid: studentUid || caller?.uid || studentId,
      userId: userId || caller?.uid || studentId,
      studentEmail: studentEmail || caller?.email || '',
      studentName: studentName || caller?.displayName || 'Học sinh',
      classId: classId || '',
      teacherId: teacherId || 'teacher_assigned',
      content: (content || '').trim(),
      attachments: verifiedAttachments,
      status: 'submitted' as const,
      isLate: Boolean(isLate),
      submittedAt: submissionTime,
      createdAt: now,
      updatedAt: now
    };

    // Idempotent persistence in server submissions registry
    const registry = loadSubmissionsRegistry();
    const existingIdx = registry.findIndex(s => s.id === subId);
    if (existingIdx >= 0) {
      registry[existingIdx] = { ...registry[existingIdx], ...newSubmission, updatedAt: now };
    } else {
      registry.push(newSubmission);
    }
    saveSubmissionsRegistry(registry);

    console.log(`[Authoritative Homework Submission] ${subId} submitted by ${newSubmission.studentName} (${studentId}) with ${verifiedAttachments.length} files.`);

    return res.json({
      success: true,
      message: 'Đã nộp bài tập về nhà thành công!',
      submission: newSubmission
    });
  } catch (error: any) {
    console.error('[Homework Submit API Error]', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi nộp bài tập.', details: error.message });
  }
});

app.post('/api/homework/grade', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { submissionId, grade, feedback, gradedAt } = req.body;
    if (!submissionId) {
      return res.status(400).json({ error: 'Thiếu submissionId.' });
    }
    const now = new Date().toISOString();
    const registry = loadSubmissionsRegistry();
    const idx = registry.findIndex(s => s.id === submissionId);
    if (idx >= 0) {
      if (
        caller.role !== 'admin' &&
        registry[idx].teacherId &&
        registry[idx].teacherId !== 'teacher_assigned' &&
        registry[idx].teacherId !== caller.uid
      ) {
        return res.status(403).json({ error: 'Bạn chỉ có quyền chấm bài tập thuộc lớp của mình.' });
      }
      registry[idx] = {
        ...registry[idx],
        grade: Number(grade),
        feedback: feedback || '',
        status: 'graded',
        gradedAt: gradedAt || now,
        updatedAt: now
      };
      saveSubmissionsRegistry(registry);
    }
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi lưu điểm bài tập.' });
  }
});

app.get('/api/homework/submissions', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const { assignmentId, studentId } = req.query;
    let list = loadSubmissionsRegistry();

    // Enforce strict tenant/student scoping
    if (caller.role === 'student') {
      list = list.filter(
        (s: any) =>
          s.studentId === caller.uid ||
          s.userId === caller.uid ||
          s.studentUid === caller.uid
      );
    } else if (caller.role === 'teacher') {
      list = list.filter(
        (s: any) => !s.teacherId || s.teacherId === caller.uid || s.teacherId === 'teacher_assigned'
      );
    }

    if (assignmentId) list = list.filter(s => s.assignmentId === assignmentId);
    if (studentId && caller.role !== 'student') {
      const target = String(studentId).trim();
      list = list.filter(
        (s: any) =>
          s.studentId === target ||
          s.userId === target ||
          s.studentUid === target
      );
    }

    return res.json({
      success: true,
      submissions: list.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi tải danh sách bài nộp.' });
  }
});

// ============================================================
// PROTECTED EXAM ANSWER KEY REGISTRY & AUTHORITATIVE GRADING
// ============================================================

const EXAM_ANSWER_KEYS_FILE = path.join(UPLOADS_ROOT, 'exam_answer_keys_registry.json');

function loadExamAnswerKeysRegistry(): Record<string, ProtectedExamAnswerKeyDocument> {
  try {
    if (fs.existsSync(EXAM_ANSWER_KEYS_FILE)) {
      const raw = fs.readFileSync(EXAM_ANSWER_KEYS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[ExamAnswerKeys] Failed to read registry:', err);
  }
  return {};
}

function saveExamAnswerKeysRegistry(registry: Record<string, ProtectedExamAnswerKeyDocument>): void {
  try {
    fs.writeFileSync(EXAM_ANSWER_KEYS_FILE, JSON.stringify(registry, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ExamAnswerKeys] Failed to write registry:', err);
  }
}

function getDurableAnswerKeyStoragePath(examId: string): string {
  const safeId = String(examId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return `private/exam-answer-keys/${safeId}.json`;
}

const examAnswerKeyReadCache = new Map<string, { keyDoc: ProtectedExamAnswerKeyDocument; expiresAt: number }>();
const ANSWER_KEY_CACHE_TTL_MS = 5000;

function invalidateAnswerKeyCache(examId?: string): void {
  if (examId) {
    examAnswerKeyReadCache.delete(examId);
  } else {
    examAnswerKeyReadCache.clear();
  }
}

async function persistAnswerKeyToDurableStorage(
  examId: string,
  keyDoc: ProtectedExamAnswerKeyDocument
): Promise<{ persisted: boolean; backend?: 'supabase' | 'firestore' | 'supabase+firestore'; error?: string }> {
  if (!examId) {
    return { persisted: false, error: 'Missing examId' };
  }
  const hasSupabase = Boolean(supabaseAdmin);
  const hasFirestore = isServerFirestoreAdminConfigured();
  if (!hasSupabase && !hasFirestore) {
    return { persisted: false, error: 'No durable answer-key backend configured' };
  }

  let supabasePersisted = false;
  let firestorePersisted = false;
  let lastError = '';

  if (supabaseAdmin) {
    try {
      const objectPath = getDurableAnswerKeyStoragePath(examId);
      const payload = Buffer.from(JSON.stringify(keyDoc), 'utf-8');
      const { error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .upload(objectPath, payload, {
          contentType: 'application/json',
          upsert: true,
        });
      if (error) {
        lastError = error.message || 'Supabase upload failed';
        console.warn('[ExamAnswerKeys] Durable Supabase upload warning:', error.message);
      } else {
        supabasePersisted = true;
      }
    } catch (err: any) {
      lastError = err?.message || 'Supabase upload exception';
      console.warn('[ExamAnswerKeys] Durable Supabase upload exception:', err?.message || err);
    }
  }

  if (hasFirestore) {
    try {
      const fsRes = await adminUpsertFirestoreDocument(
        'exam_answer_keys',
        examId,
        keyDoc as unknown as Record<string, unknown>
      );
      if (fsRes.persisted) {
        firestorePersisted = true;
      } else if (fsRes.error) {
        lastError = fsRes.error;
      }
    } catch (err: any) {
      lastError = err?.message || 'Firestore answer-key upsert exception';
    }
  }

  if (!supabasePersisted && !firestorePersisted) {
    return { persisted: false, error: lastError || 'Durable answer-key persistence failed' };
  }

  const backend =
    supabasePersisted && firestorePersisted
      ? 'supabase+firestore'
      : supabasePersisted
      ? 'supabase'
      : 'firestore';
  return { persisted: true, backend };
}

async function loadProtectedAnswerKeyDurable(
  examId: string,
  options?: { forceRefresh?: boolean }
): Promise<ProtectedExamAnswerKeyDocument | null> {
  if (!examId) return null;
  const forceRefresh = Boolean(options?.forceRefresh);
  const hasDurableBackend = Boolean(supabaseAdmin) || isServerFirestoreAdminConfigured();

  // Short-TTL in-memory cache ensures multi-instance teacher edits propagate quickly without stale /tmp keys
  if (!forceRefresh) {
    const cached = examAnswerKeyReadCache.get(examId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.keyDoc;
    }
  }

  if (supabaseAdmin) {
    try {
      const objectPath = getDurableAnswerKeyStoragePath(examId);
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .download(objectPath);
      if (!error && data) {
        const text = await data.text();
        const parsed = JSON.parse(text) as ProtectedExamAnswerKeyDocument;
        if (parsed && parsed.entries) {
          examAnswerKeyReadCache.set(examId, {
            keyDoc: parsed,
            expiresAt: Date.now() + ANSWER_KEY_CACHE_TTL_MS,
          });
          const registry = loadExamAnswerKeysRegistry();
          registry[examId] = parsed;
          saveExamAnswerKeysRegistry(registry);
          return parsed;
        }
      }
    } catch (err: any) {
      console.warn('[ExamAnswerKeys] Durable Supabase download warning:', err?.message || err);
    }
  }

  // Authoritative Firestore Admin fallback when service account is configured
  if (isServerFirestoreAdminConfigured()) {
    const fsKeyDoc = await adminGetFirestoreDocument('exam_answer_keys', examId);
    if (fsKeyDoc && fsKeyDoc.entries && typeof fsKeyDoc.entries === 'object') {
      const parsed = fsKeyDoc as unknown as ProtectedExamAnswerKeyDocument;
      examAnswerKeyReadCache.set(examId, {
        keyDoc: parsed,
        expiresAt: Date.now() + ANSWER_KEY_CACHE_TTL_MS,
      });
      const registry = loadExamAnswerKeysRegistry();
      registry[examId] = parsed;
      saveExamAnswerKeysRegistry(registry);
      return parsed;
    }
  }

  // Fallback to local registry (primary store in local non-Supabase dev; last-resort fallback if durable fetch failed)
  const registry = loadExamAnswerKeysRegistry();
  if (registry[examId]) {
    if (!hasDurableBackend) {
      examAnswerKeyReadCache.set(examId, {
        keyDoc: registry[examId],
        expiresAt: Date.now() + ANSWER_KEY_CACHE_TTL_MS,
      });
    }
    return registry[examId];
  }

  return null;
}

app.post('/api/exams/register-answer-key', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { examId, keyDoc } = req.body as {
      examId?: string;
      keyDoc?: ProtectedExamAnswerKeyDocument;
    };

    const resolvedExamId = examId || keyDoc?.examId;
    if (!resolvedExamId || !keyDoc || typeof keyDoc !== 'object') {
      return res.status(400).json({ error: 'Thiếu examId hoặc dữ liệu đáp án (keyDoc).' });
    }

    // Enforce exam ownership against authoritative Firestore exam document
    const authExamMeta = await fetchAuthoritativeExamMetadata(resolvedExamId, req.headers.authorization);
    const existingKey = await loadProtectedAnswerKeyDurable(resolvedExamId, { forceRefresh: true });
    const examOwnerTeacherId = authExamMeta?.teacherId || (existingKey as any)?.teacherId || null;

    const decision = authorizeAnswerKeyAccess({
      caller,
      examTeacherId: examOwnerTeacherId,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    const normalizedKeyDoc: ProtectedExamAnswerKeyDocument & { teacherId?: string } = {
      ...keyDoc,
      examId: resolvedExamId,
      teacherId: examOwnerTeacherId || caller.uid,
      updatedAt: new Date().toISOString(),
    };

    const hasDurableBackend = Boolean(supabaseAdmin) || isServerFirestoreAdminConfigured();
    const durableRes = await persistAnswerKeyToDurableStorage(resolvedExamId, normalizedKeyDoc);
    if ((hasDurableBackend || IS_VERCEL) && !durableRes.persisted) {
      console.error(
        `[Protected Answer Key Persist Failed] Exam ${resolvedExamId} by ${caller.uid}: ${durableRes.error}`
      );
      return res.status(503).json({
        success: false,
        persisted: false,
        reasonCode: 'ANSWER_KEY_PERSISTENCE_FAILED',
        error: 'Không thể lưu bảng đáp án lên kho lưu trữ bảo mật của máy chủ. Vui lòng thử lại.',
      });
    }

    invalidateAnswerKeyCache(resolvedExamId);
    examAnswerKeyReadCache.set(resolvedExamId, {
      keyDoc: normalizedKeyDoc,
      expiresAt: Date.now() + ANSWER_KEY_CACHE_TTL_MS,
    });
    const registry = loadExamAnswerKeysRegistry();
    registry[resolvedExamId] = normalizedKeyDoc;
    saveExamAnswerKeysRegistry(registry);

    console.log(
      `[Protected Answer Key Saved] Exam ${resolvedExamId} (${Object.keys(keyDoc.entries || {}).length} keys) by ${caller.uid} backend=${durableRes.backend || 'local'}`
    );

    return res.json({
      success: true,
      persisted: true,
      persistenceBackend: durableRes.backend || 'local',
      examId: resolvedExamId,
    });
  } catch (error: any) {
    console.error('[Register Answer Key Error]', error);
    return res.status(500).json({ error: 'Lỗi khi lưu bảng đáp án bảo mật.' });
  }
});

app.get('/api/exams/:examId/answer-key', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { examId } = req.params;
    const authExamMeta = await fetchAuthoritativeExamMetadata(examId, req.headers.authorization);
    const keyDoc = await loadProtectedAnswerKeyDurable(examId, { forceRefresh: true });
    const examOwnerTeacherId = authExamMeta?.teacherId || (keyDoc as any)?.teacherId || null;

    const decision = authorizeAnswerKeyAccess({
      caller,
      examTeacherId: examOwnerTeacherId,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    return res.json({
      success: true,
      keyDoc,
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi tải bảng đáp án.' });
  }
});

// Atomic in-flight mutex per (examId, studentIdentity) to prevent duplicate retakes on concurrent requests
const attemptOperationLocks = new Map<string, Promise<any>>();

async function withAttemptOperationLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
  const previous = attemptOperationLocks.get(lockKey) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>(resolve => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  attemptOperationLocks.set(lockKey, chained);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (attemptOperationLocks.get(lockKey) === chained) {
      attemptOperationLocks.delete(lockKey);
    }
  }
}

function attemptBelongsToStudent(attempt: any, studentId: string, studentUid?: string): boolean {
  if (!attempt) return false;
  const ids = new Set([studentId, studentUid].filter(Boolean));
  if (ids.size === 0) return false;
  return (
    (attempt.studentId && ids.has(String(attempt.studentId))) ||
    (attempt.studentUid && ids.has(String(attempt.studentUid))) ||
    (attempt.userId && ids.has(String(attempt.userId)))
  );
}

// --- AUTHORITATIVE EXAM ATTEMPTS DURABLE STORE (SUPABASE PRIVATE STORAGE) ---
const SUPABASE_ATTEMPTS_PREFIX = 'private/exam-attempts';
const examAttemptsReadCache = new Map<string, { attempts: AuthoritativeAttemptRecord[]; expiresAt: number }>();
const ATTEMPT_CACHE_TTL_MS = 5000;

function invalidateExamAttemptsCache(examId?: string) {
  if (examId) {
    examAttemptsReadCache.delete(examId);
  }
  examAttemptsReadCache.delete('__ALL__');
}

async function saveAuthoritativeAttemptToSupabase(
  objectPath: string,
  payload: AuthoritativeAttemptRecord
): Promise<{ persisted: boolean; error?: string }> {
  if (!supabaseAdmin) {
    return { persisted: false, error: 'Supabase admin client is not configured' };
  }
  try {
    const buffer = Buffer.from(JSON.stringify(payload), 'utf-8');
    const { error } = await supabaseAdmin.storage
      .from(SUPABASE_BUCKET)
      .upload(objectPath, buffer, {
        contentType: 'application/json',
        upsert: true,
      });
    if (error) {
      return { persisted: false, error: 'Supabase Storage upload failed' };
    }
    invalidateExamAttemptsCache(payload.examId);
    return { persisted: true };
  } catch {
    return { persisted: false, error: 'Supabase Storage exception' };
  }
}

async function loadAuthoritativeAttemptFromSupabase(
  examId: string,
  attemptId: string
): Promise<AuthoritativeAttemptRecord | null> {
  if (!supabaseAdmin || !examId || !attemptId) return null;
  const objectPath = getSupabaseAttemptObjectPath(examId, attemptId);
  if (!objectPath) return null;
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(SUPABASE_BUCKET)
      .download(objectPath);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text) as AuthoritativeAttemptRecord;
    return parsed && parsed.id ? parsed : null;
  } catch {
    return null;
  }
}

async function listAuthoritativeAttemptsForExamFromSupabase(
  examId: string,
  options?: { bypassCache?: boolean }
): Promise<AuthoritativeAttemptRecord[]> {
  if (!supabaseAdmin || !examId || !/^[a-zA-Z0-9_-]{2,128}$/.test(examId)) return [];
  if (!options?.bypassCache) {
    const cached = examAttemptsReadCache.get(examId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.attempts;
    }
  }
  try {
    const folderPath = `${SUPABASE_ATTEMPTS_PREFIX}/${examId}`;
    const { data: items, error } = await supabaseAdmin.storage
      .from(SUPABASE_BUCKET)
      .list(folderPath, { limit: 1000 });
    if (error || !Array.isArray(items) || items.length === 0) {
      examAttemptsReadCache.set(examId, { attempts: [], expiresAt: Date.now() + ATTEMPT_CACHE_TTL_MS });
      return [];
    }
    const jsonFiles = items.filter((item: any) => item?.name && item.name.endsWith('.json'));
    const loaded: AuthoritativeAttemptRecord[] = [];
    const batchSize = 10;
    for (let i = 0; i < jsonFiles.length; i += batchSize) {
      const batch = jsonFiles.slice(i, i + batchSize);
      const settled = await Promise.all(
        batch.map(async (f: any) => {
          try {
            const { data, error: dlErr } = await supabaseAdmin.storage
              .from(SUPABASE_BUCKET)
              .download(`${folderPath}/${f.name}`);
            if (dlErr || !data) return null;
            const parsed = JSON.parse(await data.text()) as AuthoritativeAttemptRecord;
            return parsed && parsed.id ? parsed : null;
          } catch {
            return null;
          }
        })
      );
      for (const rec of settled) {
        if (rec) loaded.push(rec);
      }
    }
    examAttemptsReadCache.set(examId, { attempts: loaded, expiresAt: Date.now() + ATTEMPT_CACHE_TTL_MS });
    return loaded;
  } catch {
    return [];
  }
}

async function listAllAuthoritativeAttemptsFromSupabase(): Promise<AuthoritativeAttemptRecord[]> {
  if (!supabaseAdmin) return [];
  const cached = examAttemptsReadCache.get('__ALL__');
  if (cached && cached.expiresAt > Date.now()) {
    return cached.attempts;
  }
  try {
    const { data: folders, error } = await supabaseAdmin.storage
      .from(SUPABASE_BUCKET)
      .list(SUPABASE_ATTEMPTS_PREFIX, { limit: 500 });
    if (error || !Array.isArray(folders) || folders.length === 0) {
      return [];
    }
    const examIds = folders
      .map((f: any) => String(f?.name || '').trim())
      .filter((name: string) => name && !name.endsWith('.json') && /^[a-zA-Z0-9_-]{2,128}$/.test(name));

    const allAttempts: AuthoritativeAttemptRecord[] = [];
    for (const exId of examIds) {
      const perExam = await listAuthoritativeAttemptsForExamFromSupabase(exId);
      allAttempts.push(...perExam);
    }
    examAttemptsReadCache.set('__ALL__', { attempts: allAttempts, expiresAt: Date.now() + ATTEMPT_CACHE_TTL_MS });
    return allAttempts;
  } catch {
    return [];
  }
}

async function findAuthoritativeAttemptById(
  attemptId: string,
  examIdHint?: string
): Promise<AuthoritativeAttemptRecord | null> {
  if (!isValidAttemptIdFormat(attemptId)) return null;
  if (examIdHint) {
    const direct = await loadAuthoritativeAttemptFromSupabase(examIdHint, attemptId);
    if (direct) return direct;
  }
  const localHit = loadAttemptsRegistry().find((a: any) => a?.id === attemptId);
  if (localHit?.examId) {
    const fromSupa = await loadAuthoritativeAttemptFromSupabase(localHit.examId, attemptId);
    if (fromSupa) return fromSupa;
    return localHit;
  }
  const allSupa = await listAllAuthoritativeAttemptsFromSupabase();
  return allSupa.find((a) => a.id === attemptId) || null;
}

// Authoritative Start / Retake Exam Attempt endpoint (Strictly authenticated)
async function handleStartExamAttempt(req: express.Request, res: express.Response) {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      examId: bodyExamId,
      studentId,
      studentUid,
      studentName,
      classId,
      className,
      mode = 'resume_or_start',
      examSnapshot,
      knownAttempts = [],
    } = req.body || {};

    const resolvedExamId = String(req.params.examId || bodyExamId || examSnapshot?.id || '').trim();
    if (!resolvedExamId || !examSnapshot || typeof examSnapshot !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Thiếu thông tin kỳ thi (examId hoặc examSnapshot).',
        reasonCode: 'INVALID_EXAM',
      });
    }

    const isCallerStaff = caller.role === 'teacher' || caller.role === 'admin';
    const requestedStudentId = String(studentId || caller.uid).trim();
    const requestedStudentUid = String(studentUid || caller.uid).trim();

    if (!isCallerStaff) {
      const matchesCaller =
        requestedStudentUid === caller.uid &&
        requestedStudentId === caller.uid;
      if (!matchesCaller) {
        return res.status(403).json({
          success: false,
          error: 'Truy cập bị từ chối: Bạn chỉ có thể bắt đầu bài thi cho chính tài khoản của mình.',
        });
      }
    }

    // Fetch authoritative exam settings from Firestore so students cannot spoof maxAttempts/deadline/status
    const authoritativeMeta = await fetchAuthoritativeExamMetadata(resolvedExamId, req.headers.authorization);
    const effectiveExamSnapshot = authoritativeMeta
      ? { ...examSnapshot, ...authoritativeMeta, id: resolvedExamId }
      : { ...examSnapshot, id: resolvedExamId };

    const resolvedStudentId = isCallerStaff ? requestedStudentId : caller.uid;
    const resolvedStudentUid = isCallerStaff ? (requestedStudentUid || resolvedStudentId) : caller.uid;
    const lockKey = `${resolvedExamId}::${resolvedStudentUid || resolvedStudentId}`;

    const result = await withAttemptOperationLock(lockKey, async () => {
      const registry = loadAttemptsRegistry();
      const durableExamAttempts = await listAuthoritativeAttemptsForExamFromSupabase(resolvedExamId, {
        bypassCache: true,
      });

      // Gather authoritative server attempts for this student + exam (local registry + durable Supabase store)
      const serverStudentAttempts = mergeAuthoritativeAttempts(
        registry.filter(
          (a: any) =>
            a &&
            a.examId === resolvedExamId &&
            attemptBelongsToStudent(a, resolvedStudentId, resolvedStudentUid)
        ),
        durableExamAttempts.filter(
          (a: any) =>
            a &&
            a.examId === resolvedExamId &&
            attemptBelongsToStudent(a, resolvedStudentId, resolvedStudentUid)
        )
      );

      // Merge any Firestore-known attempts belonging strictly to this same exam & student
      const validKnownAttempts = Array.isArray(knownAttempts)
        ? knownAttempts.filter(
            (a: any) =>
              a &&
              a.id &&
              a.examId === resolvedExamId &&
              attemptBelongsToStudent(a, resolvedStudentId, resolvedStudentUid)
          )
        : [];

      const mergedStudentAttempts = normalizeAttemptsOrder(
        mergeAuthoritativeAttempts(validKnownAttempts, serverStudentAttempts)
      );

      const normalizedMode: 'resume_or_start' | 'retake' =
        mode === 'retake' ? 'retake' : 'resume_or_start';

      const eligibility = evaluateAttemptStartEligibility(
        effectiveExamSnapshot,
        mergedStudentAttempts,
        { nowMs: Date.now(), mode: normalizedMode }
      );

      if (!eligibility.allowed) {
        return {
          statusCode: 403,
          body: {
            success: false,
            error: eligibility.reasonMessage || 'Không thể bắt đầu lượt làm bài mới.',
            reasonCode: eligibility.reasonCode,
            eligibility,
          },
        };
      }

      // If an in_progress attempt already exists, always resume it instead of creating a duplicate
      if (eligibility.action === 'resume' && eligibility.activeInProgressAttempt) {
        const activeAttempt = eligibility.activeInProgressAttempt;
        // Ensure server registry knows about this active attempt
        if (!registry.some((a: any) => a.id === activeAttempt.id)) {
          registry.push(activeAttempt);
          saveAttemptsRegistry(registry);
        }
        return {
          statusCode: 200,
          body: {
            success: true,
            reused: true,
            attempt: activeAttempt,
            eligibility,
          },
        };
      }

      // Create a brand-new, completely independent attempt record using authoritative exam config
      const now = new Date();
      const durationMinutes = Math.max(1, Number(effectiveExamSnapshot.durationMinutes) || 45);
      const effectiveDeadlineIso = computeEffectiveAttemptDeadlineIso(
        now.getTime(),
        durationMinutes,
        effectiveExamSnapshot
      );
      const attemptNumber = eligibility.nextAttemptNumber;
      const newAttemptId = generateUniqueAttemptId(
        resolvedExamId,
        resolvedStudentId,
        attemptNumber
      );

      const rawQuestions = Array.isArray(effectiveExamSnapshot.questions) ? effectiveExamSnapshot.questions : [];
      const orderedQuestions = buildGroupAwareQuestionOrder(
        rawQuestions,
        effectiveExamSnapshot.stimulusGroups,
        Boolean(effectiveExamSnapshot.shuffleQuestions)
      );
      const randomizedQuestionIds = orderedQuestions.map((q: any) => q.id);

      const randomizedOptionsMap: Record<string, string[]> = {};
      if (effectiveExamSnapshot.shuffleOptions) {
        rawQuestions.forEach((q: any) => {
          const qType = q.questionType || q.type;
          if (Array.isArray(q.options) && q.options.length > 0 && qType !== 'true_false') {
            randomizedOptionsMap[q.id] = [...q.options]
              .map((o: any) => o.id)
              .sort(() => 0.5 - Math.random());
          }
        });
      }

      const newAttempt = {
        id: newAttemptId,
        examId: resolvedExamId,
        examTitle: effectiveExamSnapshot.title || 'Kỳ thi trực tuyến',
        subjectName: effectiveExamSnapshot.subjectName || 'Môn học',
        examTemplateType: effectiveExamSnapshot.examTemplateType || effectiveExamSnapshot.templateType || 'custom',
        resultReleaseMode: effectiveExamSnapshot.resultReleaseMode || 'score_only',
        studentId: resolvedStudentId,
        studentUid: resolvedStudentUid,
        userId: resolvedStudentUid,
        studentName: studentName || caller?.displayName || 'Học sinh',
        classId: classId || effectiveExamSnapshot.classId || effectiveExamSnapshot.classIds?.[0] || '',
        className: className || effectiveExamSnapshot.classNames?.[0] || '',
        teacherId: effectiveExamSnapshot.teacherId || 'teacher_assigned',
        attemptNumber,
        startTime: now.toISOString(),
        deadline: effectiveDeadlineIso,
        status: 'in_progress',
        answers: {},
        randomizedQuestionIds,
        randomizedOptionsMap,
        focusLossCount: 0,
        lastSavedAt: now.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      // Append new attempt without ever modifying or deleting prior attempts
      registry.push(newAttempt);
      saveAttemptsRegistry(registry);

      console.log(
        `[Authoritative Attempt Created] Exam ${resolvedExamId} | Student ${resolvedStudentId} | Attempt #${attemptNumber} (${newAttemptId})`
      );

      return {
        statusCode: 200,
        body: {
          success: true,
          reused: false,
          attempt: newAttempt,
          eligibility,
        },
      };
    });

    return res.status(result.statusCode).json(result.body);
  } catch (error: any) {
    console.error('[Start Exam Attempt Error]', error);
    return res.status(500).json({
      success: false,
      error: 'Lỗi máy chủ khi khởi tạo lượt làm bài thi.',
      details: error.message,
    });
  }
}

app.post('/api/exams/attempts/start', handleStartExamAttempt);
app.post('/api/exams/:examId/attempts/start', handleStartExamAttempt);

app.post('/api/exams/finalize-attempt', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const {
      attemptId,
      examId,
      studentId,
      studentUid,
      studentName,
      classId,
      className,
      attemptNumber,
      startTime,
      completionTimeSeconds,
      answers = {},
      examSnapshot,
      reason = 'submitted',
    } = req.body;

    if (!attemptId) {
      return res.status(400).json({ error: 'Thiếu mã bài làm (attemptId is required).' });
    }

    const resolvedExamId = String(examId || examSnapshot?.id || '').trim();
    const isCallerStaff = caller.role === 'teacher' || caller.role === 'admin';
    const resolvedStudentId = isCallerStaff ? String(studentId || caller.uid).trim() : caller.uid;
    const resolvedStudentUid = isCallerStaff ? String(studentUid || resolvedStudentId).trim() : caller.uid;

    if (!isCallerStaff) {
      const requestedMatchesCaller =
        (!studentUid || studentUid === caller.uid) &&
        (!studentId || studentId === caller.uid);
      if (!requestedMatchesCaller) {
        return res.status(403).json({
          success: false,
          error: 'Truy cập bị từ chối: Bạn không có quyền nộp bài làm của học sinh khác.',
        });
      }
    }

    // Fetch authoritative exam config & durable attempt state from Firestore + Supabase (protects across serverless cold starts)
    const [authoritativeMeta, fsAttemptMeta, supaAttemptMeta] = await Promise.all([
      fetchAuthoritativeExamMetadata(resolvedExamId, req.headers.authorization),
      fetchAuthoritativeAttemptMetadata(String(attemptId), req.headers.authorization),
      resolvedExamId ? loadAuthoritativeAttemptFromSupabase(resolvedExamId, String(attemptId)) : Promise.resolve(null),
    ]);

    const durableExistingAttempt = supaAttemptMeta || fsAttemptMeta;

    const preCheck = authorizeAttemptFinalization({
      caller,
      attemptId: String(attemptId),
      requestedExamId: resolvedExamId,
      requestedStudentId: studentId ? String(studentId) : undefined,
      requestedStudentUid: studentUid ? String(studentUid) : undefined,
      existingAttempt: durableExistingAttempt,
    });
    if (!preCheck.allowed) {
      return res.status(preCheck.statusCode).json({
        success: false,
        error: preCheck.error,
        reasonCode: preCheck.isAlreadyFinalized ? 'ATTEMPT_ALREADY_FINALIZED' : 'ATTEMPT_FORBIDDEN',
      });
    }

    const effectiveExamConfig = authoritativeMeta
      ? { ...(examSnapshot || {}), ...authoritativeMeta, id: resolvedExamId }
      : { ...(examSnapshot || {}), id: resolvedExamId };

    const lockKey = `${resolvedExamId || 'exam'}::${resolvedStudentUid || resolvedStudentId}`;

    // Hold per-(examId, student) lock across the ENTIRE check -> grade -> durable persist -> registry update
    // to prevent TOCTOU race conditions on concurrent double-submits or retake-limit bypasses.
    const outcome = await withAttemptOperationLock(lockKey, async () => {
      const attemptsRegistry = loadAttemptsRegistry();
      const existing = attemptsRegistry.find(a => a.id === attemptId);

      // Ownership check against existing attempt record
      if (existing && caller && !isCallerStaff) {
        if (!attemptBelongsToStudent(existing, caller.uid, caller.uid)) {
          return {
            statusCode: 403,
            body: {
              success: false,
              error: 'Truy cập bị từ chối: Bài làm này thuộc về tài khoản học sinh khác.',
            },
          };
        }
      }

      if (existing && isCompletedAttemptStatus(existing.status)) {
        console.log(`[Exam Finalize Idempotency Hit] Attempt ${attemptId} is already finalized.`);
        return {
          statusCode: 200,
          body: {
            success: true,
            message: 'Bài thi đã được nộp thành công trước đó.',
            attempt: isCallerStaff ? existing : sanitizeAttemptForStudentView(existing),
            isIdempotent: true,
          },
        };
      }

      const now = new Date().toISOString();
      const nowMs = Date.now();

      // Server-authoritative Attempt Limit enforcement using BOTH durable Supabase store & local registry
      const durableExamAttempts = resolvedExamId
        ? await listAuthoritativeAttemptsForExamFromSupabase(resolvedExamId, { bypassCache: true })
        : [];
      const durableSameAttempt = durableExamAttempts.find((a) => a.id === attemptId);
      if (durableSameAttempt && isCompletedAttemptStatus(durableSameAttempt.status)) {
        return {
          statusCode: 409,
          body: {
            success: false,
            error: 'Lượt làm bài này đã được nộp và khóa điểm, không thể chỉnh sửa hoặc nộp lại.',
            reasonCode: 'ATTEMPT_ALREADY_FINALIZED',
          },
        };
      }

      const combinedStudentAttempts = mergeAuthoritativeAttempts(
        attemptsRegistry.filter(
          (a: any) =>
            a &&
            a.examId === resolvedExamId &&
            attemptBelongsToStudent(a, resolvedStudentId, resolvedStudentUid)
        ),
        durableExamAttempts.filter(
          (a: any) =>
            a &&
            a.examId === resolvedExamId &&
            attemptBelongsToStudent(a, resolvedStudentId, resolvedStudentUid)
        )
      );

      const limitConfig = normalizeMaxAttempts(effectiveExamConfig);
      const priorFinalizedAttempts = combinedStudentAttempts.filter(
        (a: any) => a.id !== attemptId && isCompletedAttemptStatus(a.status)
      );
      const priorFinalizedCount = priorFinalizedAttempts.length;

      if (!limitConfig.isUnlimited && resolvedExamId && priorFinalizedCount >= limitConfig.limitNumber) {
        return {
          statusCode: 403,
          body: {
            success: false,
            error: `Bạn đã hết lượt làm bài cho phép (${priorFinalizedCount}/${limitConfig.maxAttempts} lần).`,
            reasonCode: 'MAX_ATTEMPTS_REACHED',
          },
        };
      }

      const existingMeta = existing || durableExistingAttempt || null;
      const resolvedAttemptNumber =
        typeof existingMeta?.attemptNumber === 'number' && existingMeta.attemptNumber > 0
          ? existingMeta.attemptNumber
          : typeof attemptNumber === 'number' && attemptNumber > 0
          ? Math.floor(attemptNumber)
          : priorFinalizedCount + 1;

      // Server-authoritative Deadline & Late Submission enforcement (60s grace for auto-submit clock skew)
      let isLateSubmission = false;
      const configuredDeadline = effectiveExamConfig?.deadline || effectiveExamConfig?.endTime;
      if (configuredDeadline) {
        const deadlineMs = new Date(configuredDeadline).getTime();
        if (Number.isFinite(deadlineMs) && nowMs > deadlineMs + 60_000) {
          if (!effectiveExamConfig?.allowLateSubmission) {
            return {
              statusCode: 403,
              body: {
                success: false,
                error: 'Đã quá hạn nộp bài và giáo viên không cho phép nộp muộn.',
              },
            };
          }
          isLateSubmission = true;
        }
      }

      // Normalize incoming questions into canonical Examination format and STRIP any client-injected answer keys!
      const rawQuestions = Array.isArray(examSnapshot?.questions) ? examSnapshot.questions : [];
      const normalizedQuestions = rawQuestions.map((q: any, idx: number) => {
        const rawType = String(q.type || q.questionType || 'multiple_choice').toLowerCase();
        const mappedType =
          rawType === 'single_choice'
            ? 'multiple_choice'
            : rawType === 'numeric'
            ? 'short_answer'
            : rawType;
        return {
          ...q,
          id: q.id || q.questionId || `q_${idx + 1}`,
          questionId: q.questionId || q.id || `q_${idx + 1}`,
          order: q.order || idx + 1,
          type: mappedType,
          content: q.content || q.questionText || '',
          points: typeof q.points === 'number' && q.points > 0 ? q.points : 0.25,
          options: Array.isArray(q.options)
            ? q.options.map((o: any, oIdx: number) => ({
                id: o.id || `opt_${idx}_${oIdx}`,
                label: o.label || (mappedType === 'true_false' ? ['a', 'b', 'c', 'd'][oIdx] : ['A', 'B', 'C', 'D'][oIdx]),
                content: o.content ?? o.text ?? '',
              }))
            : undefined,
        };
      });

      const baseExam: any = stripAnswerKeysFromExamination({
        ...(effectiveExamConfig || {}),
        id: resolvedExamId,
        examTemplateType: effectiveExamConfig?.examTemplateType || effectiveExamConfig?.templateType || 'custom',
        resultReleaseMode: effectiveExamConfig?.resultReleaseMode || 'score_only',
        totalPoints: Number(effectiveExamConfig?.totalPoints) || 10,
        questions: normalizedQuestions,
      } as any);

      // Merge protected answer keys from durable storage (private Supabase Storage + TTL cache)
      const protectedKeyDoc = resolvedExamId
        ? await loadProtectedAnswerKeyDurable(resolvedExamId)
        : null;
      const examWithKeys = mergeAnswerKeysIntoExamination(baseExam, protectedKeyDoc);

      // Fail-safe: NEVER grade an exam as bogus 0/N if the authoritative answer key is missing on this instance
      if (!hasAuthoritativeAnswerKeys(examWithKeys)) {
        console.error(
          `[Exam Finalize Blocked] Missing authoritative answer keys for exam ${resolvedExamId} (attempt ${attemptId}). Refusing to persist 0-score.`
        );
        return {
          statusCode: 503,
          body: {
            success: false,
            error:
              'Bảng đáp án của đề thi chưa sẵn sàng trên máy chủ chấm bài. Vui lòng thử nộp lại sau giây lát hoặc báo giáo viên mở lại đề thi để đồng bộ đáp án.',
            reasonCode: 'ANSWER_KEY_UNAVAILABLE',
          },
        };
      }

      // Flatten answers map (handle both { [qId]: { answer: val } } and { [qId]: val })
      const flatAnswers: Record<string, any> = {};
      if (answers && typeof answers === 'object') {
        for (const [k, v] of Object.entries(answers)) {
          if (v && typeof v === 'object' && 'answer' in (v as any)) {
            flatAnswers[k] = (v as any).answer;
          } else {
            flatAnswers[k] = v;
          }
        }
      }

      const revealCorrectAnswers = false;
      const gradingOutput = gradeExaminationSubmission(examWithKeys, flatAnswers, {
        revealCorrectAnswers,
      });

      const finalScore = gradingOutput.totalScore;
      const maxPossibleScore = gradingOutput.maxScore;
      const percentage = gradingOutput.percentage;
      const configuredPassingScore =
        typeof effectiveExamConfig?.passingScore === 'number' && Number.isFinite(effectiveExamConfig.passingScore)
          ? effectiveExamConfig.passingScore
          : undefined;
      const passed =
        configuredPassingScore !== undefined
          ? finalScore >= configuredPassingScore
          : percentage >= 50;
      const hasEssayQuestions = gradingOutput.gradingPending;
      const finalStatus = reason === 'timeout' ? 'timeout' : (hasEssayQuestions ? 'submitted' : 'graded');

      const questionGradingResults = Object.values(gradingOutput.gradingResults).map((gr) => ({
        ...gr,
        questionType: examWithKeys.questions.find((q: any) => q.id === gr.questionId)?.type || 'multiple_choice',
        needsTeacherReview: gr.gradingStatus === 'pending_review',
      }));

      const resolvedStartTime = startTime || existingMeta?.startTime || existingMeta?.createdAt || now;
      const durationMinutes = Number(effectiveExamConfig?.durationMinutes) || 90;
      const maxDurationSec = Math.max(60, durationMinutes * 60);
      const rawDiffSec = Math.round((new Date(now).getTime() - new Date(resolvedStartTime).getTime()) / 1000);
      const resolvedCompletionSec =
        typeof completionTimeSeconds === 'number' && completionTimeSeconds > 0
          ? Math.min(maxDurationSec, Math.max(1, Math.round(completionTimeSeconds)))
          : Number.isFinite(rawDiffSec) && rawDiffSec > 0
          ? Math.min(maxDurationSec, rawDiffSec)
          : 60;

      const finalizedAttempt = {
        id: attemptId,
        examId: resolvedExamId,
        examTitle: effectiveExamConfig?.title || 'Kỳ thi trực tuyến',
        subjectName: effectiveExamConfig?.subjectName || 'Môn học',
        examTemplateType: examWithKeys.examTemplateType,
        resultReleaseMode: examWithKeys.resultReleaseMode,
        studentId: resolvedStudentId,
        studentUid: resolvedStudentUid,
        studentName: studentName || caller?.displayName || existing?.studentName || 'Học sinh',
        classId: classId || existing?.classId || effectiveExamConfig?.classId || effectiveExamConfig?.classIds?.[0] || '',
        className: className || existing?.className || effectiveExamConfig?.classNames?.[0] || '',
        teacherId:
          (effectiveExamConfig?.teacherId && effectiveExamConfig.teacherId !== 'teacher_assigned'
            ? effectiveExamConfig.teacherId
            : '') ||
          (durableExistingAttempt?.teacherId && durableExistingAttempt.teacherId !== 'teacher_assigned'
            ? durableExistingAttempt.teacherId
            : '') ||
          (existing?.teacherId && existing.teacherId !== 'teacher_assigned'
            ? existing.teacherId
            : '') ||
          'teacher_assigned',
        attemptNumber: resolvedAttemptNumber,
        randomizedQuestionIds: existing?.randomizedQuestionIds || [],
        randomizedOptionsMap: existing?.randomizedOptionsMap,
        deadline: existing?.deadline || now,
        answers: flatAnswers,
        status: finalStatus,
        startTime: resolvedStartTime,
        submitTime: now,
        submittedAt: now,
        isLate: isLateSubmission,
        completionTimeSeconds: resolvedCompletionSec,
        score: finalScore,
        totalScore: finalScore,
        maxScore: maxPossibleScore,
        percentage,
        passed,
        correctCount: gradingOutput.correctCount,
        wrongCount: gradingOutput.wrongCount,
        unansweredCount: gradingOutput.unansweredCount,
        mcqCorrectCount: gradingOutput.mcqCorrectCount,
        trueFalseCorrectStatementsCount: gradingOutput.trueFalseCorrectStatementsCount,
        shortAnswerCorrectCount: gradingOutput.shortAnswerCorrectCount,
        sectionScores: gradingOutput.sectionScores,
        gradingResults: gradingOutput.gradingResults,
        gradingCompletedAt: now,
        gradingPending: hasEssayQuestions,
        hasPendingEssayGrading: hasEssayQuestions,
        questionGradingResults,
        updatedAt: now,
        createdAt: existingMeta?.createdAt || resolvedStartTime,
        userId: resolvedStudentUid,
        serverPersisted: true,
      };

      // Fail-closed authoritative server-side persistence (Supabase Private Storage + optional Firebase Service Account; ZERO client-side score fallback)
      const persistDecision = await persistFinalizedAttemptUnified({
        examId: resolvedExamId,
        attemptId,
        finalizedAttempt,
        supabaseConfigured: Boolean(supabaseAdmin),
        persistToSupabase: saveAuthoritativeAttemptToSupabase,
        firestoreConfigured: isServerFirestoreAdminConfigured(),
        firestoreUpsertFn: adminUpsertFirestoreDocument,
      });
      if (!persistDecision.ok || !persistDecision.serverPersisted) {
        console.error(
          `[Exam Finalize Fail-Closed] Authoritative persistence refused for attempt ${attemptId}: ${persistDecision.reasonCode}`
        );
        return {
          statusCode: persistDecision.statusCode,
          body: {
            success: false,
            serverPersisted: false,
            reasonCode: persistDecision.reasonCode,
            error: persistDecision.error,
          },
        };
      }

      invalidateExamAttemptsCache(resolvedExamId);

      const persistedFinalAttempt = {
        ...finalizedAttempt,
        serverPersisted: true,
        persistenceBackend: persistDecision.persistenceBackend,
      };

      // Update server-side cache registry only after authoritative durable write succeeded
      const latestRegistry = loadAttemptsRegistry();
      const updatedAttempts = latestRegistry.filter(a => a.id !== attemptId);
      updatedAttempts.push(persistedFinalAttempt);
      saveAttemptsRegistry(updatedAttempts);

      console.log(`[Authoritative Exam Finalize] Attempt #${resolvedAttemptNumber} (${attemptId}) scored: ${finalScore}/${maxPossibleScore} (${percentage}%). Status: ${finalStatus}. Backend: ${persistDecision.persistenceBackend}`);

      return {
        statusCode: 200,
        body: {
          success: true,
          serverPersisted: true,
          persistenceBackend: persistDecision.persistenceBackend,
          message: hasEssayQuestions
            ? 'Đã nộp bài thi thành công! Điểm trắc nghiệm đã được ghi nhận, phần tự luận đang chờ giáo viên chấm.'
            : `Đã nộp bài thi thành công! Điểm số: ${finalScore}/${maxPossibleScore}`,
          attempt: isCallerStaff
            ? persistedFinalAttempt
            : sanitizeAttemptForStudentView(persistedFinalAttempt),
        },
      };
    });

    return res.status(outcome.statusCode).json(outcome.body);
  } catch (error: any) {
    console.error('[Exam Finalize Error]', error?.message || 'Unexpected error');
    return res.status(500).json({
      success: false,
      serverPersisted: false,
      reasonCode: 'SERVER_GRADING_INTERNAL_ERROR',
      error: 'Lỗi máy chủ khi hoàn thành bài thi. Bài làm của bạn vẫn được giữ nguyên — vui lòng thử nộp lại sau giây lát.',
    });
  }
});

// Authoritative Read APIs for Server-Persisted Exam Attempts (Strictly RBAC-filtered)
app.get('/api/exams/:examId/attempts', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const { examId } = req.params;
    if (!examId || !/^[a-zA-Z0-9_-]{2,128}$/.test(examId)) {
      return res.status(400).json({ error: 'Mã kỳ thi không hợp lệ.' });
    }

    const [supaAttempts, authExamMeta] = await Promise.all([
      listAuthoritativeAttemptsForExamFromSupabase(examId),
      caller.role === 'teacher'
        ? fetchAuthoritativeExamMetadata(examId, req.headers.authorization)
        : Promise.resolve(null),
    ]);

    const localAttempts = loadAttemptsRegistry().filter(
      (a: any) =>
        a &&
        a.examId === examId &&
        (a.serverPersisted === true || a.status === 'in_progress')
    );
    const merged = mergeAuthoritativeAttempts(localAttempts, supaAttempts);

    const ownedExamIds = new Set<string>();
    if (caller.role === 'teacher' && authExamMeta?.teacherId === caller.uid) {
      ownedExamIds.add(examId);
    }

    const visible = filterAttemptsForCaller(merged, caller, ownedExamIds);
    const isCallerStaff = caller.role === 'teacher' || caller.role === 'admin';
    return res.json({
      success: true,
      attempts: isCallerStaff ? visible : visible.map((a) => sanitizeAttemptForStudentView(a)),
    });
  } catch {
    return res.status(500).json({ error: 'Không thể tải danh sách bài thi từ máy chủ.' });
  }
});

app.get('/api/exam-attempts', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const examIdFilter = typeof req.query.examId === 'string' ? req.query.examId.trim() : '';
    const studentIdFilter = typeof req.query.studentId === 'string' ? req.query.studentId.trim() : '';

    const supaAttempts = examIdFilter
      ? await listAuthoritativeAttemptsForExamFromSupabase(examIdFilter)
      : await listAllAuthoritativeAttemptsFromSupabase();

    const localAttempts = loadAttemptsRegistry().filter(
      (a: any) =>
        a &&
        (a.serverPersisted === true || a.status === 'in_progress') &&
        (!examIdFilter || a.examId === examIdFilter)
    );
    const merged = mergeAuthoritativeAttempts(localAttempts, supaAttempts);

    const ownedExamIds = new Set<string>();
    if (caller.role === 'teacher') {
      const candidateExamIds = new Set<string>();
      if (examIdFilter) {
        candidateExamIds.add(examIdFilter);
      } else {
        for (const att of merged) {
          if (att?.examId && att.teacherId !== caller.uid) {
            candidateExamIds.add(att.examId);
          }
        }
      }
      const examIdsToVerify = Array.from(candidateExamIds).slice(0, 50);
      if (examIdsToVerify.length > 0) {
        const metaResults = await Promise.all(
          examIdsToVerify.map((exId) =>
            fetchAuthoritativeExamMetadata(exId, req.headers.authorization).catch(() => null)
          )
        );
        for (const meta of metaResults) {
          if (meta?.id && meta.teacherId === caller.uid) {
            ownedExamIds.add(meta.id);
          }
        }
      }
    }

    let visible = filterAttemptsForCaller(merged, caller, ownedExamIds);
    if (studentIdFilter && (caller.role === 'teacher' || caller.role === 'admin')) {
      visible = visible.filter(
        (a) =>
          a.studentId === studentIdFilter ||
          a.studentUid === studentIdFilter ||
          a.userId === studentIdFilter
      );
    }

    const isCallerStaff = caller.role === 'teacher' || caller.role === 'admin';
    return res.json({
      success: true,
      attempts: isCallerStaff ? visible : visible.map((a) => sanitizeAttemptForStudentView(a)),
    });
  } catch {
    return res.status(500).json({ error: 'Không thể tải lịch sử bài thi từ máy chủ.' });
  }
});

app.get('/api/exam-attempts/:attemptId', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const { attemptId } = req.params;
    if (!isValidAttemptIdFormat(attemptId)) {
      return res.status(400).json({ error: 'Mã lượt làm bài không hợp lệ.' });
    }
    const examIdHint = typeof req.query.examId === 'string' ? req.query.examId.trim() : undefined;
    const found = await findAuthoritativeAttemptById(attemptId, examIdHint);
    if (!found) {
      return res.status(404).json({ error: 'Không tìm thấy lượt làm bài trên máy chủ.' });
    }

    const ownedExamIds = new Set<string>();
    if (caller.role === 'teacher' && found.examId) {
      const authExamMeta = await fetchAuthoritativeExamMetadata(found.examId, req.headers.authorization);
      if (authExamMeta?.teacherId === caller.uid) {
        ownedExamIds.add(found.examId);
      }
    }

    const allowed = filterAttemptsForCaller([found], caller, ownedExamIds);
    if (allowed.length === 0) {
      return res.status(403).json({ error: 'Truy cập bị từ chối: Bạn không có quyền xem bài làm này.' });
    }

    const isCallerStaff = caller.role === 'teacher' || caller.role === 'admin';
    return res.json({
      success: true,
      attempt: isCallerStaff ? allowed[0] : sanitizeAttemptForStudentView(allowed[0]),
    });
  } catch {
    return res.status(500).json({ error: 'Không thể tải chi tiết lượt làm bài.' });
  }
});

// Teacher/Admin Manual Grading endpoint for essay & manually graded questions
app.post('/api/exam-attempts/:attemptId/grade', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { attemptId } = req.params;
    if (!isValidAttemptIdFormat(attemptId)) {
      return res.status(400).json({ error: 'Mã lượt làm bài không hợp lệ.' });
    }

    const { score, feedback = '', examId: bodyExamId } = req.body || {};
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 1000) {
      return res.status(400).json({ error: 'Điểm số không hợp lệ.' });
    }

    const examIdHint = typeof bodyExamId === 'string' ? bodyExamId.trim() : undefined;
    const [existingSupa, fsMeta] = await Promise.all([
      findAuthoritativeAttemptById(attemptId, examIdHint),
      fetchAuthoritativeAttemptMetadata(attemptId, req.headers.authorization),
    ]);

    const baseAttempt = existingSupa || (fsMeta ? { ...fsMeta } : null);
    const resolvedExamId = String(baseAttempt?.examId || examIdHint || '').trim();
    const authExamMeta = resolvedExamId
      ? await fetchAuthoritativeExamMetadata(resolvedExamId, req.headers.authorization)
      : null;

    const decision = authorizeTeacherManualGrade({
      caller,
      attemptTeacherId: (baseAttempt as any)?.teacherId || null,
      examTeacherId: authExamMeta?.teacherId || null,
    });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    if (!baseAttempt || !resolvedExamId) {
      return res.status(404).json({ error: 'Không tìm thấy bài làm để chấm điểm.' });
    }

    const now = new Date().toISOString();
    const maxScore = Number((baseAttempt as any).maxScore) || Number(authExamMeta?.totalPoints) || 10;
    const percentage = maxScore > 0 ? Math.round((numericScore / maxScore) * 100) : 0;
    const configuredPassingScore =
      typeof authExamMeta?.passingScore === 'number' && Number.isFinite(authExamMeta.passingScore)
        ? authExamMeta.passingScore
        : undefined;
    const passed =
      configuredPassingScore !== undefined
        ? numericScore >= configuredPassingScore
        : percentage >= 50;
    const existingTeacherId =
      (baseAttempt as any).teacherId && (baseAttempt as any).teacherId !== 'teacher_assigned'
        ? (baseAttempt as any).teacherId
        : '';

    const gradedAttempt: AuthoritativeAttemptRecord = {
      ...baseAttempt,
      id: attemptId,
      examId: resolvedExamId,
      teacherId: authExamMeta?.teacherId || existingTeacherId || caller.uid,
      score: numericScore,
      totalScore: numericScore,
      maxScore,
      percentage,
      passed,
      status: 'graded',
      gradingPending: false,
      hasPendingEssayGrading: false,
      feedback: String(feedback || ''),
      gradedAt: now,
      gradedBy: caller.uid,
      updatedAt: now,
      serverPersisted: true,
    };

    const persistDecision = await persistFinalizedAttemptUnified({
      examId: resolvedExamId,
      attemptId,
      finalizedAttempt: gradedAttempt,
      supabaseConfigured: Boolean(supabaseAdmin),
      persistToSupabase: saveAuthoritativeAttemptToSupabase,
      firestoreConfigured: isServerFirestoreAdminConfigured(),
      firestoreUpsertFn: adminUpsertFirestoreDocument,
    });

    if (!persistDecision.ok || !persistDecision.serverPersisted) {
      return res.status(persistDecision.statusCode).json({
        success: false,
        serverPersisted: false,
        reasonCode: persistDecision.reasonCode,
        error: persistDecision.error,
      });
    }

    invalidateExamAttemptsCache(resolvedExamId);

    const savedAttempt = {
      ...gradedAttempt,
      persistenceBackend: persistDecision.persistenceBackend,
    };

    const lockKey = `${resolvedExamId}::${String((baseAttempt as any).studentUid || (baseAttempt as any).studentId || attemptId)}`;
    await withAttemptOperationLock(lockKey, async () => {
      const latestRegistry = loadAttemptsRegistry();
      const nextRegistry = latestRegistry.filter((a: any) => a?.id !== attemptId);
      nextRegistry.push(savedAttempt);
      saveAttemptsRegistry(nextRegistry);
    });

    return res.json({
      success: true,
      serverPersisted: true,
      persistenceBackend: persistDecision.persistenceBackend,
      attempt: savedAttempt,
    });
  } catch {
    return res.status(500).json({ error: 'Lỗi máy chủ khi lưu điểm chấm thủ công.' });
  }
});



// ============================================================================
// PART 1: UPGRADED AI QUESTION EXTRACTION PIPELINE & RESUMABLE CHUNKED JOBS
// ============================================================================

export type ExtractionMode = 'quality' | 'fast';

// Centralized AI Model Configuration for Question Extraction
export const EXTRACTION_AI_CONFIG: Record<
  ExtractionMode,
  {
    primaryModel: string;
    fallbackModel: string;
    thinkingLevel: ThinkingLevel;
    temperature: number;
    maxCharsPerChunk: number;
    concurrency: number;
  }
> = {
  quality: {
    primaryModel: process.env.GEMINI_EXTRACTION_MODEL_QUALITY || 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.8-flash',
    thinkingLevel: ThinkingLevel.HIGH,
    temperature: 0.1,
    maxCharsPerChunk: 10000,
    concurrency: 2
  },
  fast: {
    primaryModel: process.env.GEMINI_EXTRACTION_MODEL_FAST || 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.8-flash',
    thinkingLevel: ThinkingLevel.LOW,
    temperature: 0.1,
    maxCharsPerChunk: 14000,
    concurrency: 3
  }
};

interface StoredExtractionChunk {
  chunkIndex: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  charLength: number;
  rawText?: string;
  questionsCount: number;
  questions: any[];
  stimulusGroups?: any[];
  error?: string;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
}

interface StoredExtractionJob {
  id: string;
  documentId: string;
  teacherId: string;
  fileName: string;
  fileType: string;
  fileUrl?: string;
  storagePath?: string;
  subjectId?: string;
  subjectName?: string;
  gradeHint?: string;
  mode: ExtractionMode;
  modelUsed: string;
  thinkingLevel: 'HIGH' | 'LOW';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  totalChunks: number;
  processedChunks: number;
  failedChunks: number;
  progressPercent: number;
  extractedQuestionsCount: number;
  questions: any[];
  stimulusGroups?: any[];
  chunks: StoredExtractionChunk[];
  answerKeyContext?: string;
  fullCleanedText?: string;
  inlineMediaMimeType?: string;
  inlineMediaBase64?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

const EXTRACTION_JOBS_FILE = path.join(UPLOADS_ROOT, 'extraction_jobs_registry.json');
const activeJobRunners = new Map<string, Promise<StoredExtractionJob>>();

function loadExtractionJobsRegistry(): Record<string, StoredExtractionJob> {
  try {
    if (fs.existsSync(EXTRACTION_JOBS_FILE)) {
      const raw = fs.readFileSync(EXTRACTION_JOBS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[ExtractionJobs] Failed to read registry:', err);
  }
  return {};
}

function saveExtractionJobsRegistry(jobs: Record<string, StoredExtractionJob>): void {
  try {
    // Strip large inlineMediaBase64 and fullCleanedText from completed jobs before writing to disk
    const serializable: Record<string, StoredExtractionJob> = {};
    for (const [id, job] of Object.entries(jobs)) {
      if (job.status === 'completed' || job.status === 'cancelled') {
        const { inlineMediaBase64, fullCleanedText, ...rest } = job;
        serializable[id] = {
          ...rest,
          chunks: (rest.chunks || []).map(({ rawText, ...c }) => c)
        };
      } else {
        serializable[id] = job;
      }
    }
    fs.writeFileSync(EXTRACTION_JOBS_FILE, JSON.stringify(serializable, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[ExtractionJobs] Failed to write registry:', err);
  }
}

function sanitizeJobForClient(job: StoredExtractionJob) {
  const { inlineMediaBase64, answerKeyContext, fullCleanedText, ...rest } = job;
  return {
    ...rest,
    stimulusGroups: Array.isArray(rest.stimulusGroups) ? rest.stimulusGroups : [],
    chunks: (rest.chunks || []).map(({ rawText, ...c }) => c)
  };
}

// Helper: Resolve document buffer from base64, storagePath, fileId, or URL without failing on private buckets
async function resolveDocumentBuffer(params: {
  fileData?: string;
  fileUrl?: string;
  storagePath?: string;
  documentId?: string;
}): Promise<Buffer | null> {
  const { fileData, fileUrl, storagePath } = params;
  if (fileData && fileData.length > 16) {
    const cleanBase64 = fileData.includes('base64,') ? fileData.split('base64,')[1] : fileData;
    return Buffer.from(cleanBase64, 'base64');
  }

  // Check if fileUrl or storagePath matches a file in our local/Supabase storage registry
  const registry = loadRegistry();
  let matchedRecord: StoredFileMetadata | undefined;

  if (fileUrl) {
    const downloadMatch = fileUrl.match(/\/api\/storage\/download\/([a-zA-Z0-9_-]+)/);
    if (downloadMatch) {
      const fileId = downloadMatch[1];
      matchedRecord = registry.find(r => r.fileId === fileId);
    } else {
      matchedRecord = registry.find(r => r.downloadUrl === fileUrl || r.objectPath === fileUrl);
    }
  }

  if (!matchedRecord && storagePath) {
    matchedRecord = registry.find(
      r => r.objectPath === storagePath || r.fileId === storagePath
    );
  }

  if (matchedRecord) {
    // 1. Try localFilePath if available
    if (matchedRecord.localFilePath && fs.existsSync(matchedRecord.localFilePath)) {
      return fs.readFileSync(matchedRecord.localFilePath);
    }
    // 2. Try Supabase Storage download if configured
    if (matchedRecord.storageProvider === 'supabase' && supabaseAdmin && matchedRecord.objectPath) {
      try {
        const { data, error } = await supabaseAdmin.storage
          .from(matchedRecord.bucketName || SUPABASE_BUCKET)
          .download(matchedRecord.objectPath);
        if (!error && data) {
          const arrBuf = await data.arrayBuffer();
          return Buffer.from(arrBuf);
        }
      } catch (sErr) {
        console.warn('[Extraction] Direct Supabase download warning:', sErr);
      }
    }
  }

  // Direct Supabase objectPath download if storagePath was provided directly or embedded in /api/storage/download/:id?path=...
  let directSupabasePath = storagePath && !storagePath.startsWith('http') ? normalizeObjectPath(storagePath) : '';
  if (!directSupabasePath && fileUrl && fileUrl.startsWith('/api/storage/download/')) {
    try {
      const parsedLocal = new URL(fileUrl, 'http://localhost');
      const qp = parsedLocal.searchParams.get('path');
      if (qp) {
        directSupabasePath = normalizeObjectPath(qp);
      }
    } catch {
      // ignore malformed URL
    }
  }
  if (
    directSupabasePath &&
    supabaseAdmin &&
    !isPathTraversalAttempt(directSupabasePath) &&
    !directSupabasePath.toLowerCase().startsWith('private/')
  ) {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .download(directSupabasePath);
      if (!error && data) {
        const arrBuf = await data.arrayBuffer();
        return Buffer.from(arrBuf);
      }
    } catch {
      // continue to URL fetch
    }
  }

  // Fallback: HTTP fetch with SSRF validation
  if (fileUrl) {
    try {
      let fetchUrl = fileUrl;
      const isRelativeLocal = fileUrl.startsWith('/uploads/') || fileUrl.startsWith('/api/storage/');
      if (isRelativeLocal) {
        if (IS_VERCEL) {
          return null;
        }
        fetchUrl = `http://localhost:${process.env.PORT || 3000}${fileUrl}`;
      } else {
        const parsed = new URL(fileUrl);
        if (parsed.protocol !== 'https:') {
          console.warn('[Extraction] Blocked non-HTTPS external fileUrl');
          return null;
        }
        const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
        const isPrivateHost =
          host === 'localhost' ||
          host.startsWith('127.') ||
          host === '0.0.0.0' ||
          host === '::1' ||
          host === '::' ||
          host.startsWith('::ffff:') ||
          host.startsWith('fe80:') ||
          host.startsWith('fc') ||
          host.startsWith('fd') ||
          host === '169.254.169.254' ||
          host.startsWith('10.') ||
          host.startsWith('192.168.') ||
          host.startsWith('169.254.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
          host.endsWith('.internal') ||
          host.endsWith('.local');
        if (isPrivateHost) {
          console.warn('[Extraction] Blocked private/internal host in fileUrl:', host);
          return null;
        }
      }
      const fetchRes = await fetch(fetchUrl);
      if (fetchRes.ok) {
        const arrayBuf = await fetchRes.arrayBuffer();
        return Buffer.from(arrayBuf);
      }
    } catch (fErr) {
      console.warn('[Extraction] Could not fetch fileUrl:', fErr);
    }
  }

  return null;
}

// Helper: Extract global Answer Key section (BẢNG ĐÁP ÁN / ANSWER KEY) and split long text along
// question/stimulus boundaries while preserving multi-page shared stimulus continuity.
function splitDocumentIntoSmartChunks(
  fullText: string,
  maxCharsPerChunk = 10000
): { chunks: string[]; answerKeyContext: string; cleanedFullText: string } {
  const preAnalysis = analyzeDocumentForSharedStimuli(fullText);
  const cleaned = (preAnalysis.cleanedText || fullText.replace(/\r\n/g, '\n')).trim();
  if (!cleaned) return { chunks: [], answerKeyContext: '', cleanedFullText: '' };

  // Detect global Answer Key / Scoring Guide at the bottom half of the document
  let answerKeyContext = '';
  const answerKeyHeaderRegex = /(?:^|\n)\s*(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s+VÀ\s+HƯỚNG\s+DẪN|ĐÁP\s+ÁN\s+THAM\s+KHẢO|ĐÁP\s+ÁN\s+ĐỀ\s+THI|HƯỚNG\s+DẪN\s+CHẤM|ANSWER\s+KEY)\b[\s\S]*$/i;
  const ansKeyMatch = cleaned.match(answerKeyHeaderRegex);
  if (ansKeyMatch && ansKeyMatch.index !== undefined && ansKeyMatch.index > cleaned.length * 0.25) {
    answerKeyContext = ansKeyMatch[0].trim().substring(0, 6000);
  }

  if (cleaned.length <= maxCharsPerChunk) {
    return { chunks: [cleaned], answerKeyContext, cleanedFullText: cleaned };
  }

  // Split by question headers ("Câu 1:", "Câu 1.", "Question 1:", "Bài 1:") so no question is cut in half
  const segments = cleaned.split(/(?=\n\s*(?:Câu|Question|Bài)\s+\d+\s*[:.)])/i);

  if (segments.length <= 1) {
    const paragraphs = cleaned.split(/\n{2,}/);
    const chunks: string[] = [];
    let current = '';
    for (const p of paragraphs) {
      if (current.length + p.length + 2 > maxCharsPerChunk && current.trim().length > 0) {
        chunks.push(current.trim());
        current = p;
      } else {
        current = current ? `${current}\n\n${p}` : p;
      }
    }
    if (current.trim().length > 0) chunks.push(current.trim());
    return { chunks, answerKeyContext, cleanedFullText: cleaned };
  }

  // Keep shared-stimulus preamble/directive attached to its following questions whenever possible
  const chunks: string[] = [];
  let currentChunk = '';

  const endsWithSharedDirective = (text: string): boolean => {
    const tailLines = text.trim().split('\n').slice(-6);
    return tailLines.some((line) => parseSharedStimulusDirective(line).matched);
  };

  for (const seg of segments) {
    const wouldOverflow = currentChunk.length + seg.length > maxCharsPerChunk;
    const mustStayAttached =
      endsWithSharedDirective(currentChunk) &&
      currentChunk.length + seg.length <= Math.round(maxCharsPerChunk * 1.35);

    if (wouldOverflow && !mustStayAttached && currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = seg;
    } else {
      currentChunk += seg;
    }
  }
  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }

  return { chunks, answerKeyContext, cleanedFullText: cleaned };
}

// Helper: Validate, normalize, and deduplicate extracted questions
function normalizeAndValidateExtractedQuestions(rawQuestions: any[]): any[] {
  const validTypes = new Set([
    'single_choice',
    'multiple_choice',
    'true_false',
    'fill_in_the_blank',
    'numeric',
    'short_answer',
    'essay'
  ]);
  const validDifficulties = new Set(['easy', 'medium', 'hard']);
  const seenKeys = new Set<string>();
  const normalizedList: any[] = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const raw = rawQuestions[i];
    if (!raw || typeof raw !== 'object') continue;

    const questionText = String(raw.questionText || '').trim();
    if (!questionText || questionText.length < 2) continue;

    let questionType = String(raw.questionType || 'single_choice').toLowerCase().trim();
    if (!validTypes.has(questionType)) {
      questionType = Array.isArray(raw.options) && raw.options.length >= 2 ? 'single_choice' : 'short_answer';
    }

    let difficulty = String(raw.difficulty || 'medium').toLowerCase().trim();
    if (!validDifficulties.has(difficulty)) {
      difficulty = 'medium';
    }

    // Normalize options
    const rawOptions = Array.isArray(raw.options) ? raw.options : [];
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const options: Array<{ id: string; text: string; isCorrect: boolean }> = rawOptions
      .map((opt: any, idx: number) => {
        if (!opt) return null;
        const rawId = String(opt.id || letters[idx] || `opt_${idx + 1}`).trim().replace(/^[(\[]|[)\].:]$/g, '').toUpperCase();
        const id = rawId || letters[idx] || `opt_${idx + 1}`;
        const text = String(opt.text || '').trim();
        if (!text) return null;
        return {
          id,
          text,
          isCorrect: Boolean(opt.isCorrect)
        };
      })
      .filter((o: any): o is { id: string; text: string; isCorrect: boolean } => o !== null);

    // Determine explicit correctAnswer without ever inventing one
    let correctAnswer: string | undefined = undefined;
    if (raw.correctAnswer !== undefined && raw.correctAnswer !== null && String(raw.correctAnswer).trim() !== '') {
      const cleanedAns = String(raw.correctAnswer).trim();
      // Reject placeholder strings like "undefined", "null", "unknown", "Chưa có"
      if (!/^(undefined|null|none|unknown|n\/a|chưa rõ|không có)$/i.test(cleanedAns)) {
        correctAnswer = cleanedAns;
      }
    }

    // Sync options.isCorrect and correctAnswer for choice questions
    if (questionType === 'single_choice' || questionType === 'multiple_choice') {
      if (correctAnswer && options.length > 0) {
        const cleanOptionKey = correctAnswer.replace(/^(?:Đáp án|Answer)\s*[:.]?\s*/i, '').trim().toUpperCase();
        const matchingOption = options.find(
          o => o.id.toUpperCase() === cleanOptionKey || o.text.toLowerCase() === correctAnswer!.toLowerCase()
        );
        if (matchingOption) {
          correctAnswer = matchingOption.id;
          options.forEach(o => {
            o.isCorrect = o.id === matchingOption.id;
          });
        }
      } else if (!correctAnswer && options.some(o => o.isCorrect)) {
        const markedCorrect = options.filter(o => o.isCorrect).map(o => o.id);
        if (markedCorrect.length === 1) {
          correctAnswer = markedCorrect[0];
        } else if (markedCorrect.length > 1) {
          correctAnswer = markedCorrect.join(', ');
        }
      }
    }

    // Flag uncertainty if a multiple-choice question has fewer than 2 options
    let isUncertain = Boolean(raw.isUncertain);
    let uncertaintyReason = String(raw.uncertaintyReason || '').trim();

    if ((questionType === 'single_choice' || questionType === 'multiple_choice') && options.length < 2) {
      isUncertain = true;
      uncertaintyReason = uncertaintyReason || 'Câu hỏi trắc nghiệm thiếu các phương án lựa chọn (A, B, C, D).';
    }

    // Confidence-based deduplication across chunks (match normalized stem + options)
    const dedupFingerprint = `${questionText
      .toLowerCase()
      .replace(/^(?:câu|question|bài)\s*\d+\s*[:.)]?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()}||${options.map(o => o.text.toLowerCase().trim()).join('|')}`;

    if (dedupFingerprint.length > 15 && seenKeys.has(dedupFingerprint)) {
      continue;
    }
    seenKeys.add(dedupFingerprint);

    const parsedSourcePages = Array.isArray(raw.sourcePages)
      ? raw.sourcePages.filter((p: any) => typeof p === 'number' && p > 0)
      : undefined;
    const sourceQuestionNumber =
      typeof raw.sourceQuestionNumber === 'number' && raw.sourceQuestionNumber > 0
        ? raw.sourceQuestionNumber
        : typeof raw.questionNumber === 'number' && raw.questionNumber > 0
        ? raw.questionNumber
        : undefined;

    normalizedList.push({
      ...(raw.id ? { id: String(raw.id) } : {}),
      ...(raw.tempId ? { tempId: String(raw.tempId) } : {}),
      questionText,
      questionType,
      difficulty,
      options,
      ...(correctAnswer ? { correctAnswer } : {}),
      points: typeof raw.points === 'number' && raw.points > 0 ? raw.points : 1,
      explanation: String(raw.explanation || '').trim(),
      tags: Array.isArray(raw.tags) ? raw.tags.map((t: any) => String(t).trim()).filter(Boolean) : [],
      sourcePage: typeof raw.sourcePage === 'number' && raw.sourcePage > 0 ? raw.sourcePage : (parsedSourcePages?.[0] || 1),
      ...(parsedSourcePages && parsedSourcePages.length > 0 ? { sourcePages: parsedSourcePages } : {}),
      ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
      ...(raw.stimulusGroupId ? { stimulusGroupId: String(raw.stimulusGroupId).trim() } : {}),
      ...(typeof raw.hasSharedStimulus === 'boolean' ? { hasSharedStimulus: raw.hasSharedStimulus } : {}),
      ...(typeof raw.hasIndividualMedia === 'boolean' ? { hasIndividualMedia: raw.hasIndividualMedia } : {}),
      ...(raw.referencedFigureLabel ? { referencedFigureLabel: String(raw.referencedFigureLabel).trim() } : {}),
      isUncertain,
      uncertaintyReason,
      confidenceScore: typeof raw.confidenceScore === 'number' ? raw.confidenceScore : isUncertain ? 0.65 : 0.95
    });
  }

  return normalizedList;
}

// Helper: Extract questions AND shared stimulus groups from a single chunk or multimodal file
async function extractQuestionsFromSingleChunk(params: {
  chunkText?: string;
  chunkIndex: number;
  totalChunks: number;
  answerKeyContext?: string;
  inlineMediaMimeType?: string;
  inlineMediaBase64?: string;
  fileName: string;
  subjectName?: string;
  gradeHint?: string;
  mode: ExtractionMode;
}): Promise<{ questions: any[]; stimulusGroups: any[] }> {
  const {
    chunkText,
    chunkIndex,
    totalChunks,
    answerKeyContext,
    inlineMediaMimeType,
    inlineMediaBase64,
    fileName,
    subjectName,
    gradeHint,
    mode
  } = params;

  const modeConfig = EXTRACTION_AI_CONFIG[mode] || EXTRACTION_AI_CONFIG.quality;
  const candidateModels = Array.from(new Set([modeConfig.primaryModel, modeConfig.fallbackModel]));

  const systemPrompt = `Bạn là chuyên gia sư phạm và hệ thống AI trích xuất đề thi chuẩn xác cao cho nền tảng giáo dục SmartExam Việt Nam.
Nhiệm vụ của bạn là đọc kỹ toàn bộ đề thi / tài liệu (xuyên suốt mọi trang như một tài liệu liên tục) và trích xuất:
(A) TẤT CẢ các khối DỮ KIỆN DÙNG CHUNG (stimulusGroups) dùng chung cho từ 2 câu hỏi trở lên (hoặc hình/bảng nằm khác trang được câu hỏi tham chiếu).
(B) TẤT CẢ các câu hỏi (questions) theo đúng thứ tự xuất hiện trong tài liệu, liên kết chính xác câu hỏi thuộc nhóm dữ kiện dùng chung bằng stimulusGroupId mà KHÔNG sao chép lặp lại toàn bộ đoạn dữ kiện chung vào từng câu hỏi.

CÁC NGUYÊN TẮC BẮT BUỘC:
1. TRUNG THỰC TUYỆT ĐỐI VỚI NGUỒN:
   - Không bao giờ tự bịa đặt câu hỏi, số liệu, hằng số, phương án lựa chọn hoặc đáp án không có trong tài liệu.
   - Bảo toàn NGUYÊN VẸN mọi giá trị số, chữ số có nghĩa (ví dụ: 0,250 kg; -20,0 °C; 0,50 kW; 75%; 180 J/K; 480 s), đơn vị đo, ký hiệu và công thức. Không tự ý làm tròn hay viết lại số liệu.
2. NHẬN DIỆN DỮ KIỆN DÙNG CHUNG (SHARED STIMULUS) & TÍNH LIÊN TỤC ĐA TRANG:
   - Xem toàn bộ tài liệu nhiều trang là một mạch liên tục: BỎ QUA tiêu đề lặp lại, chân trang, số trang ("Trang 3/4", "Mã đề 201", dòng kẻ ngang) và KHÔNG cắt đứt nhóm câu hỏi dùng chung khi sang trang mới!
   - Nhận diện các câu dẫn tường minh tiếng Việt & tiếng Anh:
     * "Dùng thông tin sau cho câu X và câu Y", "Sử dụng thông tin sau cho câu X và câu Y", "Dựa vào thông tin sau để trả lời các câu từ X đến Y", "Đọc đoạn thông tin sau và trả lời các câu X, Y, Z", "Quan sát hình vẽ/đồ thị/bảng số liệu sau và trả lời các câu...", "Thí nghiệm sau dùng chung cho các câu...", "Use the following information for Questions X and Y", "Based on the passage/table/diagram below, answer Questions X–Y".
   - Nhận diện ngữ cảnh dùng chung ẩn/cấu trúc (khi không có câu dẫn tường minh nhưng 2+ câu liên tiếp cùng dựa vào một bài toán thí nghiệm, bảng số liệu, đồ thị, đoạn văn đọc hiểu hoặc câu sau tiếp nối trạng thái từ câu trước như "Tiếp tục cung cấp điện năng trong 480 giây...", "Trong thí nghiệm trên...", "Từ đồ thị ở Hình 2...").
   - Mỗi khối dữ kiện dùng chung đưa vào mảng \`stimulusGroups\` với:
     * \`tempGroupId\`: mã ngắn gọn duy nhất trong phần này (VD: "SG_1", "SG_2").
     * \`title\`: tiêu đề ngắn gọn dễ hiểu (VD: "Dữ kiện dùng chung cho Câu 1 – Câu 2").
     * \`introDirective\`: nguyên văn câu dẫn nếu có.
     * \`content\`: TOÀN BỘ văn bản, giả thiết, thông số vật lý, công thức LaTeX ($...$), mô tả hình vẽ/đồ thị dùng chung.
     * \`tables\`: mảng bảng số liệu có cấu trúc (headers, rows, caption) nếu khối dữ kiện có bảng.
     * \`linkedQuestionNumbers\`: danh sách số thứ tự các câu hỏi áp dụng (VD: [1, 2]).
     * \`sourcePages\`: danh sách số trang chứa khối dữ kiện.
     * \`sourceExcerpt\`: trích đoạn gốc để giáo viên đối chiếu.
     * \`needsReview\` & \`reviewReason\`: đặt \`needsReview = true\` nếu câu dẫn mơ hồ/thiếu số câu, ranh giới nhóm không rõ ràng, hoặc dữ kiện nằm khác trang cần giáo viên xác nhận.
   - Gán \`stimulusGroupId\` bằng đúng \`tempGroupId\` tương ứng cho các câu hỏi thuộc nhóm đó. KHÔNG gắn các câu hỏi độc lập vào nhóm dùng chung!
   - Nếu một câu hỏi có hình vẽ/số liệu RIÊNG của riêng nó (không dùng chung), đặt \`hasIndividualMedia = true\` và KHÔNG gộp hình riêng đó vào nhóm dữ kiện chung.
3. BẢO TOÀN ĐỊNH DẠNG & CÔNG THỨC TOÁN/KHOA HỌC:
   - Giữ nguyên công thức Toán, Vật lý, Hóa học, Sinh học dưới dạng chuẩn LaTeX đặt trong dấu $...$ (ví dụ: $x^2 + 2x - 3 = 0$, $c = 4200\\text{ J/(kg.K)}$, $\\lambda = 3,34\\times 10^5\\text{ J/kg}$).
4. PHÂN LOẠI ĐÚNG DẠNG CÂU HỎI (questionType):
   - 'single_choice', 'multiple_choice', 'true_false', 'fill_in_the_blank', 'numeric', 'short_answer', 'essay'.
5. ĐÁP ÁN ĐÚNG (correctAnswer) & LỜI GIẢI (explanation):
   - Chỉ điền correctAnswer khi tài liệu hoặc BẢNG ĐÁP ÁN đính kèm có chỉ rõ đáp án. Nếu không có, bắt buộc để trống.
6. CẢNH BÁO CÂU HỎI KHÔNG CHẮC CHẮN (isUncertain):
   - Đặt isUncertain = true và ghi rõ lý do bằng tiếng Việt vào uncertaintyReason nếu câu hỏi mờ, thiếu lựa chọn, lỗi ký tự, hoặc phụ thuộc vào hình chưa trích xuất được.`;

  let userPrompt = `Hãy trích xuất toàn bộ các nhóm DỮ KIỆN DÙNG CHUNG (stimulusGroups) và toàn bộ CÂU HỎI (questions) từ tài liệu dưới đây (Phần ${chunkIndex + 1}/${totalChunks}):
- Tên tài liệu: ${fileName || 'tailieu_dethi'}
- Môn học gợi ý: ${subjectName || 'Tự động nhận diện'}
- Khối lớp gợi ý: ${gradeHint || 'THPT / THCS'}
`;

  if (chunkText) {
    userPrompt += `\n================ NỘI DUNG PHẦN ${chunkIndex + 1}/${totalChunks} ================\n${chunkText}\n`;
  } else {
    userPrompt += `\nVui lòng đọc liên tục toàn bộ các trang của tệp đính kèm (xử lý xuyên trang, không ngắt nhóm dữ kiện dùng chung ở ranh giới trang) và trích xuất đầy đủ các khối dữ kiện dùng chung và toàn bộ câu hỏi.\n`;
  }

  if (answerKeyContext && (!chunkText || !chunkText.includes(answerKeyContext.substring(0, 120)))) {
    userPrompt += `\n================ BẢNG ĐÁP ÁN & HƯỚNG DẪN CHẤM (THAM CHIẾU TỪ CUỐI TÀI LIỆU) ================\nHãy đối chiếu số thứ tự câu hỏi (Câu 1, Câu 2...) với bảng đáp án dưới đây để khớp chính xác trường correctAnswer và explanation:\n${answerKeyContext}\n`;
  }

  const parts: any[] = [];
  if (inlineMediaMimeType && inlineMediaBase64) {
    parts.push({
      inlineData: {
        mimeType: inlineMediaMimeType,
        data: inlineMediaBase64
      }
    });
  }
  parts.push({ text: userPrompt });

  let lastError: any = null;

  for (const modelName of candidateModels) {
    const isGemini4 = /^gemini-4/i.test(modelName);
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(
          `[AI Extraction] Processing chunk ${chunkIndex + 1}/${totalChunks} with model=${modelName} (mode=${mode}, attempt=${attempt})`
        );

        const requestConfig: Record<string, any> = {
          systemInstruction: systemPrompt,
          thinkingConfig: {
            thinkingLevel: modeConfig.thinkingLevel
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentTitle: { type: Type.STRING },
              subjectEstimated: { type: Type.STRING },
              totalQuestions: { type: Type.INTEGER },
              stimulusGroups: {
                type: Type.ARRAY,
                description: 'Danh sách các khối dữ kiện, đoạn văn, thí nghiệm, đồ thị, bảng số liệu dùng chung cho nhiều câu hỏi',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tempGroupId: { type: Type.STRING, description: 'Mã nhóm duy nhất, VD: SG_1' },
                    title: { type: Type.STRING, description: 'Tiêu đề ngắn gọn, VD: Dữ kiện dùng chung cho Câu 1 – Câu 2' },
                    introDirective: { type: Type.STRING, description: 'Nguyên văn câu dẫn nếu có' },
                    content: { type: Type.STRING, description: 'Toàn bộ nội dung, giả thiết, thông số vật lý và công thức LaTeX dùng chung' },
                    tables: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          caption: { type: Type.STRING },
                          headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                          rows: {
                            type: Type.ARRAY,
                            items: { type: Type.ARRAY, items: { type: Type.STRING } }
                          }
                        },
                        required: ['headers', 'rows']
                      }
                    },
                    linkedQuestionNumbers: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                      description: 'Số thứ tự các câu hỏi áp dụng khối dữ kiện này, VD: [1, 2]'
                    },
                    sourcePages: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                    sourceExcerpt: { type: Type.STRING },
                    confidenceScore: { type: Type.NUMBER },
                    needsReview: { type: Type.BOOLEAN },
                    reviewReason: { type: Type.STRING }
                  },
                  required: ['tempGroupId', 'title', 'content', 'linkedQuestionNumbers']
                }
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionNumber: { type: Type.INTEGER, description: 'Số thứ tự câu hỏi trong đề gốc (VD: 1, 2, 3)' },
                    questionText: {
                      type: Type.STRING,
                      description: 'Nội dung riêng của câu hỏi (giữ nguyên số thứ tự Câu X và công thức LaTeX $...$; KHÔNG chép lặp đoạn dữ kiện dùng chung đã tách vào stimulusGroups)'
                    },
                    questionType: {
                      type: Type.STRING,
                      enum: [
                        'single_choice',
                        'multiple_choice',
                        'true_false',
                        'fill_in_the_blank',
                        'numeric',
                        'short_answer',
                        'essay'
                      ]
                    },
                    difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                    options: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING, description: 'A, B, C, D' },
                          text: { type: Type.STRING },
                          isCorrect: { type: Type.BOOLEAN }
                        },
                        required: ['id', 'text']
                      }
                    },
                    correctAnswer: {
                      type: Type.STRING,
                      description: 'Chỉ điền khi có đáp án rõ ràng trong đề hoặc bảng đáp án. Để trống nếu không có.'
                    },
                    points: { type: Type.NUMBER },
                    explanation: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    stimulusGroupId: {
                      type: Type.STRING,
                      description: 'Mã tempGroupId của nhóm dữ kiện dùng chung nếu câu hỏi thuộc nhóm đó; để trống nếu câu hỏi độc lập'
                    },
                    hasIndividualMedia: { type: Type.BOOLEAN },
                    referencedFigureLabel: { type: Type.STRING },
                    sourcePage: { type: Type.INTEGER },
                    sourcePages: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                    isUncertain: { type: Type.BOOLEAN },
                    uncertaintyReason: { type: Type.STRING },
                    confidenceScore: { type: Type.NUMBER }
                  },
                  required: ['questionText', 'questionType', 'difficulty', 'options', 'isUncertain']
                }
              }
            },
            required: ['questions']
          }
        };

        // Gemini 4 models do not accept deprecated sampling parameters like temperature
        if (!isGemini4) {
          requestConfig.temperature = modeConfig.temperature;
        }

        const response = await ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: requestConfig
        });

        const rawJsonStr = (response.text ?? '{}').trim();
        const parsed = JSON.parse(rawJsonStr);
        const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
        const rawStimulusGroups = Array.isArray(parsed.stimulusGroups) ? parsed.stimulusGroups : [];
        const chunkPrefix = `c${chunkIndex + 1}_`;

        // Namespace chunk tempGroupIds so multiple chunks never collide on "SG_1"
        const namespacedGroups = rawStimulusGroups.map((g: any, gIdx: number) => {
          const origId = String(g?.tempGroupId || `SG_${gIdx + 1}`).trim();
          const scopedId = `${chunkPrefix}${origId}`;
          const normalizedTables = Array.isArray(g?.tables)
            ? g.tables
                .filter((t: any) => t && Array.isArray(t.headers) && Array.isArray(t.rows))
                .map((t: any, tIdx: number) => ({
                  id: String(t.id || `${scopedId}_tbl_${tIdx + 1}`),
                  ...(t.caption ? { caption: String(t.caption).trim() } : {}),
                  headers: t.headers.map((h: any) => String(h ?? '').trim()),
                  rows: t.rows.map((r: any) => (Array.isArray(r) ? r.map((cell: any) => String(cell ?? '').trim()) : []))
                }))
            : [];
          return {
            ...g,
            tempGroupId: scopedId,
            tables: normalizedTables,
            detectionSource: 'ai_multimodal' as const
          };
        });

        const scopedQuestions = rawQuestions.map((q: any) => ({
          ...q,
          ...(q?.stimulusGroupId ? { stimulusGroupId: `${chunkPrefix}${String(q.stimulusGroupId).trim()}` } : {})
        }));

        return {
          questions: normalizeAndValidateExtractedQuestions(scopedQuestions),
          stimulusGroups: namespacedGroups
        };
      } catch (err: any) {
        lastError = err;
        console.warn(
          `[AI Extraction] Chunk ${chunkIndex + 1}/${totalChunks} attempt ${attempt} on ${modelName} failed:`,
          err.message
        );
        if (attempt < 2) {
          await new Promise(r => setTimeout(r, 1200 * attempt));
        }
      }
    }
  }

  throw lastError || new Error(`Không thể xử lý phần ${chunkIndex + 1}/${totalChunks} bằng mô hình AI.`);
}

// Background Runner: Process all pending/failed chunks of an ExtractionJob with controlled concurrency
async function executeExtractionJobRunner(jobId: string): Promise<StoredExtractionJob> {
  const existingRunner = activeJobRunners.get(jobId);
  if (existingRunner) return existingRunner;

  const runnerPromise = (async (): Promise<StoredExtractionJob> => {
    const jobs = loadExtractionJobsRegistry();
    const job = jobs[jobId];
    if (!job) {
      throw new Error(`Không tìm thấy tiến trình trích xuất ${jobId}`);
    }

    job.status = 'processing';
    job.error = undefined;
    job.updatedAt = new Date().toISOString();
    saveExtractionJobsRegistry(jobs);

    const modeConfig = EXTRACTION_AI_CONFIG[job.mode] || EXTRACTION_AI_CONFIG.quality;
    const concurrency = Math.max(1, modeConfig.concurrency || 2);

    // Identify chunks that need processing
    const pendingChunkIndices = job.chunks
      .filter(c => c.status === 'pending' || c.status === 'failed')
      .map(c => c.chunkIndex);

    // Helper to recompute job aggregate state after any chunk finishes
    const recomputeJobAggregates = (currentJob: StoredExtractionJob) => {
      const completedChunks = currentJob.chunks.filter(c => c.status === 'completed');
      const failedChunks = currentJob.chunks.filter(c => c.status === 'failed');
      currentJob.processedChunks = completedChunks.length;
      currentJob.failedChunks = failedChunks.length;
      currentJob.progressPercent =
        currentJob.totalChunks > 0
          ? Math.min(99, Math.round((completedChunks.length / currentJob.totalChunks) * 100))
          : 0;

      // Combine questions & shared stimulus groups in strict chunk order and reconcile cross-chunk/cross-page links
      const orderedQuestions: any[] = [];
      const orderedStimulusGroups: any[] = [];
      const sortedChunks = [...currentJob.chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
      for (const ch of sortedChunks) {
        if (Array.isArray(ch.questions)) {
          orderedQuestions.push(...ch.questions);
        }
        if (Array.isArray(ch.stimulusGroups)) {
          orderedStimulusGroups.push(...ch.stimulusGroups);
        }
      }
      const deduped = normalizeAndValidateExtractedQuestions(orderedQuestions).map((q, idx) => ({
        ...q,
        tempId: q.tempId || `ext_${currentJob.id}_q_${idx + 1}`
      }));

      const reconciled = reconcileExtractedStimuli({
        questions: deduped,
        aiStimulusGroups: orderedStimulusGroups,
        rawDocumentText: currentJob.fullCleanedText,
        idSeed: `stim_${currentJob.id}`
      });

      currentJob.questions = reconciled.questions;
      currentJob.stimulusGroups = reconciled.stimulusGroups;
      currentJob.extractedQuestionsCount = reconciled.questions.length;
      currentJob.updatedAt = new Date().toISOString();
    };

    // Process queue with worker pool
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, pendingChunkIndices.length || 1) }, async () => {
      while (cursor < pendingChunkIndices.length) {
        const idx = pendingChunkIndices[cursor++];
        const latestJobs = loadExtractionJobsRegistry();
        const latestJob = latestJobs[jobId];
        if (!latestJob || latestJob.status === 'cancelled') {
          return;
        }

        const chunkObj = latestJob.chunks.find(c => c.chunkIndex === idx);
        if (!chunkObj || chunkObj.status === 'completed') continue;

        chunkObj.status = 'processing';
        chunkObj.attempts = (chunkObj.attempts || 0) + 1;
        chunkObj.startedAt = new Date().toISOString();
        chunkObj.error = undefined;
        saveExtractionJobsRegistry(latestJobs);

        try {
          const chunkResult = await extractQuestionsFromSingleChunk({
            chunkText: chunkObj.rawText,
            chunkIndex: chunkObj.chunkIndex,
            totalChunks: latestJob.totalChunks,
            answerKeyContext: latestJob.answerKeyContext,
            inlineMediaMimeType: latestJob.inlineMediaMimeType,
            inlineMediaBase64: latestJob.inlineMediaBase64,
            fileName: latestJob.fileName,
            subjectName: latestJob.subjectName,
            gradeHint: latestJob.gradeHint,
            mode: latestJob.mode
          });

          const updatedJobs = loadExtractionJobsRegistry();
          const targetJob = updatedJobs[jobId];
          if (!targetJob || targetJob.status === 'cancelled') return;

          const targetChunk = targetJob.chunks.find(c => c.chunkIndex === idx);
          if (targetChunk) {
            targetChunk.status = 'completed';
            targetChunk.questions = chunkResult.questions;
            targetChunk.stimulusGroups = chunkResult.stimulusGroups;
            targetChunk.questionsCount = chunkResult.questions.length;
            targetChunk.completedAt = new Date().toISOString();
            targetChunk.error = undefined;
          }

          recomputeJobAggregates(targetJob);
          saveExtractionJobsRegistry(updatedJobs);
        } catch (chunkErr: any) {
          const updatedJobs = loadExtractionJobsRegistry();
          const targetJob = updatedJobs[jobId];
          if (!targetJob) return;

          const targetChunk = targetJob.chunks.find(c => c.chunkIndex === idx);
          if (targetChunk) {
            targetChunk.status = 'failed';
            targetChunk.error = chunkErr.message || 'Lỗi trích xuất phần tài liệu này';
            targetChunk.completedAt = new Date().toISOString();
          }

          recomputeJobAggregates(targetJob);
          saveExtractionJobsRegistry(updatedJobs);
        }
      }
    });

    await Promise.all(workers);

    const finalJobs = loadExtractionJobsRegistry();
    const finalJob = finalJobs[jobId];
    if (!finalJob) throw new Error('Tiến trình trích xuất đã bị xóa.');

    if (finalJob.status !== 'cancelled') {
      recomputeJobAggregates(finalJob);
      const anyFailed = finalJob.chunks.some(c => c.status === 'failed');
      const allCompleted = finalJob.chunks.every(c => c.status === 'completed');

      if (allCompleted) {
        finalJob.status = 'completed';
        finalJob.progressPercent = 100;
        finalJob.completedAt = new Date().toISOString();
        finalJob.error = undefined;
      } else if (anyFailed && finalJob.extractedQuestionsCount === 0) {
        finalJob.status = 'failed';
        const firstErr = finalJob.chunks.find(c => c.error)?.error;
        finalJob.error = firstErr || 'Không thể trích xuất câu hỏi từ tài liệu. Vui lòng thử lại.';
      } else if (anyFailed) {
        // Partial completion: some chunks succeeded, some failed -> mark failed so teacher can retry failed chunks or use extracted questions
        finalJob.status = 'failed';
        finalJob.error = `Đã trích xuất ${finalJob.extractedQuestionsCount} câu hỏi từ ${finalJob.processedChunks}/${finalJob.totalChunks} phần, nhưng có ${finalJob.failedChunks} phần gặp lỗi. Bạn có thể nhấn "Thử lại phần lỗi" hoặc duyệt ngay các câu đã trích xuất.`;
      }
      saveExtractionJobsRegistry(finalJobs);
    }

    return finalJob;
  })().finally(() => {
    activeJobRunners.delete(jobId);
  });

  activeJobRunners.set(jobId, runnerPromise);
  return runnerPromise;
}

// Helper: Initialize a new StoredExtractionJob from request payload
async function initializeExtractionJobFromRequest(params: {
  callerUid: string;
  documentId?: string;
  fileData?: string;
  fileUrl?: string;
  storagePath?: string;
  fileName?: string;
  fileType?: string;
  rawText?: string;
  subjectId?: string;
  subjectName?: string;
  gradeHint?: string;
  mode?: ExtractionMode;
}): Promise<StoredExtractionJob> {
  const {
    callerUid,
    documentId,
    fileData,
    fileUrl,
    storagePath,
    fileName,
    fileType,
    rawText,
    subjectId,
    subjectName,
    gradeHint,
    mode = 'quality'
  } = params;

  const validMode: ExtractionMode = mode === 'fast' ? 'fast' : 'quality';
  const modeConfig = EXTRACTION_AI_CONFIG[validMode];
  const normFileType = (fileType || fileName?.split('.').pop() || '').toLowerCase();

  let contentToAnalyze: string = (rawText || '').trim();
  let inlineMediaMimeType: string | undefined;
  let inlineMediaBase64: string | undefined;

  if (!contentToAnalyze) {
    const buffer = await resolveDocumentBuffer({
      fileData,
      fileUrl,
      storagePath,
      documentId
    });

    if (buffer) {
      if (normFileType === 'docx') {
        try {
          const mammothResult = await mammoth.extractRawText({ buffer });
          contentToAnalyze = (mammothResult.value || '').trim();
        } catch (mErr) {
          console.warn('[Extraction] Mammoth DOCX extraction failed:', mErr);
        }
      } else if (normFileType === 'xlsx') {
        try {
          const workbook = XLSX.read(buffer, { type: 'buffer' });
          const rows: string[] = [];
          workbook.SheetNames.forEach(sheetName => {
            const sheet = workbook.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            rows.push(`--- Bảng tính: ${sheetName} ---\n${csv}`);
          });
          contentToAnalyze = rows.join('\n\n').trim();
        } catch (xErr) {
          console.warn('[Extraction] XLSX extraction failed:', xErr);
        }
      } else if (['jpg', 'jpeg', 'png', 'webp'].includes(normFileType)) {
        inlineMediaMimeType =
          normFileType === 'png'
            ? 'image/png'
            : normFileType === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
        inlineMediaBase64 = buffer.toString('base64');
      } else if (normFileType === 'pdf') {
        inlineMediaMimeType = 'application/pdf';
        inlineMediaBase64 = buffer.toString('base64');
      } else {
        try {
          const decoded = buffer.toString('utf-8').trim();
          if (decoded.length > 10) {
            contentToAnalyze = decoded;
          }
        } catch {
          // ignore
        }
      }
    }
  }

  if (!contentToAnalyze && !inlineMediaBase64) {
    throw new Error(
      'Không tìm thấy nội dung tài liệu để trích xuất. Vui lòng kiểm tra lại tệp tải lên (PDF, DOCX, XLSX, Ảnh JPG/PNG).'
    );
  }

  const now = new Date().toISOString();
  const jobId = `extjob_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const effectiveDocId = documentId || `doc_${Date.now()}`;

  let chunks: StoredExtractionChunk[] = [];
  let answerKeyContext = '';
  let fullCleanedText = '';

  if (contentToAnalyze) {
    const splitResult = splitDocumentIntoSmartChunks(contentToAnalyze, modeConfig.maxCharsPerChunk);
    answerKeyContext = splitResult.answerKeyContext;
    fullCleanedText = splitResult.cleanedFullText;
    chunks = splitResult.chunks.map((textChunk, idx) => ({
      chunkIndex: idx,
      status: 'pending',
      charLength: textChunk.length,
      rawText: textChunk,
      questionsCount: 0,
      questions: [],
      stimulusGroups: [],
      attempts: 0
    }));
  } else {
    // Multimodal PDF or Image: processed as a full multimodal unit with no 10s artificial timeout
    chunks = [
      {
        chunkIndex: 0,
        status: 'pending',
        charLength: inlineMediaBase64 ? Math.round((inlineMediaBase64.length * 3) / 4) : 0,
        questionsCount: 0,
        questions: [],
        stimulusGroups: [],
        attempts: 0
      }
    ];
  }

  const newJob: StoredExtractionJob = {
    id: jobId,
    documentId: effectiveDocId,
    teacherId: callerUid,
    fileName: fileName || 'tailieu_dethi',
    fileType: normFileType || 'docx',
    fileUrl,
    storagePath,
    subjectId,
    subjectName,
    gradeHint,
    mode: validMode,
    modelUsed: modeConfig.primaryModel,
    thinkingLevel: validMode === 'fast' ? 'LOW' : 'HIGH',
    status: 'pending',
    totalChunks: chunks.length,
    processedChunks: 0,
    failedChunks: 0,
    progressPercent: 5,
    extractedQuestionsCount: 0,
    questions: [],
    stimulusGroups: [],
    chunks,
    answerKeyContext,
    ...(fullCleanedText ? { fullCleanedText } : {}),
    inlineMediaMimeType,
    inlineMediaBase64,
    createdAt: now,
    updatedAt: now
  };

  const registry = loadExtractionJobsRegistry();
  registry[jobId] = newJob;
  saveExtractionJobsRegistry(registry);

  return newJob;
}

// 1. POST /api/ai/extraction-jobs — Strictly requires verified teacher/admin (no demo fallback)
app.post('/api/ai/extraction-jobs', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const callerUid = caller.uid;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rateCheck = checkRateLimit(`ai_extract_${callerUid}_${ip}`, 25, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: 'Quá nhiều yêu cầu trích xuất AI trong thời gian ngắn. Vui lòng chờ vài phút.'
      });
    }

    const { documentId, forceRestart, waitForCompletion } = req.body;

    // If an active processing job already exists for this documentId and caller (or admin) and forceRestart is false, return it
    if (documentId && !forceRestart) {
      const existingRegistry = loadExtractionJobsRegistry();
      const existingJob = Object.values(existingRegistry)
        .filter(j => j.documentId === documentId && (caller.role === 'admin' || j.teacherId === callerUid))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

      if (existingJob && (existingJob.status === 'processing' || existingJob.status === 'pending')) {
        // Ensure runner is active
        executeExtractionJobRunner(existingJob.id).catch(err =>
          console.error('[ExtractionJob Runner Error]', err)
        );
        return res.json({
          success: true,
          resumed: true,
          job: sanitizeJobForClient(existingJob)
        });
      }
    }

    const quota = checkAndIncrementAiQuota(callerUid);
    if (!quota.allowed) {
      return res.status(429).json({ error: quota.error });
    }

    const job = await initializeExtractionJobFromRequest({
      callerUid,
      documentId: req.body.documentId,
      fileData: req.body.fileData,
      fileUrl: req.body.fileUrl,
      storagePath: req.body.storagePath,
      fileName: req.body.fileName,
      fileType: req.body.fileType,
      rawText: req.body.rawText,
      subjectId: req.body.subjectId,
      subjectName: req.body.subjectName,
      gradeHint: req.body.gradeHint,
      mode: req.body.mode
    });

    if (waitForCompletion) {
      const finishedJob = await executeExtractionJobRunner(job.id);
      return res.json({
        success: finishedJob.status === 'completed' || finishedJob.extractedQuestionsCount > 0,
        job: sanitizeJobForClient(finishedJob)
      });
    }

    // Launch background chunk processor immediately without blocking response
    executeExtractionJobRunner(job.id).catch(err =>
      console.error(`[ExtractionJob ${job.id} Background Error]`, err)
    );

    return res.json({
      success: true,
      job: sanitizeJobForClient(job)
    });
  } catch (error: any) {
    console.error('[Create Extraction Job Error]', error);
    return res.status(400).json({
      error: error.message || 'Không thể khởi tạo tiến trình trích xuất câu hỏi.',
      details: error.message
    });
  }
});

// 2. GET /api/ai/extraction-jobs — Strictly teacher/admin, scoped to own jobs
app.get('/api/ai/extraction-jobs', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const documentId = req.query.documentId as string | undefined;
    const registry = loadExtractionJobsRegistry();

    let jobs = Object.values(registry);
    if (caller.role !== 'admin') {
      jobs = jobs.filter(j => j.teacherId === caller.uid);
    }
    if (documentId) {
      jobs = jobs.filter(j => j.documentId === documentId);
    }

    jobs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    return res.json({
      success: true,
      jobs: jobs.slice(0, 30).map(sanitizeJobForClient)
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi truy vấn tiến trình trích xuất.' });
  }
});

// 3. GET /api/ai/extraction-jobs/:jobId — Strictly owner teacher or admin
app.get('/api/ai/extraction-jobs/:jobId', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { jobId } = req.params;
    const registry = loadExtractionJobsRegistry();
    const job = registry[jobId];
    if (!job) {
      return res.status(404).json({ error: 'Không tìm thấy tiến trình trích xuất câu hỏi.' });
    }
    const decision = authorizeExtractionJobAccess({ caller, jobTeacherId: job.teacherId });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }
    return res.json({
      success: true,
      job: sanitizeJobForClient(job)
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi kiểm tra tiến trình trích xuất.' });
  }
});

// 4. POST /api/ai/extraction-jobs/:jobId/retry — Strictly owner teacher or admin
app.post('/api/ai/extraction-jobs/:jobId/retry', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { jobId } = req.params;
    const registry = loadExtractionJobsRegistry();
    const job = registry[jobId];
    if (!job) {
      return res.status(404).json({ error: 'Không tìm thấy tiến trình trích xuất để thử lại.' });
    }
    const decision = authorizeExtractionJobAccess({ caller, jobTeacherId: job.teacherId });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    // Reset failed chunks to pending while preserving completed chunks
    let resetCount = 0;
    for (const chunk of job.chunks) {
      if (chunk.status === 'failed' || chunk.status === 'pending') {
        chunk.status = 'pending';
        chunk.error = undefined;
        resetCount++;
      }
    }

    if (resetCount === 0 && job.status === 'completed') {
      return res.json({
        success: true,
        message: 'Tất cả các phần của tài liệu đã được trích xuất hoàn tất.',
        job: sanitizeJobForClient(job)
      });
    }

    job.status = 'processing';
    job.error = undefined;
    job.updatedAt = new Date().toISOString();
    saveExtractionJobsRegistry(registry);

    if (req.body?.waitForCompletion) {
      const finishedJob = await executeExtractionJobRunner(job.id);
      return res.json({
        success: true,
        job: sanitizeJobForClient(finishedJob)
      });
    }

    executeExtractionJobRunner(job.id).catch(err =>
      console.error(`[ExtractionJob Retry ${job.id} Error]`, err)
    );

    return res.json({
      success: true,
      job: sanitizeJobForClient(job)
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Không thể thử lại tiến trình trích xuất.' });
  }
});

// 5. POST /api/ai/extraction-jobs/:jobId/cancel — Strictly owner teacher or admin
app.post('/api/ai/extraction-jobs/:jobId/cancel', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const { jobId } = req.params;
    const registry = loadExtractionJobsRegistry();
    const job = registry[jobId];
    if (!job) {
      return res.status(404).json({ error: 'Không tìm thấy tiến trình trích xuất.' });
    }
    const decision = authorizeExtractionJobAccess({ caller, jobTeacherId: job.teacherId });
    if (!decision.allowed) {
      return res.status(decision.statusCode).json({ error: decision.error });
    }

    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    saveExtractionJobsRegistry(registry);

    return res.json({
      success: true,
      job: sanitizeJobForClient(job)
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Không thể hủy tiến trình trích xuất.' });
  }
});

// 6. POST /api/ai/extract-questions — Strictly requires verified teacher/admin
const handleExtractQuestions = async (req: express.Request, res: express.Response) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const callerUid = caller.uid;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rateCheck = checkRateLimit(`ai_extract_${callerUid}_${ip}`, 25, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: 'Quá nhiều yêu cầu trích xuất AI trong thời gian ngắn. Vui lòng chờ vài phút.'
      });
    }

    const quota = checkAndIncrementAiQuota(callerUid);
    if (!quota.allowed) {
      return res.status(429).json({ error: quota.error });
    }

    const job = await initializeExtractionJobFromRequest({
      callerUid,
      documentId: req.body.documentId,
      fileData: req.body.fileData,
      fileUrl: req.body.fileUrl,
      storagePath: req.body.storagePath,
      fileName: req.body.fileName,
      fileType: req.body.fileType,
      rawText: req.body.rawText,
      subjectId: req.body.subjectId,
      subjectName: req.body.subjectName,
      gradeHint: req.body.gradeHint,
      mode: req.body.mode
    });

    const finishedJob = await executeExtractionJobRunner(job.id);

    if (finishedJob.status === 'failed' && finishedJob.extractedQuestionsCount === 0) {
      return res.status(500).json({
        error: finishedJob.error || 'Không thể trích xuất câu hỏi từ tài liệu bằng AI.',
        jobId: finishedJob.id,
        job: sanitizeJobForClient(finishedJob)
      });
    }

    return res.json({
      success: true,
      jobId: finishedJob.id,
      mode: finishedJob.mode,
      modelUsed: finishedJob.modelUsed,
      totalChunks: finishedJob.totalChunks,
      processedChunks: finishedJob.processedChunks,
      failedChunks: finishedJob.failedChunks,
      documentTitle: (req.body.fileName || 'Tài liệu đề thi').replace(/\.[^/.]+$/, ''),
      subjectEstimated: req.body.subjectName || 'Chung',
      totalQuestions: finishedJob.questions.length,
      extractedCount: finishedJob.questions.length,
      questions: finishedJob.questions,
      job: sanitizeJobForClient(finishedJob)
    });
  } catch (error: any) {
    console.error('[AI Extraction Error]', error);
    return res.status(500).json({
      error: error.message || 'Không thể trích xuất câu hỏi từ tài liệu bằng AI.',
      details: error.message
    });
  }
};

app.post('/api/ai/extract-questions', handleExtractQuestions);
app.post('/api/extract-questions', handleExtractQuestions);


// ==========================================
// PHASE 4: AUTOMATIC SERVER-SIDE GRADING
// ==========================================

interface GradeSubmissionRequest {
  examId?: string;
  studentId?: string;
  totalPoints?: number;
  questions: Array<{
    id: string;
    questionText: string;
    questionType: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    topicId?: string;
    topicName?: string;
    skillId?: string;
    skillName?: string;
    subjectId?: string;
    points?: number;
    options?: Array<{ id: string; text: string; isCorrect?: boolean }>;
    correctAnswer?: string | string[];
    gradingRule?: {
      exactMatch?: boolean;
      caseSensitive?: boolean;
      normalizeWhitespace?: boolean;
      acceptedAnswers?: string[];
      numericTolerance?: number;
      allowPartialCredit?: boolean;
    };
    essayRubric?: string;
  }>;
  answers: Record<string, {
    questionId: string;
    answer: string | string[];
  }>;
}

// Server-side deterministic grading engine
function gradeSingleQuestion(
  q: GradeSubmissionRequest['questions'][0],
  studentAnsObj: { questionId: string; answer: string | string[] } | undefined
): {
  questionId: string;
  questionType: string;
  studentAnswer: string | string[];
  score: number;
  maxScore: number;
  isCorrect: boolean;
  isPartial: boolean;
  needsTeacherReview: boolean;
  rubricNotes?: string;
  topicId?: string;
  topicName?: string;
  skillId?: string;
  skillName?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  subjectId?: string;
} {
  const qPoints = q.points || 1;
  const rawStudentAns = studentAnsObj?.answer;
  const studentAns = rawStudentAns !== undefined && rawStudentAns !== null ? rawStudentAns : '';
  const qType = q.questionType;

  const rule = q.gradingRule || {};
  const caseSensitive = rule.caseSensitive ?? false;
  const normalizeWs = rule.normalizeWhitespace ?? true;
  const numericTolerance = rule.numericTolerance ?? 0.001;
  const acceptedAnswers = rule.acceptedAnswers || [];
  const allowPartial = rule.allowPartialCredit ?? true;

  const cleanStr = (val: any): string => {
    let str = String(val ?? '');
    if (normalizeWs) {
      str = str.replace(/\s+/g, ' ').trim();
    }
    if (!caseSensitive) {
      str = str.toLowerCase();
    }
    return str;
  };

  // 1. Single Choice
  if (qType === 'single_choice') {
    const correctOpt = q.options?.find(o => o.isCorrect)?.id || (typeof q.correctAnswer === 'string' ? q.correctAnswer : '');
    const isCorr = cleanStr(studentAns) === cleanStr(correctOpt);
    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 2. Multiple Choice (Supports Partial Credit)
  if (qType === 'multiple_choice') {
    const correctIds = (q.options?.filter(o => o.isCorrect).map(o => o.id) ||
      (Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer].filter(Boolean))).map(id => cleanStr(id));
    
    const studentIds = (Array.isArray(studentAns) ? studentAns : [studentAns].filter(Boolean)).map(id => cleanStr(id));

    if (correctIds.length === 0) {
      return {
        questionId: q.id,
        questionType: qType,
        studentAnswer: studentAns,
        score: 0,
        maxScore: qPoints,
        isCorrect: false,
        isPartial: false,
        needsTeacherReview: false,
        topicId: q.topicId,
        topicName: q.topicName,
        skillId: q.skillId,
        skillName: q.skillName,
        difficulty: q.difficulty,
        subjectId: q.subjectId
      };
    }

    const correctSelected = studentIds.filter(id => correctIds.includes(id)).length;
    const incorrectSelected = studentIds.filter(id => !correctIds.includes(id)).length;

    let earnedScore = 0;
    let isCorr = false;
    let isPartial = false;

    if (correctSelected === correctIds.length && incorrectSelected === 0) {
      earnedScore = qPoints;
      isCorr = true;
    } else if (allowPartial && correctSelected > 0 && incorrectSelected === 0) {
      earnedScore = Number(((correctSelected / correctIds.length) * qPoints).toFixed(2));
      isPartial = true;
    } else if (allowPartial && correctSelected > incorrectSelected) {
      earnedScore = Number((((correctSelected - incorrectSelected) / correctIds.length) * qPoints).toFixed(2));
      earnedScore = Math.max(0, earnedScore);
      isPartial = earnedScore > 0;
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: earnedScore,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 3. True / False
  if (qType === 'true_false') {
    const canonicalAns = cleanStr(q.correctAnswer || (q.options?.find(o => o.isCorrect)?.id));
    const cleanStudent = cleanStr(studentAns);
    // Support boolean terms true/false, dung/sai, 1/0
    const normalizeTf = (val: string) => {
      if (['true', 'dung', 'đúng', '1', 't'].includes(val)) return 'true';
      if (['false', 'sai', '0', 'f'].includes(val)) return 'false';
      return val;
    };
    const isCorr = normalizeTf(cleanStudent) === normalizeTf(canonicalAns) && cleanStudent !== '';

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 4. Numeric Answers (Supports Numeric Tolerance, scientific notation, comma/dot decimals)
  if (qType === 'numeric') {
    const parseNum = (v: any): number => {
      if (typeof v === 'number') return v;
      const str = String(v ?? '').trim().replace(',', '.');
      return parseFloat(str);
    };

    const targetNum = parseNum(q.correctAnswer);
    const studentNum = parseNum(studentAns);
    const isValidStudentNum = !isNaN(studentNum) && String(studentAns).trim() !== '';

    let isCorr = false;
    if (isValidStudentNum && !isNaN(targetNum)) {
      const diff = Math.abs(studentNum - targetNum);
      isCorr = diff <= numericTolerance;
    }

    // Also check accepted alternatives if any
    if (!isCorr && isValidStudentNum && acceptedAnswers.length > 0) {
      for (const alt of acceptedAnswers) {
        const altNum = parseNum(alt);
        if (!isNaN(altNum) && Math.abs(studentNum - altNum) <= numericTolerance) {
          isCorr = true;
          break;
        }
      }
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 5. Fill in the blank & Short answer (Exact match, whitespace normalization, case matching, accepted alternatives)
  if (qType === 'fill_in_the_blank' || qType === 'short_answer') {
    const targetStr = cleanStr(q.correctAnswer);
    const cleanStudent = cleanStr(studentAns);
    const allAccepted = [targetStr, ...acceptedAnswers.map(cleanStr)].filter(Boolean);

    let isCorr = false;
    if (cleanStudent !== '') {
      isCorr = allAccepted.some(acc => {
        if (rule.exactMatch) {
          return cleanStudent === acc;
        }
        return cleanStudent === acc || cleanStudent.includes(acc) || acc.includes(cleanStudent);
      });
    }

    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: isCorr ? qPoints : 0,
      maxScore: qPoints,
      isCorrect: isCorr,
      isPartial: false,
      needsTeacherReview: false,
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // 6. Essay questions: Teacher grades manually; AI provides suggestions based on rubric; never overrides teacher
  if (qType === 'essay') {
    return {
      questionId: q.id,
      questionType: qType,
      studentAnswer: studentAns,
      score: 0, // Pending teacher manual review & confirmation
      maxScore: qPoints,
      isCorrect: false,
      isPartial: false,
      needsTeacherReview: true,
      rubricNotes: q.essayRubric || 'Chấm điểm tự luận theo thang điểm và hướng dẫn giáo viên.',
      topicId: q.topicId,
      topicName: q.topicName,
      skillId: q.skillId,
      skillName: q.skillName,
      difficulty: q.difficulty,
      subjectId: q.subjectId
    };
  }

  // Fallback
  return {
    questionId: q.id,
    questionType: qType,
    studentAnswer: studentAns,
    score: 0,
    maxScore: qPoints,
    isCorrect: false,
    isPartial: false,
    needsTeacherReview: false,
    topicId: q.topicId,
    topicName: q.topicName,
    skillId: q.skillId,
    skillName: q.skillName,
    difficulty: q.difficulty,
    subjectId: q.subjectId
  };
}

// Server endpoint for LaTeX-to-Exercise conversion (Teacher/Admin only + rate limited)
app.post('/api/ai/parse-latex', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const rateCheck = checkRateLimit(`ai_latex_${caller.uid}`, 30, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Quá nhiều yêu cầu chuyển đổi LaTeX. Vui lòng chờ vài phút.' });
    }
    const {
      latexSource,
      subjectId = 'math',
      grade = '12',
      assetUrlMap,
    } = req.body || {};
    if (!latexSource || typeof latexSource !== 'string' || !latexSource.trim()) {
      return res.status(400).json({ error: 'Nội dung LaTeX không được để trống.' });
    }

    const det = parseLatexDeterministic(latexSource, assetUrlMap);
    const warnings = det.warnings.map((w) => w.message);

    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        success: true,
        questions: det.questions,
        stimulusGroups: det.stimulusGroups,
        warnings: [...warnings, 'Sử dụng bộ phân tích LaTeX chuẩn (chưa cấu hình GEMINI_API_KEY).'],
      });
    }

    const prompt = `Bạn là bộ chuyển đổi mã nguồn LaTeX đề thi Toán/KHTN sang bài tập tương tác chuẩn cấu trúc 10 điểm của Bộ GD&ĐT.
Hãy phân tích mã nguồn LaTeX dưới đây và trích xuất toàn bộ các câu hỏi.

NGUYÊN TẮC BẮT BUỘC:
1. BẢO TOÀN NỮA VẸN mọi công thức toán học LaTeX ($...$, $$...$$, \\frac, \\sqrt, \\int, \\sum, \\lim, \\begin{cases}, \\begin{matrix}, ký hiệu Hy Lạp, chỉ số trên/dưới). KHÔNG làm mất dấu backslash \\ trong công thức.
2. Nếu câu hỏi có khối hình vẽ \\begin{tikzpicture}...\\end{tikzpicture}, \\begin{axis}...\\end{axis}, hoặc \\includegraphics[...]{...}, hãy giữ nguyên mã lệnh hình vẽ đó trong trường "rawDiagrams" hoặc trong "content" để hệ thống biên dịch hình vẽ chính xác. TUYỆT ĐỐI KHÔNG tự bịa hay thay đổi tọa độ hình vẽ.
3. Phân loại chính xác từng câu hỏi vào 1 trong 3 dạng:
   - "multiple_choice" (Phần I - Trắc nghiệm 4 lựa chọn A, B, C, D; 0.25 điểm/câu)
   - "true_false" (Phần II - Trắc nghiệm Đúng/Sai gồm đúng 4 mệnh đề a, b, c, d; 1.0 điểm/câu)
   - "short_answer" (Phần III - Trả lời ngắn có đáp số từ 1 đến 4 ký tự; 0.25 điểm/câu)
4. TUYỆT ĐỐI KHÔNG tự bịa thêm câu hỏi, phương án hoặc đáp án nếu mã nguồn LaTeX không có. Nếu câu hỏi chưa có đáp án trong nguồn LaTeX, đặt "needsReview": true.

MÃ NGUỒN LATEX:
${latexSource.slice(0, 28000)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  type: { type: Type.STRING },
                  content: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        content: { type: Type.STRING },
                        isCorrect: { type: Type.BOOLEAN },
                      },
                    },
                  },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  needsReview: { type: Type.BOOLEAN },
                },
                required: ['content', 'type'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{"questions":[]}');
    const aiRawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];

    if (aiRawQuestions.length === 0) {
      return res.json({
        success: true,
        questions: det.questions,
        stimulusGroups: det.stimulusGroups,
        warnings,
      });
    }

    const mappedQuestions = aiRawQuestions.map((q: any, idx: number) => {
      const qType =
        q.type === 'true_false'
          ? 'true_false'
          : q.type === 'short_answer'
          ? 'short_answer'
          : 'multiple_choice';
      const sectionId =
        qType === 'true_false'
          ? 'part_2_tf'
          : qType === 'short_answer'
          ? 'part_3_short'
          : 'part_1_mcq';

      // Extract any TikZ / PGFPlots / includegraphics from the AI-returned content or match with deterministic question
      const detMatch = det.questions[idx];
      const diagExtract = extractAndRenderLatexDiagrams(
        String(q.content || ''),
        idx + 1,
        assetUrlMap
      );
      const diagrams =
        diagExtract.diagrams.length > 0
          ? diagExtract.diagrams
          : detMatch?.diagrams || [];
      const diagWarnings = diagExtract.warnings;

      const imageUrls: string[] = [];
      for (const d of diagrams) {
        if (d.imageUrl) imageUrls.push(d.imageUrl);
        else if (d.svgContent) imageUrls.push(svgToDataUrl(d.svgContent));
      }

      const rawOpts = Array.isArray(q.options) ? q.options : [];
      const options = rawOpts.map((o: any, oIdx: number) => ({
        id: `ai_opt_${idx}_${oIdx}`,
        label:
          o.label ||
          (qType === 'true_false'
            ? ['a', 'b', 'c', 'd'][oIdx] || String(oIdx + 1)
            : ['A', 'B', 'C', 'D'][oIdx] || String(oIdx + 1)),
        content: String(o.content || '').trim(),
        text: String(o.content || '').trim(),
        isCorrect: Boolean(o.isCorrect),
      }));

      const statementAnswers =
        qType === 'true_false'
          ? {
              a: Boolean(options[0]?.isCorrect),
              b: Boolean(options[1]?.isCorrect),
              c: Boolean(options[2]?.isCorrect),
              d: Boolean(options[3]?.isCorrect),
            }
          : undefined;

      const hasUnresolvedDiagram = diagrams.some((d) => d.status !== 'rendered');

      return {
        tempId: `latex_ai_${Date.now()}_${idx}`,
        number: q.number || idx + 1,
        ...(detMatch?.sourceQuestionNumber
          ? { sourceQuestionNumber: detMatch.sourceQuestionNumber }
          : typeof q.number === 'number' && q.number > 0
          ? { sourceQuestionNumber: q.number }
          : {}),
        ...(detMatch?.stimulusGroupId
          ? {
              stimulusGroupId: detMatch.stimulusGroupId,
              hasSharedStimulus: true,
            }
          : {}),
        type: qType,
        questionType: qType === 'multiple_choice' ? 'single_choice' : qType,
        sectionId,
        subjectId,
        grade,
        content: diagExtract.cleanedText || String(q.content || '').trim(),
        questionText: diagExtract.cleanedText || String(q.content || '').trim(),
        options: qType === 'short_answer' ? undefined : options,
        statementAnswers,
        correctAnswer: q.correctAnswer ? String(q.correctAnswer).trim() : undefined,
        explanation: q.explanation ? String(q.explanation).trim() : '',
        diagrams: diagrams.length > 0 ? diagrams : undefined,
        images: imageUrls.length > 0 ? imageUrls : undefined,
        points: qType === 'true_false' ? 1.0 : 0.25,
        difficulty: 'medium',
        confidence: q.needsReview || hasUnresolvedDiagram ? 0.75 : 0.95,
        needsReview: Boolean(q.needsReview || hasUnresolvedDiagram || diagWarnings.length > 0),
        warnings: [
          ...(q.needsReview ? ['Cần giáo viên kiểm tra và xác nhận đáp án.'] : []),
          ...diagWarnings,
        ],
        selected: true,
      };
    });

    const reconciled = reconcileExtractedStimuli({
      questions: mappedQuestions,
      aiStimulusGroups: det.stimulusGroups,
      rawDocumentText: latexSource,
      idSeed: `latex_ai_stim_${Date.now()}`,
    });

    return res.json({
      success: true,
      questions: reconciled.questions,
      stimulusGroups: reconciled.stimulusGroups,
      warnings,
    });
  } catch (error: any) {
    console.error('[LaTeX AI Parse Error]', error);
    const fallbackDet = parseLatexDeterministic(
      req.body?.latexSource || '',
      req.body?.assetUrlMap
    );
    return res.json({
      success: true,
      questions: fallbackDet.questions,
      stimulusGroups: fallbackDet.stimulusGroups,
      warnings: [
        ...fallbackDet.warnings.map((w) => w.message),
        'Đã sử dụng bộ phân tích LaTeX chuẩn do dịch vụ AI bận.',
      ],
    });
  }
});

// Multimodal visual extraction endpoint (Teacher/Admin only + rate limited)
app.post('/api/ai/extract-visual-questions', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const rateCheck = checkRateLimit(`ai_visual_${caller.uid}`, 30, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Quá nhiều yêu cầu nhận diện hình ảnh AI. Vui lòng chờ vài phút.' });
    }
    const {
      pageImageBase64,
      mimeType = 'image/png',
      pageIndex = 0,
      subjectId = 'math',
      grade = '12',
    } = req.body || {};

    if (!pageImageBase64 || typeof pageImageBase64 !== 'string') {
      return res.status(400).json({ error: 'Thiếu dữ liệu hình ảnh trang tài liệu (pageImageBase64).' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ để nhận diện tài liệu hình ảnh/PDF.',
      });
    }

    const cleanBase64 = pageImageBase64.includes(',')
      ? pageImageBase64.split(',')[1]
      : pageImageBase64;

    const prompt = `Bạn là hệ thống OCR Toán học & Khoa học Tự nhiên chính xác cao cho nền tảng SmartExam.
Hãy phân tích hình ảnh trang đề thi (Trang ${Number(pageIndex) + 1}) và trích xuất tất cả các câu hỏi có trên trang này.

YÊU CẦU QUAN TRỌNG VỀ CÔNG THỨC VÀ HÌNH VẼ:
1. Chuyển toàn bộ công thức toán học sang cú pháp LaTeX chuẩn nằm trong cặp dấu $...$ (ví dụ: $\\frac{2x-1}{x+1}$, $\\int_{0}^{1} f(x)\\,dx$, $\\sqrt{a^2+b^2}$).
2. KHÔNG đưa phần hình vẽ vào câu chữ giả lập. Nếu một câu hỏi có kèm HÌNH VẼ (hình học phẳng, hình không gian, đồ thị hàm số, bảng biến thiên, mạch điện, sơ đồ...), hãy xác định TỌA ĐỘ BOUNDING BOX chính xác của vùng hình vẽ đó trên trang ảnh theo hệ quy chiếu chuẩn [ymin, xmin, ymax, xmax] từ 0 đến 1000 trong mảng "diagramBoxes".
   - Hãy mở rộng khung bao (padding) thêm một chút để bao trọn tất cả nhãn điểm ($A, B, C, S, O, x, y, f(x)$), số đo góc, độ dài cạnh nằm sát hình vẽ.
   - Nếu một câu hỏi có nhiều hình vẽ, trả về đầy đủ các phần tử trong "diagramBoxes".
   - TUYỆT ĐỐI KHÔNG tự vẽ lại hay thay đổi nhãn điểm của hình gốc. Hệ thống sẽ dùng tọa độ "box_2d" này để cắt nguyên vẹn hình gốc từ trang đề thi.
3. Phân loại từng câu hỏi vào 1 trong 3 dạng:
   - "multiple_choice": Trắc nghiệm 4 lựa chọn A, B, C, D (Phần I)
   - "true_false": Trắc nghiệm Đúng/Sai gồm 4 mệnh đề a, b, c, d (Phần II)
   - "short_answer": Trả lời ngắn (Phần III)
4. Nếu đề thi có gạch chân, tô đậm hoặc đánh dấu đáp án đúng thì ghi nhận vào "isCorrect" / "correctAnswer". Nếu không có đáp án trên trang, đặt "needsReview": true.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        },
        prompt,
      ],
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  type: { type: Type.STRING },
                  content: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        content: { type: Type.STRING },
                        isCorrect: { type: Type.BOOLEAN },
                      },
                    },
                  },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  needsReview: { type: Type.BOOLEAN },
                  diagramUncertain: { type: Type.BOOLEAN },
                  diagramBoxes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        box_2d: {
                          type: Type.ARRAY,
                          items: { type: Type.NUMBER },
                        },
                        caption: { type: Type.STRING },
                      },
                      required: ['box_2d'],
                    },
                  },
                },
                required: ['content', 'type'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{"questions":[]}');
    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];

    return res.json({
      success: true,
      pageIndex,
      subjectId,
      grade,
      questions: rawQuestions,
    });
  } catch (error: any) {
    console.error('[Visual Question Extraction Error]', error);
    return res.status(500).json({
      error: error?.message || 'Không thể phân tích trang tài liệu bằng AI.',
    });
  }
});

// Server endpoint for automatic grading (Teacher/Admin only — students use /api/exams/finalize-attempt)
app.post('/api/grading/auto-grade', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;
    const {
      examId,
      examTemplateType,
      resultReleaseMode,
      questions,
      answers,
      totalPoints,
    } = req.body as GradeSubmissionRequest & {
      examTemplateType?: 'standard_10pt' | 'custom';
      resultReleaseMode?: 'score_only' | 'immediate_with_answers' | 'after_exam_ends';
    };

    if (!Array.isArray(questions)) {
      return res.status(400).json({ error: 'Danh sách câu hỏi không hợp lệ.' });
    }

    // Check if this is a standardized 10-point exam or contains 4-statement True/False questions
    const isStandardOr4Stmt =
      examTemplateType === 'standard_10pt' ||
      questions.some(
        (q: any) =>
          q.sectionId ||
          q.statementAnswers ||
          ((q.type === 'true_false' || q.questionType === 'true_false') &&
            Array.isArray(q.options) &&
            q.options.length === 4)
      );

    if (isStandardOr4Stmt) {
      const normalizedQuestions = questions.map((q: any, idx: number) => {
        const rawType = String(q.type || q.questionType || 'multiple_choice').toLowerCase();
        const mappedType =
          rawType === 'single_choice'
            ? 'multiple_choice'
            : rawType === 'numeric'
            ? 'short_answer'
            : rawType;
        return {
          ...q,
          id: q.id || `q_${idx + 1}`,
          questionId: q.questionId || q.id || `q_${idx + 1}`,
          order: q.order || idx + 1,
          type: mappedType,
          content: q.content || q.questionText || '',
          points: typeof q.points === 'number' && q.points > 0 ? q.points : 0.25,
          options: Array.isArray(q.options)
            ? q.options.map((o: any, oIdx: number) => ({
                id: o.id || `opt_${idx}_${oIdx}`,
                label: o.label || (mappedType === 'true_false' ? ['a', 'b', 'c', 'd'][oIdx] : ['A', 'B', 'C', 'D'][oIdx]),
                content: o.content ?? o.text ?? '',
                isCorrect: Boolean(o.isCorrect),
              }))
            : undefined,
        };
      });

      const baseExam: any = {
        id: examId || 'exam_auto_grade',
        examTemplateType: examTemplateType || 'standard_10pt',
        resultReleaseMode: resultReleaseMode || 'immediate_with_answers',
        totalPoints: Number(totalPoints) || 10,
        questions: normalizedQuestions,
      };

      const protectedKeyDoc = examId ? await loadProtectedAnswerKeyDurable(examId) : null;
      const examWithKeys = mergeAnswerKeysIntoExamination(baseExam, protectedKeyDoc);

      const flatAnswers: Record<string, any> = {};
      if (answers && typeof answers === 'object') {
        for (const [k, v] of Object.entries(answers)) {
          if (v && typeof v === 'object' && 'answer' in (v as any)) {
            flatAnswers[k] = (v as any).answer;
          } else {
            flatAnswers[k] = v;
          }
        }
      }

      const revealCorrectAnswers = shouldRevealAnswersToStudent(examWithKeys);
      const gradingOutput = gradeExaminationSubmission(examWithKeys, flatAnswers, {
        revealCorrectAnswers,
      });

      return res.json({
        success: true,
        score: gradingOutput.totalScore,
        maxScore: gradingOutput.maxScore,
        percentage: gradingOutput.percentage,
        passed: gradingOutput.percentage >= 50,
        hasPendingReview: gradingOutput.gradingPending,
        correctCount: gradingOutput.correctCount,
        wrongCount: gradingOutput.wrongCount,
        unansweredCount: gradingOutput.unansweredCount,
        mcqCorrectCount: gradingOutput.mcqCorrectCount,
        trueFalseCorrectStatementsCount: gradingOutput.trueFalseCorrectStatementsCount,
        shortAnswerCorrectCount: gradingOutput.shortAnswerCorrectCount,
        sectionScores: gradingOutput.sectionScores,
        gradingResults: gradingOutput.gradingResults,
        questionResults: Object.values(gradingOutput.gradingResults),
      });
    }

    const questionResults = questions.map(q => {
      const studentAns = answers ? answers[q.id] : undefined;
      return gradeSingleQuestion(q, studentAns);
    });

    const calculatedScore = questionResults.reduce((sum, r) => sum + r.score, 0);
    const sumMaxScore = questionResults.reduce((sum, r) => sum + r.maxScore, 0);
    const maxScore = totalPoints || (sumMaxScore > 0 ? sumMaxScore : 10);

    // Normalize final score to totalPoints scale if sumMaxScore differs
    const finalScore = sumMaxScore > 0
      ? Number(Math.min(maxScore, (calculatedScore / sumMaxScore) * maxScore).toFixed(2))
      : 0;

    const percentage = maxScore > 0 ? Math.round((finalScore / maxScore) * 100) : 0;
    const passed = percentage >= 50;
    const hasPendingReview = questionResults.some(r => r.needsTeacherReview);

    res.json({
      success: true,
      score: finalScore,
      maxScore,
      percentage,
      passed,
      hasPendingReview,
      questionResults
    });
  } catch (error: any) {
    console.error('Auto grading error:', error);
    res.status(500).json({ error: 'Lỗi máy chủ khi chấm bài tự động.', details: error.message });
  }
});

// Endpoint: AI suggests essay score and feedback based on teacher rubric (Teacher/Admin only + rate limited)
app.post('/api/grading/essay-ai-suggestion', async (req, res) => {
  try {
    const caller = await requireTeacherOrAdmin(req, res);
    if (!caller) return;

    const rateCheck = checkRateLimit(`ai_essay_${caller.uid}`, 30, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Quá nhiều yêu cầu gợi ý chấm tự luận. Vui lòng chờ vài phút.' });
    }
    const {
      questionText,
      studentAnswer,
      maxScore = 2,
      essayRubric,
      sampleSolution
    } = req.body;

    if (!questionText || !studentAnswer) {
      return res.status(400).json({ error: 'Thiếu thông tin câu hỏi hoặc bài làm của học sinh.' });
    }

    const prompt = `Bạn là trợ lý chấm thi sư phạm khách quan và chuẩn xác.
Hãy đọc câu hỏi tự luận, hướng dẫn chấm (rubric), đáp án tham khảo (nếu có) và bài làm của học sinh để đưa ra điểm gợi ý THAM KHẢO cho giáo viên.

ĐIỀU KIỆN QUAN TRỌNG:
- Điểm này CHỈ LÀ GỢI Ý (Suggestion). Giáo viên là người quyết định điểm cuối cùng.
- Không tự suy diễn hay chấm khống.
- Thang điểm tối đa: ${maxScore}.
- Trả về JSON có cấu trúc chính xác:
  {
    "suggestedScore": number, // từ 0 đến ${maxScore}
    "criteriaMet": string[],
    "criteriaMissing": string[],
    "strengths": string,
    "weaknesses": string,
    "feedbackForStudent": string,
    "teacherNote": string
  }

CÂU HỎI:
${questionText}

HƯỚNG DẪN CHẤM / RUBRIC CỦA GIÁO VIÊN:
${essayRubric || 'Chấm theo tính đúng đắn, lập luận logic và diễn đạt.'}

ĐÁP ÁN THAM KHẢO (NẾU CÓ):
${sampleSolution || 'Không có sẵn'}

BÀI LÀM CỦA HỌC SINH:
${studentAnswer}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    const safeScore = typeof parsed.suggestedScore === 'number'
      ? Math.max(0, Math.min(maxScore, parsed.suggestedScore))
      : 0;

    res.json({
      success: true,
      suggestedScore: safeScore,
      maxScore,
      criteriaMet: parsed.criteriaMet || [],
      criteriaMissing: parsed.criteriaMissing || [],
      strengths: parsed.strengths || '',
      weaknesses: parsed.weaknesses || '',
      feedbackForStudent: parsed.feedbackForStudent || '',
      teacherNote: parsed.teacherNote || 'Điểm gợi ý từ AI theo rubric, giáo viên vui lòng duyệt trước khi chốt.'
    });
  } catch (error: any) {
    console.error('Essay AI Suggestion Error:', error);
    res.status(500).json({ error: 'Không thể tạo gợi ý chấm điểm tự luận.', details: error.message });
  }
});

// Endpoint: Gemini Learning Analysis (Authenticated + student self-scope + rate limited)
app.post('/api/ai/learning-analysis', async (req, res) => {
  try {
    const caller = await requireAuthenticatedCaller(req, res);
    if (!caller) return;

    const rateCheck = checkRateLimit(`ai_analysis_${caller.uid}`, 15, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Quá nhiều yêu cầu phân tích học tập AI. Vui lòng chờ vài phút.' });
    }

    const {
      studentName,
      studentId,
      scopeMetadata,
      hasTopicTags,
      averageScore,
      trend,
      trendDelta,
      supportReasons,
      topicStats = [],
      weaknesses = [],
      recentAttempts = [],
      questionMistakes = []
    } = req.body;

    if (!studentId) {
      return res.status(400).json({ error: 'Thiếu mã học sinh cần phân tích.' });
    }

    const analysisDecision = authorizeLearningAnalysis({
      caller,
      targetStudentId: String(studentId),
    });
    if (!analysisDecision.allowed) {
      return res.status(analysisDecision.statusCode).json({ error: analysisDecision.error });
    }

    const validAttempts = Array.isArray(recentAttempts) ? recentAttempts : [];
    const validTopics = Array.isArray(topicStats) ? topicStats : [];

    // Do NOT generate a diagnosis if there are no graded results for this student in scope
    if (validAttempts.length === 0 && validTopics.length === 0) {
      return res.status(400).json({
        error:
          'Chưa có kết quả đã chấm điểm cho lớp và môn học này (No graded results are available for this class and subject yet).'
      });
    }

    const evidenceData = {
      studentName: studentName || 'Học sinh',
      scope: {
        className: scopeMetadata?.selectedClassName || 'Lớp học',
        subjectName: scopeMetadata?.selectedSubjectName || 'Môn học',
        gradedExamsCount: scopeMetadata?.includedGradedExamsCount ?? validAttempts.length,
        gradedHomeworkCount: scopeMetadata?.includedGradedHomeworkCount ?? 0,
        averageScore10: averageScore,
        trend,
        trendDelta,
        hasTopicTags: Boolean(hasTopicTags)
      },
      supportReasons: Array.isArray(supportReasons) ? supportReasons : [],
      topicStats: validTopics.map((t: any) => ({
        topicName: t.topicName,
        subjectName: t.subjectName,
        totalQuestions: t.totalQuestions,
        correctAnswers: t.correctAnswers,
        accuracyRate: `${t.accuracyRate}%`,
        status: t.status,
        trend: t.trend
      })),
      weaknesses: (Array.isArray(weaknesses) ? weaknesses : []).map((w: any) => ({
        topicName: w.topicName,
        status: w.status,
        trend: w.trend,
        struggledDifficulty: w.struggledDifficulty,
        evidenceCount: w.evidenceCount,
        errorPatternDescription: w.errorPatternDescription
      })),
      recentAttempts: validAttempts.map((a: any) => ({
        examTitle: a.examTitle,
        score: a.score,
        maxScore: a.maxScore || 10,
        percentage: `${a.percentage}%`,
        subjectName: a.subjectName,
        date: a.submitTime || a.date || a.createdAt
      })),
      questionMistakes: (Array.isArray(questionMistakes) ? questionMistakes : []).map((q: any) => ({
        questionText: q.questionText,
        examTitle: q.examTitle,
        topicName: q.topicName || 'Chưa gắn nhãn chuyên đề',
        incorrectCount: q.incorrectCount,
        totalResponses: q.totalResponses,
        errorRate: `${q.errorRate}%`
      }))
    };

    const prompt = `Bạn là cố vấn giáo dục AI của hệ thống SmartExam.
Dưới đây là BẰNG CHỨNG KẾT QUẢ ĐÃ CHẤM ĐIỂM THỰC TẾ TRÍCH XUẤT TỪ CƠ SỞ DỮ LIỆU của học sinh ${evidenceData.studentName} trong phạm vi lớp "${evidenceData.scope.className}", môn "${evidenceData.scope.subjectName}".

NGUYÊN TẮC BẮT BUỘC:
1. TUYỆT ĐỐI KHÔNG BỊA ĐẶT điểm số, tên chuyên đề, câu hỏi hoặc chỉ số không có trong dữ liệu thực tế bên dưới.
2. MỌI NHẬN XÉT VÀ KHUYẾN NGHỊ PHẢI TRÍCH DẪN CON SỐ CỤ THỂ từ dữ liệu (ví dụ: điểm trung bình cụ thể, tên bài kiểm tra, số câu đúng/tổng số câu, tỉ lệ % chính xác).
3. Nếu "hasTopicTags": false (các câu hỏi trong đề thi chưa được gắn nhãn chuyên đề), bạn PHẢI ghi rõ rằng chẩn đoán theo chuyên đề chưa khả dụng do câu hỏi chưa gắn nhãn chuyên đề, và chỉ phân tích dựa trên điểm số bài kiểm tra và các câu hỏi sai cụ thể trong "questionMistakes".
4. Trả về JSON thuần túy theo schema:
{
  "overallSummary": string,
  "knowledgeGaps": [
    { "topicName": string, "reason": string, "evidence": string }
  ],
  "recurringMistakes": [
    { "topicName": string, "description": string, "frequency": number }
  ],
  "improvements": [
    { "topicName": string, "progress": string }
  ],
  "revisionRecommendations": [
    { "topicName": string, "suggestedStrategy": string, "priority": "high" | "medium" | "low" }
  ],
  "teacherSummary": string
}

DỮ LIỆU THỰC TẾ TỪ CƠ SỞ DỮ LIỆU:
${JSON.stringify(evidenceData, null, 2)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json({
      success: true,
      studentId,
      studentName: evidenceData.studentName,
      generatedAt: new Date().toISOString(),
      ...parsed
    });
  } catch (error: any) {
    console.error('Learning analysis error:', error);
    res.status(500).json({ error: 'Không thể phân tích học tập bằng AI.', details: error.message });
  }
});

// ============================================================================
// PHASE E.3B: "CHỮA ĐỀ" HANDWRITING PERSISTENCE MOVED TO CLIENT SDK + RULES
// Backend Admin REST write endpoints are deprecated (HTTP 410 Gone, fail-closed)
// so no stroke payloads route through Express or require Service Account / Blaze.
// ============================================================================

app.post('/api/correction/workspaces/:workspaceId/annotations/:questionDocId', async (req, res) => {
  const caller = await requireTeacherOrAdmin(req, res);
  if (!caller) return;
  return res.status(410).json({
    ok: false,
    code: 'permission_denied',
    retryable: false,
    error:
      'Tính năng lưu nét Chữa đề đã chuyển sang Firebase Client SDK trực tiếp và không còn sử dụng endpoint backend này.',
  });
});

app.delete('/api/correction/workspaces/:workspaceId', async (req, res) => {
  const caller = await requireTeacherOrAdmin(req, res);
  if (!caller) return;
  return res.status(410).json({
    ok: false,
    code: 'permission_denied',
    retryable: false,
    error:
      'Xóa vật lý không gian chữa đề qua Backend Admin REST đã ngừng hỗ trợ trong kiến trúc Client SDK.',
  });
});

// Guarantee JSON responses for any unmatched /api/* route or unhandled API error
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: `Không tìm thấy API endpoint: ${req.method} ${req.originalUrl}`
  });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api')) {
    console.error('[API Unhandled Error]', err);
    return res.status(err?.status || 500).json({
      success: false,
      error: isProduction ? 'Lỗi máy chủ nội bộ.' : (err?.message || 'Lỗi máy chủ nội bộ.')
    });
  }
  return next(err);
});

// Setup Vite middleware in dev or static files in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartExam Server running on http://0.0.0.0:${PORT} [${isProduction ? 'prod' : 'dev'}]`);
  });
}

if (!IS_VERCEL) {
  startServer().catch(console.error);
}

export { app };
export default app;
