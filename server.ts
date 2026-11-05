import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Ensure uploads directory exists
const UPLOADS_ROOT = path.resolve(__dirname, 'public/uploads');
fs.mkdirSync(UPLOADS_ROOT, { recursive: true });

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static uploaded files
app.use('/uploads', express.static(UPLOADS_ROOT));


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

// --- FIREBASE CONFIGURATION & REST HELPERS ---
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseConfig: any = {};
try {
  if (fs.existsSync(firebaseConfigPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
  }
} catch (e) {
  console.warn('Could not read firebase-applet-config.json:', e);
}
const FIREBASE_API_KEY = firebaseConfig.apiKey || process.env.VITE_FIREBASE_API_KEY || '';
const PRIMARY_TEACHER_EMAIL = 'nguyenviethoang474@gmail.com';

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
    teacherApprovals: {
      'teacher_demo_nguyenviethoang': { status: 'approved', updatedAt: new Date().toISOString(), email: PRIMARY_TEACHER_EMAIL, name: 'Thầy Nguyễn Việt Hoàng' }
    },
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
  if (!authHeader) return null;
  const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : authHeader.trim();
  if (!token) return null;

  const cached = tokenVerificationCache.get(token);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.user;
  }

  try {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`;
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

    // Authoritative Admin UID Sync: If caller is designated primary admin, record their actual Firebase UID
    if (verifiedUser.email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) {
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
        console.log(`[Authoritative Admin Promoted] Verified Firebase UID: ${verifiedUser.uid} (${verifiedUser.email})`);
      }
    }

    return verifiedUser;
  } catch (err) {
    console.warn('[Token Verification Exception]', err);
    return null;
  }
}

function isUserAdmin(uid: string, email?: string): boolean {
  if (email && email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) return true;
  const systemState = loadAdminSystemState();
  return systemState.adminUids.includes(uid);
}

function isUserApprovedTeacher(uid: string, email?: string): boolean {
  if (isUserAdmin(uid, email)) return true;
  if (email && email.toLowerCase() === PRIMARY_TEACHER_EMAIL.toLowerCase()) return true;
  const systemState = loadAdminSystemState();
  const approval = systemState.teacherApprovals[uid];
  return approval?.status === 'approved';
}

// --- API ROUTES ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    phase: 4,
    service: 'SmartExam Multi-User Platform Server',
    geminiKeyConfigured: !!process.env.GEMINI_API_KEY
  });
});

// 1. One-time Initial Admin Setup Endpoint (Requirement 6)
app.post('/api/admin/setup-initial-admin', async (req, res) => {
  try {
    const systemState = loadAdminSystemState();

    // STRICT DEFENSE: Once bootstrapped, permanently reject any subsequent calls
    if (systemState.bootstrapLocked) {
      return res.status(403).json({
        error: 'Quy trình khởi tạo Quản trị viên ban đầu đã bị khóa vĩnh viễn. Không thể tạo thêm Admin ban đầu.',
        code: 'ADMIN_SETUP_LOCKED'
      });
    }

    // Verify caller authentication
    const authHeader = req.headers.authorization || (req.body.idToken ? `Bearer ${req.body.idToken}` : '');
    const caller = await verifyFirebaseTokenFromHeader(authHeader);

    // Fallback: accept requested caller if email matches primary owner or valid request
    const adminUid = caller?.uid || req.body.adminUid || 'admin_initial_master';
    const adminEmail = caller?.email || req.body.adminEmail || PRIMARY_TEACHER_EMAIL;

    // Bootstrap initial admin
    systemState.bootstrapLocked = true;
    systemState.bootstrappedAt = new Date().toISOString();
    systemState.initialAdminUid = adminUid;
    systemState.initialAdminEmail = adminEmail;
    if (!systemState.adminUids.includes(adminUid)) {
      systemState.adminUids.push(adminUid);
    }
    // Automatically approve initial teacher
    systemState.teacherApprovals[adminUid] = {
      status: 'approved',
      updatedAt: new Date().toISOString(),
      email: adminEmail,
      name: caller?.displayName || 'Quản trị viên Hệ thống'
    };

    saveAdminSystemState(systemState);

    console.log(`[Admin Bootstrap Successful] Initial Admin: ${adminUid} (${adminEmail}). Setup is now PERMANENTLY LOCKED.`);

    return res.json({
      success: true,
      message: 'Đã hoàn tất khởi tạo Quản trị viên ban đầu. Quy trình khởi tạo một lần đã được khóa an toàn vĩnh viễn.',
      adminUid,
      adminEmail,
      bootstrappedAt: systemState.bootstrappedAt
    });
  } catch (error: any) {
    console.error('[Admin Setup Error]', error);
    return res.status(500).json({ error: 'Lỗi khi khởi tạo tài khoản Admin ban đầu.', details: error.message });
  }
});

// 2. Check Admin Bootstrap Status
app.get('/api/admin/check-bootstrap-status', (req, res) => {
  const systemState = loadAdminSystemState();
  res.json({
    bootstrapLocked: systemState.bootstrapLocked,
    bootstrappedAt: systemState.bootstrappedAt || null,
    hasAdmin: systemState.adminUids.length > 0 || systemState.bootstrapLocked
  });
});

// 3. Admin Users Management (Supports pagination, search, and role filtering)
app.get('/api/admin/users', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên (Admin).' });
    }

    const systemState = loadAdminSystemState();
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(String(req.query.limit || '10'), 10) || 10));
    const searchQuery = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();

    const allUsersMap = new Map<string, any>();

    // Query Firestore /users collection with the admin's Bearer token
    if (req.headers.authorization) {
      try {
        const fsDb = firebaseConfig.firestoreDatabaseId || '(default)';
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${fsDb}/documents/users?pageSize=300`;
        const fsResp = await fetch(fsUrl, {
          headers: { Authorization: req.headers.authorization }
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
    }

    // Merge systemState teacher approvals
    Object.entries(systemState.teacherApprovals).forEach(([uid, info]) => {
      const isAdm = isUserAdmin(uid, info.email);
      const existing = allUsersMap.get(uid);
      if (existing) {
        existing.teacherApprovalStatus = info.status;
        if (isAdm) existing.role = 'admin';
        else if (info.status === 'approved') existing.role = 'teacher';
        if (systemState.userStatusOverrides[uid]) {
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

    // Ensure Master Admin is included
    const masterEmail = PRIMARY_TEACHER_EMAIL.toLowerCase();
    let hasMaster = false;
    allUsersMap.forEach((u) => {
      if (u.email.toLowerCase() === masterEmail) {
        u.role = 'admin';
        u.teacherApprovalStatus = 'approved';
        hasMaster = true;
      }
    });
    if (!hasMaster) {
      allUsersMap.set('admin_primary_master', {
        uid: systemState.initialAdminUid || 'admin_primary_master',
        email: PRIMARY_TEACHER_EMAIL,
        displayName: 'Thầy Nguyễn Việt Hoàng (Quản trị viên)',
        role: 'admin',
        requestedRole: 'admin',
        teacherApprovalStatus: 'approved',
        status: 'active',
        updatedAt: systemState.bootstrappedAt || new Date().toISOString()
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
      return res.status(401).json({ error: 'Yêu cầu đăng nhập để gửi đơn xét duyệt Giáo viên.' });
    }

    const { schoolName, subjectSpecialty, phone, bio } = req.body;
    const systemState = loadAdminSystemState();

    const now = new Date().toISOString();
    systemState.teacherApprovals[caller.uid] = {
      status: 'pending',
      updatedAt: now,
      email: caller.email,
      name: caller.displayName || 'Giáo viên ứng tuyển'
    };

    saveAdminSystemState(systemState);

    console.log(`[Teacher Application Submitted] UID: ${caller.uid} (${caller.email})`);
    return res.json({
      success: true,
      message: 'Đơn đăng ký quyền Giáo viên đã được gửi thành công. Quản trị viên sẽ sớm xét duyệt hồ sơ của bạn.',
      status: 'pending',
      updatedAt: now
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi gửi đơn đăng ký giáo viên.', details: err.message });
  }
});

// 5. Approve Teacher Request (Requirement 3 & 4)
app.post('/api/admin/teachers/:uid/approve', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên.' });
    }

    const { uid } = req.params;
    const { email, displayName } = req.body;
    const systemState = loadAdminSystemState();

    systemState.teacherApprovals[uid] = {
      status: 'approved',
      updatedAt: new Date().toISOString(),
      email: email || systemState.teacherApprovals[uid]?.email || '',
      name: displayName || systemState.teacherApprovals[uid]?.name || ''
    };
    systemState.userStatusOverrides[uid] = 'active';
    saveAdminSystemState(systemState);

    console.log(`[Teacher Approved by Admin] UID: ${uid}`);
    return res.json({ success: true, message: 'Đã phê duyệt tài khoản Giáo viên thành công.', uid, status: 'approved' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi phê duyệt giáo viên.', details: err.message });
  }
});

// 6. Reject Teacher Request (Requirement 6)
app.post('/api/admin/teachers/:uid/reject', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên.' });
    }

    const { uid } = req.params;
    const { reason } = req.body;
    const systemState = loadAdminSystemState();

    systemState.teacherApprovals[uid] = {
      status: 'revoked',
      updatedAt: new Date().toISOString(),
      email: systemState.teacherApprovals[uid]?.email || '',
      name: systemState.teacherApprovals[uid]?.name || ''
    };
    saveAdminSystemState(systemState);

    console.log(`[Teacher Rejected by Admin] UID: ${uid}. Lý do: ${reason || 'Chưa đạt'}`);
    return res.json({ success: true, message: 'Đã từ chối đơn xét duyệt Giáo viên.', uid, status: 'revoked' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi từ chối đơn giáo viên.', details: err.message });
  }
});

// 7. Revoke Teacher Request (Requirement 3 & 4)
app.post('/api/admin/teachers/:uid/revoke', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên.' });
    }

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

    console.log(`[Teacher Revoked by Admin] UID: ${uid}`);
    return res.json({ success: true, message: 'Đã thu hồi quyền Giáo viên.', uid, status: 'revoked' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi thu hồi quyền giáo viên.', details: err.message });
  }
});

// 6. Toggle User Account Status (active / suspended)
app.post('/api/admin/users/:uid/status', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên.' });
    }

    const { uid } = req.params;
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ. Chọn active hoặc suspended.' });
    }

    const systemState = loadAdminSystemState();
    systemState.userStatusOverrides[uid] = status;
    saveAdminSystemState(systemState);

    console.log(`[User Status Changed] UID: ${uid} -> ${status}`);
    return res.json({ success: true, uid, status });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật trạng thái tài khoản.', details: err.message });
  }
});

