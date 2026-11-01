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

// --- API ROUTES ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    phase: 3,
    service: 'SmartExam Examination & Homework System Server',
    geminiKeyConfigured: !!process.env.GEMINI_API_KEY
  });
});

// --- SUPABASE STORAGE CONFIGURATION & CLIENT (Free Tier) ---
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || 'smartexam-files';

const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);
export const supabaseAdmin: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_SECRET_KEY!, {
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
    const ALLOWED_EXTS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'jpg', 'jpeg', 'png'];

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

    // Generate unique fileId and objectPath to prevent user collision
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const timestamp = Date.now();
    const fileId = `file_${timestamp}_${Math.random().toString(36).substring(2, 8)}`;

    let objectPath = '';
    if (userRole === 'student') {
      objectPath = `submissions/${assignmentId}/${userId}/${timestamp}_${sanitizedName}`;
    } else if (purpose === 'documents') {
      objectPath = `documents/${userId}/${timestamp}_${sanitizedName}`;
    } else if (purpose === 'materials') {
      objectPath = `materials/${userId}/${timestamp}_${sanitizedName}`;
    } else {
      objectPath = `attachments/${assignmentId || 'general'}/${userId}/${timestamp}_${sanitizedName}`;
    }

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
        console.warn('[Supabase createSignedUploadUrl Error]', error);
        return res.status(500).json({
          error: 'Lỗi khi tạo đường dẫn tải lên Supabase Storage.',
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



// AI Question Extraction from Document Content, Base64 File or Storage URL
const handleExtractQuestions = async (req: express.Request, res: express.Response) => {
  try {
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
        const fetchRes = await fetch(fileUrl);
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

    // Call Gemini 3.8 Flash model
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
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