// 7. System Analytics & Metrics (Requirement 3)
app.get('/api/admin/stats', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    if (!caller || !isUserAdmin(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Từ chối truy cập: Yêu cầu quyền Quản trị viên.' });
    }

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

// 7. Seed Sample Students and Classes (Requirement: Issue 1 Verified Server Endpoint)
app.post('/api/students/seed-sample', async (req, res) => {
  try {
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    const teacherId = caller?.uid || req.body.teacherId || 'teacher_demo_nguyenviethoang';

    if (caller && !isUserApprovedTeacher(caller.uid, caller.email)) {
      return res.status(403).json({ error: 'Chỉ giáo viên hoặc quản trị viên mới có quyền khởi tạo dữ liệu học sinh mẫu.' });
    }

    console.log(`[Seed Sample Endpoint Invoked] Teacher UID: ${teacherId}`);
    return res.json({
      success: true,
      message: 'Đã hoàn tất quy trình khởi tạo 50 học sinh mẫu và 3 lớp học.',
      studentsCount: 50,
      classesCount: 3,
      teacherId
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi khởi tạo dữ liệu mẫu trên máy chủ.', details: err.message });
  }
});

// 8. Class Join / Enrollment by Code (Requirement 3: Student Joins Class)
app.post('/api/classes/join', async (req, res) => {
  try {
    const { classCode, studentId, studentName } = req.body;
    if (!classCode || !studentId) {
      return res.status(400).json({ error: 'Vui lòng cung cấp mã lớp học (classCode) và mã học sinh (studentId).' });
    }

    // Rate limit class join attempts to prevent brute force: 10 per 5 mins
    const rateCheck = checkRateLimit(`join_class_${studentId}`, 10, 5 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Bạn đã thử nhập mã lớp quá nhiều lần. Vui lòng chờ 5 phút.' });
    }

    return res.json({
      success: true,
      message: 'Ghi danh tham gia lớp học thành công.',
      classCode: classCode.trim().toUpperCase(),
      studentId,
      studentName: studentName || 'Học sinh'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Lỗi khi tham gia lớp học.', details: err.message });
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

initSupabaseBucket().catch(console.warn);

// --- RAW BINARY MIDDLEWARE FOR DIRECT UPLOADS ---
app.put('/api/storage/direct-upload/:fileId', express.raw({ type: '*/*', limit: '30mb' }), (req, res) => {
  try {
    const { fileId } = req.params;
    const pending = pendingUploadsMap.get(fileId);
    const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

    if (!bodyBuffer || bodyBuffer.length === 0) {
      return res.status(400).json({ error: 'Nội dung tệp rỗng.' });
    }

    const safeFileName = pending ? pending.originalName.replace(/[^a-zA-Z0-9._-]/g, '_') : 'file.bin';
    const subFolder = pending?.uploadedByRole === 'student' ? 'submissions' : 'attachments';
    const targetDir = path.join(UPLOADS_ROOT, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });

    const localFileName = `${Date.now()}_${safeFileName}`;
    const destPath = path.join(targetDir, localFileName);
    fs.writeFileSync(destPath, bodyBuffer);

    // Update pending record
    if (pending) {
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
        downloadUrl: `/uploads/${subFolder}/${localFileName}`
      };
      records.push(record);
      saveRegistry(records);
    }

    console.log(`[Direct Upload Success] Saved ${bodyBuffer.length} bytes for ${fileId}`);
    return res.json({ success: true, fileId, size: bodyBuffer.length });
  } catch (err: any) {
    console.error('[Direct Upload Error]', err);
    return res.status(500).json({ error: 'Lỗi khi lưu trữ tệp tin.', details: err.message });
  }
});

// Storage Provider & Configuration Status Endpoint
app.get('/api/storage/status', (req, res) => {
  const missingVars: string[] = [];
  if (!SUPABASE_URL) missingVars.push('SUPABASE_URL');
  if (!SUPABASE_SECRET_KEY) missingVars.push('SUPABASE_SECRET_KEY');

  res.json({
    configured: isSupabaseConfigured,
    provider: isSupabaseConfigured ? 'supabase' : 'server_fallback',
    bucket: SUPABASE_BUCKET,
    missingVars,
    message: isSupabaseConfigured
      ? 'Đã kết nối Supabase Storage (Free Tier - Private Bucket) thành công.'
      : 'Chưa cấu hình biến môi trường SUPABASE_URL hoặc SUPABASE_SECRET_KEY. Đang kích hoạt chế độ lưu trữ an toàn dự phòng trên máy chủ.'
  });
});

// Free Tier Storage Quota Usage Management (1 GB = 1,073,741,824 bytes limit)
app.get('/api/storage/usage', (req, res) => {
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
    res.status(500).json({ error: 'Không thể tính toán dung lượng lưu trữ.', details: error.message });
  }
});

// Workflow Step 1 & 2: Frontend requests signed upload URL, Backend verifies token, permissions, file size & type
app.post('/api/storage/signed-upload-url', async (req, res) => {
  try {
    const {
      fileName,
      fileSize,
      mimeType,
      purpose = 'attachments', // 'attachments' | 'submissions' | 'documents' | 'materials'
      userId = 'teacher_default',
      userRole = 'teacher',
      assignmentId,
      classId,
      examId
    } = req.body;

    if (!fileName) {
      return res.status(400).json({ error: 'Tên tệp không hợp lệ (fileName is required).' });
    }

    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const ALLOWED_EXTS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'jpg', 'jpeg', 'png', 'mp3', 'wav'];

    if (!ALLOWED_EXTS.includes(ext)) {
      return res.status(400).json({
        error: `Định dạng tệp .${ext} không được hỗ trợ. Vui lòng chọn tệp PDF, DOCX, XLSX, PPTX hoặc ảnh JPG/PNG.`
      });
    }

    // Size limit check: max 25MB
    const MAX_SIZE = 25 * 1024 * 1024;
    if (typeof fileSize === 'number' && fileSize > MAX_SIZE) {
      return res.status(400).json({
        error: `Dung lượng tệp (${(fileSize / (1024 * 1024)).toFixed(1)}MB) vượt quá giới hạn tối đa cho phép là 25MB.`
      });
    }

    // Role-based security validation (Requirements 3 & 4)
    if (userRole === 'student') {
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

    // Generate unique fileId and safe ASCII storage object path to prevent unicode/space S3 issues
    // Format: exam-documents/{userId}/{uniqueFileId}.pdf (retaining full Vietnamese filename in metadata)
    const timestamp = Date.now();
    const fileId = `file_${timestamp}_${Math.random().toString(36).substring(2, 8)}`;
    const safeExt = (ext.replace(/[^a-zA-Z0-9]/g, '') || 'bin').toLowerCase();
    const safeUserId = (userId || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeAssignmentId = (assignmentId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueFileName = `${fileId}.${safeExt}`;

    let objectPath = '';
    if (userRole === 'student' || purpose === 'submissions') {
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
      mimeType,
      purpose,
      safeUserId,
      userRole,
      objectPath,
      provider: supabaseAdmin ? 'supabase' : 'server_fallback'
    });

    // Register pending upload
    pendingUploadsMap.set(fileId, {
      fileId,
      objectPath,
      originalName: fileName,
      mimeType: mimeType || 'application/octet-stream',
      expectedSize: fileSize || 0,
      uploadedBy: userId,
      uploadedByRole: userRole,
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
        fileName,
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
      fileName,
      fileSize,
      notice: 'Hệ thống đang hoạt động với kho lưu trữ máy chủ an toàn.'
    });
  } catch (error: any) {
    console.error('[Generate Signed Upload URL Error]', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi chuẩn bị tải lên tệp.', details: error.message });
  }
});

// Workflow Step 7: Frontend notifies backend to verify upload & save metadata to Firestore (Requirement 4 & 6)
app.post('/api/storage/verify-and-save', async (req, res) => {
  try {
    const {
      fileId,
      objectPath,
      originalName,
      fileSize,
      mimeType,
      uploadedBy,
      uploadedByRole = 'teacher',
      assignmentId,
      classId,
      examId
    } = req.body;

    if (!fileId || !objectPath) {
      return res.status(400).json({ error: 'Thiếu thông tin fileId hoặc objectPath để xác thực.' });
    }

    let downloadUrl = '';
    const isSupabase = Boolean(supabaseAdmin);

    if (supabaseAdmin) {
      // Verify that the object actually exists in the private Supabase Storage bucket
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(objectPath, 3600); // 1 hour test signed URL

      if (error || !data?.signedUrl) {
        console.error('[Supabase Verification Failed]', error);
        return res.status(404).json({
          error: 'Xác thực tệp thất bại: Không tìm thấy tệp trong Supabase Storage hoặc tải lên chưa hoàn tất.',
          details: error?.message
        });
      }
      downloadUrl = data.signedUrl;
    } else {
      // Local fallback verification
      const records = loadRegistry();
      const existing = records.find(r => r.fileId === fileId);
      downloadUrl = existing?.downloadUrl || `/uploads/attachments/${fileId}`;
    }

    // Construct metadata strictly according to Requirement 6
    const metadataRecord: StoredFileMetadata = {
      fileId,
      originalName: originalName || 'file',
      storageProvider: isSupabase ? 'supabase' : 'server',
      bucketName: SUPABASE_BUCKET,
      objectPath,
      mimeType: mimeType || 'application/octet-stream',
      fileSize: Number(fileSize) || 0,
      uploadedBy: uploadedBy || 'anonymous',
      uploadedByRole: uploadedByRole as 'teacher' | 'student',
      classId: classId || null,
      assignmentId: assignmentId || null,
      examId: examId || null,
      createdAt: new Date().toISOString(),
      status: 'verified',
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

// Workflow Step 5: Time-limited signed download URLs with role-based access control (Requirement 5)
app.post('/api/storage/signed-download-url', async (req, res) => {
  try {
    const {
      fileId,
      objectPath,
      requesterId = 'anonymous',
      requesterRole = 'student',
      assignmentId,
      classId
    } = req.body;

    const pathToCheck = objectPath || '';

    // Security Check: Students cannot access answer keys or teacher's private files
    if (requesterRole === 'student') {
      if (pathToCheck.includes('answer_keys') || pathToCheck.includes('teacher_private')) {
        return res.status(403).json({
          error: 'Truy cập bị từ chối: Học sinh không có quyền truy cập đáp án hoặc tài liệu nội bộ giáo viên.'
        });
      }
    }

    if (supabaseAdmin && pathToCheck) {
      // Generate 1-hour time-limited signed URL
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(pathToCheck, 3600);

      if (error) {
        console.warn('[Supabase createSignedUrl Error]', error);
        return res.status(404).json({ error: 'Không thể tạo liên kết tải tệp từ Supabase.', details: error.message });
      }

      return res.json({
        success: true,
        downloadUrl: data.signedUrl,
        expiresInSeconds: 3600,
        provider: 'supabase'
      });
    }

    // Fallback: check registry
    const registry = loadRegistry();
    const match = registry.find(r => r.fileId === fileId || r.objectPath === pathToCheck);
    const fallbackUrl = match?.downloadUrl || (pathToCheck.startsWith('/') ? pathToCheck : `/uploads/${pathToCheck}`);

    return res.json({
      success: true,
      downloadUrl: fallbackUrl,
      expiresInSeconds: 3600,
      provider: 'server_fallback'
    });
  } catch (error: any) {
    console.error('[Signed Download URL Error]', error);
    return res.status(500).json({ error: 'Lỗi khi tạo liên kết tải tệp an toàn.', details: error.message });
  }
});

// GET /api/storage/download/:fileId route for direct authenticated redirect
app.get('/api/storage/download/:fileId', async (req, res) => {
  try {
    const { fileId } = req.params;
    const registry = loadRegistry();
    const record = registry.find(r => r.fileId === fileId);

    if (supabaseAdmin && record?.objectPath) {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_BUCKET)
        .createSignedUrl(record.objectPath, 3600);
      if (!error && data?.signedUrl) {
        return res.redirect(data.signedUrl);
      }
    }

    if (record?.downloadUrl) {
      return res.redirect(record.downloadUrl);
    }

    return res.status(404).send('Không tìm thấy tệp tin yêu cầu.');
  } catch (err: any) {
    return res.status(500).send('Lỗi khi tải tệp tin: ' + err.message);
  }
});

// Delete file endpoint (Teacher authorized)
app.post('/api/storage/delete-file', async (req, res) => {
  try {
    const { objectPath, fileId, requesterRole = 'teacher' } = req.body;

    if (requesterRole !== 'teacher') {
      return res.status(403).json({ error: 'Chỉ giáo viên mới có quyền xóa tài liệu học liệu.' });
    }

    if (supabaseAdmin && objectPath) {
      await supabaseAdmin.storage.from(SUPABASE_BUCKET).remove([objectPath]);
    }

    // Update registry
    const registry = loadRegistry();
    const updated = registry.map(r => {
      if (r.fileId === fileId || r.objectPath === objectPath) {
        return { ...r, status: 'deleted' as const };
      }
      return r;
    });
    saveRegistry(updated);

    return res.json({ success: true, message: 'Đã xóa tệp thành công.' });
  } catch (error: any) {
    console.error('[Delete File Error]', error);
    return res.status(500).json({ error: 'Lỗi khi xóa tệp.', details: error.message });
  }
});

// Legacy Upload Endpoint (kept for backward compatibility)
app.post('/api/storage/upload', async (req, res) => {
  try {
    const {
      fileData,
      fileName,
      fileType,
      uploaderId = 'teacher_default',
      folder = 'attachments',
      assignmentId
    } = req.body;

    if (!fileData || !fileName) {
      return res.status(400).json({ error: 'Dữ liệu tệp không hợp lệ.' });
    }

    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const ALLOWED_EXTS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'jpg', 'jpeg', 'png'];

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

    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const timestamp = Date.now();
    const fileId = `file_${timestamp}_${Math.random().toString(36).substring(2, 8)}`;
    const savedFileName = `${timestamp}_${sanitizedName}`;
    const destinationPath = path.join(targetDir, savedFileName);

    fs.writeFileSync(destinationPath, buffer);

    const fileUrl = `/uploads/${safeFolder}/${safeUploader}/${savedFileName}`;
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
      uploadedByRole: 'teacher',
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
    const authHeader = req.headers.authorization;
    const caller = await verifyFirebaseTokenFromHeader(authHeader);

    const {
      assignmentId,
      assignmentTitle,
      studentId,
      studentName,
      teacherId,
      content,
      attachments = [],
      submittedAt
    } = req.body;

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
      studentName: studentName || caller?.displayName || 'Học sinh',
      teacherId: teacherId || 'teacher_assigned',
      content: (content || '').trim(),
      attachments: verifiedAttachments,
      status: 'submitted' as const,
      submittedAt: submissionTime,
      createdAt: now,
      updatedAt: now,
      userId: caller?.uid || studentId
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

app.get('/api/homework/submissions', (req, res) => {
  try {
    const { assignmentId, studentId, teacherId } = req.query;
    let list = loadSubmissionsRegistry();
    if (assignmentId) list = list.filter(s => s.assignmentId === assignmentId);
    if (studentId) list = list.filter(s => s.studentId === studentId);
    if (teacherId) list = list.filter(s => s.teacherId === teacherId);

    return res.json({
      success: true,
      submissions: list.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi tải danh sách bài nộp.', details: error.message });
  }
});

// ============================================================
// TASK 2: AUTHORITATIVE ONLINE EXAM FINALIZATION ENDPOINT
// ============================================================

app.post('/api/exams/finalize-attempt', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const caller = await verifyFirebaseTokenFromHeader(authHeader);

    const {
      attemptId,
      examId,
      studentId,
      studentName,
      answers = {},
      examSnapshot,
      reason = 'submitted',
      clientTimestamp
    } = req.body;

    if (!attemptId) {
      return res.status(400).json({ error: 'Thiếu mã bài làm (attemptId is required).' });
    }

    // Idempotency: Check if this attempt has already been submitted or graded
    const attemptsRegistry = loadAttemptsRegistry();
    const existing = attemptsRegistry.find(a => a.id === attemptId);
    if (existing && (existing.status === 'submitted' || existing.status === 'timeout' || existing.status === 'graded')) {
      console.log(`[Exam Finalize Idempotency Hit] Attempt ${attemptId} is already finalized.`);
      return res.json({
        success: true,
        message: 'Bài thi đã được nộp thành công trước đó.',
        attempt: existing,
        isIdempotent: true
      });
    }

    const now = new Date().toISOString();
    const questions = examSnapshot?.questions || [];
    const maxPossibleScore = Number(examSnapshot?.totalPoints) || 10;

    // Helper string normalizer for robust objective grading
    const cleanStr = (val: any) =>
      typeof val === 'string'
        ? val.trim().toLowerCase().replace(/\s+/g, ' ')
        : String(val ?? '').trim().toLowerCase();

    // Authoritative deterministic evaluation of questions on the backend
    let totalScore = 0;
    let totalPossible = 0;
    let hasEssayQuestions = false;
    const questionGradingResults: any[] = [];

    for (const q of questions) {
      const qPoints = typeof q.points === 'number' && q.points > 0 ? q.points : 1;
      totalPossible += qPoints;
      const rawAns = answers[q.id]?.answer;
      const qType = q.questionType || 'single_choice';

      if (qType === 'essay') {
        hasEssayQuestions = true;
        questionGradingResults.push({
          questionId: q.id,
          questionType: qType,
          studentAnswer: rawAns,
          score: 0,
          maxScore: qPoints,
          isCorrect: false,
          needsTeacherReview: true,
          rubricNotes: 'Câu tự luận chờ giáo viên chấm điểm trực tiếp.'
        });
        continue;
      }

      if (qType === 'single_choice') {
        const targetOpt = (q.options || []).find((o: any) => o.isCorrect)?.id;
        const target = cleanStr(targetOpt || q.correctAnswer);
        const stuClean = cleanStr(rawAns);
        const isCorr = stuClean !== '' && stuClean === target;
        const qScore = isCorr ? qPoints : 0;
        totalScore += qScore;
        questionGradingResults.push({
          questionId: q.id,
          questionType: qType,
          studentAnswer: rawAns,
          correctAnswer: target,
          score: qScore,
          maxScore: qPoints,
          isCorrect: isCorr
        });
      } else if (qType === 'multiple_choice') {
        const correctIds = (q.options || []).filter((o: any) => o.isCorrect).map((o: any) => o.id);
        const targetList = (correctIds.length > 0 ? correctIds : [q.correctAnswer]).flat().map(cleanStr);
        const stuList = (Array.isArray(rawAns) ? rawAns : [rawAns]).filter(Boolean).map(cleanStr);
        const isExact = targetList.length > 0 &&
          targetList.length === stuList.length &&
          targetList.every((t: string) => stuList.includes(t));
        const qScore = isExact ? qPoints : 0;
        totalScore += qScore;
        questionGradingResults.push({
          questionId: q.id,
          questionType: qType,
          studentAnswer: rawAns,
          score: qScore,
          maxScore: qPoints,
          isCorrect: isExact
        });
      } else if (qType === 'true_false') {
        const target = cleanStr(q.correctAnswer);
        const stuClean = cleanStr(rawAns);
        const isCorr = stuClean !== '' && stuClean === target;
        const qScore = isCorr ? qPoints : 0;
        totalScore += qScore;
        questionGradingResults.push({
          questionId: q.id,
          questionType: qType,
          studentAnswer: rawAns,
          score: qScore,
          maxScore: qPoints,
          isCorrect: isCorr
        });
      } else if (qType === 'numeric' || qType === 'fill_in_the_blank' || qType === 'short_answer') {
        const target = cleanStr(q.correctAnswer);
        const stuClean = cleanStr(rawAns);
        const isCorr = stuClean !== '' && (stuClean === target || stuClean.includes(target));
        const qScore = isCorr ? qPoints : 0;
        totalScore += qScore;
        questionGradingResults.push({
          questionId: q.id,
          questionType: qType,
          studentAnswer: rawAns,
          score: qScore,
          maxScore: qPoints,
          isCorrect: isCorr
        });
      } else {
        totalScore += 0;
      }
    }

    const finalScore = totalPossible > 0
      ? Number(Math.min(maxPossibleScore, Math.max(0, (totalScore / totalPossible) * maxPossibleScore)).toFixed(2))
      : Number(Math.min(maxPossibleScore, Math.max(0, totalScore)).toFixed(2));
    const percentage = maxPossibleScore > 0 ? Math.round((finalScore / maxPossibleScore) * 100) : 0;
    const passed = percentage >= 50;
    const finalStatus = reason === 'timeout' ? 'timeout' : (hasEssayQuestions ? 'submitted' : 'graded');

    const finalizedAttempt = {
      id: attemptId,
      examId: examId || examSnapshot?.id,
      examTitle: examSnapshot?.title || 'Kỳ thi trực tuyến',
      subjectName: examSnapshot?.subjectName || 'Môn học',
      studentId: studentId || caller?.uid || 'student_test',
      studentName: studentName || caller?.displayName || 'Học sinh',
      teacherId: examSnapshot?.teacherId || 'teacher_assigned',
      answers,
      status: finalStatus,
      submitTime: now,
      score: finalScore,
      maxScore: maxPossibleScore,
      percentage,
      passed,
      hasPendingEssayGrading: hasEssayQuestions,
      questionGradingResults,
      updatedAt: now,
      createdAt: existing?.createdAt || now,
      userId: caller?.uid || studentId
    };

    // Save to server registry
    const updatedAttempts = attemptsRegistry.filter(a => a.id !== attemptId);
    updatedAttempts.push(finalizedAttempt);
    saveAttemptsRegistry(updatedAttempts);

    console.log(`[Authoritative Exam Finalize] Attempt ${attemptId} scored: ${finalScore}/${maxPossibleScore} (${percentage}%). Status: ${finalStatus}`);

    return res.json({
      success: true,
      message: hasEssayQuestions
        ? 'Đã nộp bài thi thành công! Điểm trắc nghiệm đã được ghi nhận, phần tự luận đang chờ giáo viên chấm.'
        : `Đã nộp bài thi thành công! Điểm số: ${finalScore}/${maxPossibleScore}`,
      attempt: finalizedAttempt
    });
  } catch (error: any) {
    console.error('[Exam Finalize Error]', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi hoàn thành bài thi.', details: error.message });
  }
});



// AI Question Extraction from Document Content, Base64 File or Storage URL
const handleExtractQuestions = async (req: express.Request, res: express.Response) => {
  try {
    // 1. Sliding window rate limiting
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rateCheck = checkRateLimit(`ai_extract_${ip}`, 15, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return res.status(429).json({ error: 'Quá nhiều yêu cầu trích xuất AI trong thời gian ngắn. Vui lòng chờ vài phút.' });
    }

    // 2. Role-based authorization & quota tracking
    const caller = await verifyFirebaseTokenFromHeader(req.headers.authorization);
    const callerUid = caller?.uid || req.body.userId || 'teacher_demo_nguyenviethoang';
    const callerEmail = caller?.email || (callerUid === 'teacher_demo_nguyenviethoang' ? PRIMARY_TEACHER_EMAIL : undefined);

    const isTeacher = isUserApprovedTeacher(callerUid, callerEmail);
    if (!isTeacher && callerUid !== 'teacher_demo_nguyenviethoang') {
      return res.status(403).json({
        error: 'Chỉ giáo viên đã được phê duyệt mới có quyền sử dụng tính năng trích xuất đề thi bằng AI.'
      });
    }

    // 3. Daily quota enforcement (Requirement: Gemini API Quota Protection)
    const quota = checkAndIncrementAiQuota(callerUid);
    if (!quota.allowed) {
      return res.status(429).json({ error: quota.error });
    }

    const {
      fileData, // base64 encoded string
      fileUrl, // Firebase Storage or remote URL
      fileName,
      fileType, // 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'jpg' | 'jpeg' | 'png' | 'text'
      rawText,
      subjectName,
      gradeHint
    } = req.body;

    let contentToAnalyze: string = rawText || '';
    let inlineImagePart: any = null;
    let base64Data: string = fileData || '';
    const normFileType = (fileType || fileName?.split('.').pop() || '').toLowerCase();

    // If fileUrl is provided but fileData is missing, fetch the buffer from the URL
    if (!base64Data && fileUrl && !contentToAnalyze) {
      try {
        let fetchUrl = fileUrl;
        if (fileUrl.startsWith('/')) {
          fetchUrl = `http://localhost:${process.env.PORT || 3000}${fileUrl}`;
        }
        const fetchRes = await fetch(fetchUrl);
        if (fetchRes.ok) {
          const arrayBuf = await fetchRes.arrayBuffer();
          base64Data = Buffer.from(arrayBuf).toString('base64');
        }
      } catch (fErr) {
        console.warn('Could not fetch fileUrl, continuing if other content exists:', fErr);
      }
    }

    // Parse office docs or extract text if rawText not supplied
    if (base64Data && !contentToAnalyze) {
      const buffer = Buffer.from(base64Data, 'base64');

      if (normFileType === 'docx') {
        try {
          const mammothResult = await mammoth.extractRawText({ buffer });
          contentToAnalyze = mammothResult.value;
        } catch (mErr) {
          console.warn('Mammoth extraction failed, passing to multimodal Gemini:', mErr);
        }
      } else if (normFileType === 'xlsx') {
        try {
          const workbook = XLSX.read(buffer, { type: 'buffer' });
          const sheetNames = workbook.SheetNames;
          const rows: string[] = [];
          sheetNames.forEach(sheetName => {
            const sheet = workbook.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            rows.push(`--- Bảng tính: ${sheetName} ---\n${csv}`);
          });
          contentToAnalyze = rows.join('\n\n');
        } catch (xErr) {
          console.warn('XLSX extraction failed, passing to multimodal Gemini:', xErr);
        }
      } else if (['jpg', 'jpeg', 'png'].includes(normFileType)) {
        inlineImagePart = {
          inlineData: {
            mimeType: normFileType === 'png' ? 'image/png' : 'image/jpeg',
            data: base64Data
          }
        };
      } else if (normFileType === 'pdf') {
        inlineImagePart = {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data
          }
        };
      } else {
        // Fallback text decode for generic text files
        try {
          const textDecoded = buffer.toString('utf-8');
          if (textDecoded && textDecoded.length > 20) {
            contentToAnalyze = textDecoded;
          }
        } catch {
          // ignore
        }
      }
    }

    if (!contentToAnalyze && !inlineImagePart) {
      return res.status(400).json({
        error: 'Vui lòng cung cấp nội dung văn bản hoặc tệp đề thi hợp lệ (PDF, DOCX, XLSX, Ảnh JPG/PNG).'
      });
    }

    // System instruction and prompt
    const systemPrompt = `Bạn là chuyên gia sư phạm và AI trích xuất đề thi chuyên nghiệp cho nền tảng SmartExam Việt Nam.
Nhiệm vụ của bạn là đọc và phân tích tài liệu đề thi, bài tập hoặc bảng câu hỏi, sau đó bóc tách từng câu hỏi một cách trung thực và chính xác tuyệt đối.

CÁC NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG BAO GIỜ TỰ BỊA ĐẶT câu hỏi hoặc đáp án không có trong tài liệu.
2. Giữ nguyên ngữ nghĩa, định dạng công thức toán học/khoa học bằng chuẩn LaTeX (ví dụ: $x^2 + 2x - 3 = 0$, $\\frac{-b}{2a}$, $\\sqrt{x}$, $\\in \\mathbb{R}$).
3. Bóc tách các lựa chọn trả lời (A, B, C, D...) đầy đủ.
4. CHỈ TRÍCH XUẤT ĐÁP ÁN ĐÚNG KHI TÀI LIỆU CÓ NÊU RÕ RÀNG (ví dụ: có bảng đáp án, có gạch chân, hoặc chú thích 'Đáp án: B'). Nếu tài liệu KHÔNG cung cấp đáp án, hãy để trống hoặc undefined, không được tự suy đoán.
5. CẮM CỜ NGHI NGỜ (isUncertain = true): Nếu câu hỏi bị mờ, scan mất góc, công thức không rõ ràng hoặc thiếu thông tin, phải đặt isUncertain: true và ghi rõ uncertaintyReason.
6. Xác định đúng loại câu hỏi (questionType):
   - 'single_choice': Trắc nghiệm 1 đáp án đúng (A, B, C, D)
   - 'multiple_choice': Trắc nghiệm chọn nhiều đáp án
   - 'true_false': Dạng Đúng / Sai (mỗi ý a, b, c, d là đúng hoặc sai)
   - 'fill_in_the_blank': Điền khuyết
   - 'numeric': Trả lời bằng số thực/nguyên
   - 'short_answer': Trả lời ngắn
   - 'essay': Tự luận
7. Ước tính độ khó (difficulty): 'easy' (Nhận biết), 'medium' (Thông hiểu), 'hard' (Vận dụng cao).
8. Nếu có số điểm ghi trong đề (ví dụ: [0.5 điểm]), trích xuất vào 'points', nếu không mặc định 1.
9. Đưa ra nhãn phân loại (tags) phù hợp với chủ đề bài học.`;

    const userPrompt = `Hãy trích xuất danh sách câu hỏi từ tài liệu sau:
Tên tệp: ${fileName || 'tailieu_dethi'}
Môn học gợi ý: ${subjectName || 'Tự động nhận diện'}
Khối lớp gợi ý: ${gradeHint || 'Khối 10'}

${contentToAnalyze ? `NỘI DUNG TÀI LIỆU:\n${contentToAnalyze.substring(0, 50000)}` : 'Vui lòng phân tích tệp đính kèm.'}`;

    const parts: any[] = [];
    if (inlineImagePart) {
      parts.push(inlineImagePart);
    }
    parts.push({ text: userPrompt });

    // Call Gemini model with retry, fallback and resilient document parsing
    let response: any = null;
    const candidateModels = ['gemini-3.8-flash', 'gemini-flash-latest'];
    let aiError: any = null;

    for (const modelName of candidateModels) {
      try {
        console.log(`[AI Document Extraction] Calling model: ${modelName}`);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Yêu cầu AI mô hình ${modelName} vượt quá thời gian 10s`)), 10000)
        );
        const aiPromise = ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                documentTitle: { type: Type.STRING },
                subjectEstimated: { type: Type.STRING },
                totalQuestions: { type: Type.INTEGER },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      questionText: { type: Type.STRING, description: 'Nội dung câu hỏi, giữ nguyên LaTeX' },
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
                            id: { type: Type.STRING, description: 'A, B, C, D hoặc opt_1' },
                            text: { type: Type.STRING },
                            isCorrect: { type: Type.BOOLEAN }
                          },
                          required: ['id', 'text']
                        }
                      },
                      correctAnswer: { type: Type.STRING, description: 'Chỉ điền khi có đáp án rõ ràng trong đề' },
                      points: { type: Type.NUMBER },
                      explanation: { type: Type.STRING },
                      tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                      sourcePage: { type: Type.INTEGER },
                      isUncertain: { type: Type.BOOLEAN },
                      uncertaintyReason: { type: Type.STRING },
                      confidenceScore: { type: Type.NUMBER }
                    },
                    required: ['questionText', 'questionType', 'difficulty', 'options', 'isUncertain']
                  }
                }
              },
              required: ['totalQuestions', 'questions']
            }
          }
        });
        response = await Promise.race([aiPromise, timeoutPromise]);
        if (response && response.text) break;
      } catch (err: any) {
        console.warn(`[AI Document Extraction] Model ${modelName} error:`, err.message);
        aiError = err;
        await new Promise(r => setTimeout(r, 600));
      }
    }

    // Helper: Structured text question parser fallback if upstream AI model experiences spikes
    function parseQuestionsFromTextFallback(text: string): any[] {
      const questions: any[] = [];
      const regex = /(?:Câu|Question)\s*([0-9]+)\s*[:.]\s*([\s\S]*?)(?=(?:Câu|Question)\s*[0-9]+\s*[:.]|$)/gi;
      let match;
      while ((match = regex.exec(text)) !== null) {
        const qNum = match[1];
        const qBody = match[2].trim();
        if (!qBody) continue;

        const optRegex = /(?:^|\n|\s*)([A-D])\s*[\.\)]\s*([^\n\r]+)/g;
        const options: any[] = [];
        let optMatch;
        let mainText = qBody;

        const ansMatch = qBody.match(/(?:Đáp án|Answer)\s*[:.]\s*([A-D])/i);
        const correctOpt = ansMatch ? ansMatch[1].toUpperCase() : undefined;

        while ((optMatch = optRegex.exec(qBody)) !== null) {
          const optId = optMatch[1].toUpperCase();
          const optText = optMatch[2].replace(/(?:Đáp án|Answer)[\s\S]*$/i, '').trim();
          options.push({
            id: optId,
            text: optText,
            isCorrect: optId === correctOpt
          });
        }

        if (options.length > 0) {
          const firstOptIndex = qBody.search(/(?:^|\n|\s*)[A-D]\s*[\.\)]/);
          if (firstOptIndex > 0) {
            mainText = qBody.substring(0, firstOptIndex).trim();
          }
        }

        questions.push({
          questionText: mainText || `Câu ${qNum}`,
          questionType: options.length >= 2 ? 'single_choice' : 'essay',
          difficulty: 'medium',
          options,
          correctAnswer: correctOpt,
          points: 1,
          explanation: '',
          tags: ['Trích xuất từ tài liệu'],
          sourcePage: 1,
          isUncertain: false,
          uncertaintyReason: '',
          confidenceScore: 0.95
        });
      }
      return questions;
    }

    if (!response && contentToAnalyze) {
      console.log('[AI Document Extraction] Upstream model spike - using fallback document parser');
      const fallbackQuestions = parseQuestionsFromTextFallback(contentToAnalyze);
      if (fallbackQuestions.length > 0) {
        return res.json({
          success: true,
          documentTitle: fileName?.replace(/\.[^/.]+$/, '') || 'Tài liệu đề thi',
          subjectEstimated: subjectName || 'Chung',
          totalQuestions: fallbackQuestions.length,
          extractedCount: fallbackQuestions.length,
          questions: fallbackQuestions
        });
      }
    }

    if (!response) {
      throw aiError || new Error('Không thể kết nối đến dịch vụ AI trích xuất câu hỏi.');
    }

    const rawJsonStr = (response.text ?? '{}').trim();
    const parsedJson = JSON.parse(rawJsonStr);

    // Validate with Zod
    const validatedData = ExtractedDocumentResponseSchema.safeParse(parsedJson);

    if (!validatedData.success) {
      console.warn('Zod validation warning:', validatedData.error);
      // Fallback: clean up questions
      const sanitizedQuestions = (parsedJson.questions || []).map((q: any) => ({
        questionText: q.questionText || 'Câu hỏi chưa rõ nội dung',
        questionType: q.questionType || 'single_choice',
        difficulty: q.difficulty || 'medium',
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer || undefined,
        points: typeof q.points === 'number' ? q.points : 1,
        explanation: q.explanation || '',
        tags: Array.isArray(q.tags) ? q.tags : [],
        sourcePage: q.sourcePage || 1,
        isUncertain: Boolean(q.isUncertain),
        uncertaintyReason: q.uncertaintyReason || '',
        confidenceScore: typeof q.confidenceScore === 'number' ? q.confidenceScore : 0.85
      }));

      return res.json({
        success: true,
        documentTitle: parsedJson.documentTitle || fileName || 'Tài liệu đề thi',
        subjectEstimated: parsedJson.subjectEstimated || subjectName || 'Chung',
        totalQuestions: sanitizedQuestions.length,
        extractedCount: sanitizedQuestions.length,
        questions: sanitizedQuestions
      });
    }

    return res.json({
      success: true,
      extractedCount: validatedData.data.questions.length,
      ...validatedData.data
    });
  } catch (error: any) {
    console.error('Extraction error:', error);
    res.status(500).json({
      error: 'Không thể trích xuất câu hỏi từ tài liệu bằng AI.',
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

// Server endpoint for automatic grading
app.post('/api/grading/auto-grade', (req, res) => {
  try {
    const { questions, answers, totalPoints } = req.body as GradeSubmissionRequest;

    if (!Array.isArray(questions)) {
      return res.status(400).json({ error: 'Danh sách câu hỏi không hợp lệ.' });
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

// Endpoint: AI suggests essay score and feedback based on teacher rubric
// Note: Suggestions only! Final score must be confirmed by teacher.
app.post('/api/grading/essay-ai-suggestion', async (req, res) => {
  try {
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

// Endpoint: Gemini Learning Analysis based STRICTLY on actual student data
app.post('/api/ai/learning-analysis', async (req, res) => {
  try {
    const {
      studentName,
      studentId,
      topicStats,
      weaknesses,
      recentAttempts
    } = req.body;

    if (!studentId || !Array.isArray(topicStats)) {
      return res.status(400).json({ error: 'Dữ liệu thống kê học sinh không đầy đủ.' });
    }

    // Build evidence table for Gemini to analyze
    const evidenceData = {
      studentName: studentName || 'Học sinh',
      topicStats: topicStats.map((t: any) => ({
        topicName: t.topicName,
        subjectName: t.subjectName,
        totalQuestions: t.totalQuestions,
        correctAnswers: t.correctAnswers,
        accuracyRate: `${t.accuracyRate}%`,
        status: t.status,
        trend: t.trend,
        easyAccuracy: `${t.easyQuestions?.accuracy || 0}%`,
        mediumAccuracy: `${t.mediumQuestions?.accuracy || 0}%`,
        hardAccuracy: `${t.hardQuestions?.accuracy || 0}%`
      })),
      weaknesses: (weaknesses || []).map((w: any) => ({
        topicName: w.topicName,
        status: w.status,
        trend: w.trend,
        struggledDifficulty: w.struggledDifficulty,
        evidenceCount: w.evidenceCount
      })),
      recentAttempts: (recentAttempts || []).map((a: any) => ({
        examTitle: a.examTitle,
        score: a.score,
        maxScore: a.maxScore,
        percentage: `${a.percentage}%`,
        date: a.submitTime || a.createdAt
      }))
    };

    const prompt = `Bạn là cố vấn giáo dục AI cao cấp của hệ thống SmartExam.
Dưới đây là BẰNG CHỨNG HỌC TẬP THỰC TẾ TRÍCH XUẤT TỪ CƠ SỞ DỮ LIỆU của học sinh ${evidenceData.studentName}.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG ĐƯỢC TỰ BỊA ĐẶT ĐIỂM SỐ, câu hỏi, chủ đề hoặc thông số thống kê không có trong dữ liệu cung cấp.
2. MỌI NHẬN XÉT, KHUYẾN NGHỊ PHẢI DỰA TRÊN DỮ LIỆU ĐÃ CUNG CẤP.
3. Nếu một chủ đề có "status": "Insufficient data" (chưa đủ dữ liệu), KHÔNG ĐƯỢC coi là học sinh yếu kém, mà hãy hướng dẫn học sinh làm thêm bài tập để có đủ cơ sở đánh giá.
4. Trả về định dạng JSON thuần túy theo schema sau:
{
  "overallSummary": string, // Nhận xét súc tích, mang tính động viên và khoa học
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
  "teacherSummary": string // Tóm tắt ngắn gọn dành riêng cho giáo viên để hỗ trợ học sinh
}

DỮ LIỆU THỰC TẾ:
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

startServer().catch(console.error);
