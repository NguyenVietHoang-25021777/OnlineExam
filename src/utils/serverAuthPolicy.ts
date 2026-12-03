/**
 * Shared server-side authentication, authorization, and storage access-control policies
 * used by Express API routes in server.ts and verified directly by automated security tests.
 */

export type AuthoritativeRole = 'admin' | 'teacher' | 'student';

export interface AuthContext {
  uid: string;
  email: string;
  role: AuthoritativeRole;
}

export interface PolicyDecision {
  allowed: boolean;
  statusCode: number;
  error?: string;
}

export function sanitizeUidForStoragePath(uid: string): string {
  return String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function normalizeObjectPath(rawPath?: string | null): string {
  return String(rawPath || '')
    .trim()
    .replace(/^\/+/, '');
}

export function isPathTraversalAttempt(rawPath?: string | null): boolean {
  const value = String(rawPath || '');
  return (
    value.includes('..') ||
    value.includes('\\') ||
    value.includes('\0') ||
    /(%2e%2e|%2e\.|\.%2e|%5c|%00)/i.test(value)
  );
}

/**
 * Checks whether a storage object path is strictly a public-safe question illustration or
 * learning material image that may be rendered via <img src="/api/storage/download/:fileId?path=...">
 */
export function isPublicSafeImageObjectPath(rawPath?: string | null): boolean {
  const cleaned = normalizeObjectPath(rawPath);
  if (!cleaned || isPathTraversalAttempt(cleaned)) return false;
  return /^(question-images|question_images|materials)\/([a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp|gif|svg)$/i.test(
    cleaned
  );
}

/**
 * Authorizes access to exam answer key read/write endpoints.
 * Never trusts client-supplied role parameters; requires verified teacher/admin auth
 * and enforces exam ownership (unless admin).
 */
export function authorizeAnswerKeyAccess(params: {
  caller: AuthContext | null;
  examTeacherId?: string | null;
}): PolicyDecision {
  const { caller, examTeacherId } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập để truy cập bảng đáp án.',
    };
  }
  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Học sinh không có quyền xem hoặc chỉnh sửa bảng đáp án.',
    };
  }
  if (
    caller.role !== 'admin' &&
    examTeacherId &&
    examTeacherId !== caller.uid
  ) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Bạn chỉ có quyền quản lý đáp án của đề thi do mình tạo.',
    };
  }
  return { allowed: true, statusCode: 200 };
}

/**
 * Authorizes admin bootstrap endpoint.
 * Rejects unauthenticated callers and any non-admin user; never permits self-promotion.
 */
export function authorizeAdminBootstrap(params: {
  caller: AuthContext | null;
  bootstrapLocked: boolean;
}): PolicyDecision {
  if (params.bootstrapLocked) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Quy trình khởi tạo Quản trị viên ban đầu đã bị khóa vĩnh viễn.',
    };
  }
  if (!params.caller || !params.caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu xác thực tài khoản Quản trị viên hợp lệ.',
    };
  }
  if (params.caller.role !== 'admin') {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Từ chối truy cập: Chỉ Quản trị viên được ủy quyền mới có thể thực hiện thao tác này.',
    };
  }
  return { allowed: true, statusCode: 200 };
}

/**
 * Authorizes signed download URL generation for Supabase Storage private objects.
 */
export function authorizeStorageDownload(params: {
  caller: AuthContext | null;
  objectPath: string;
}): PolicyDecision {
  const { caller } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập để tải tài liệu.',
    };
  }
  const objectPath = normalizeObjectPath(params.objectPath);
  if (!objectPath || isPathTraversalAttempt(objectPath)) {
    return {
      allowed: false,
      statusCode: 400,
      error: 'Đường dẫn tệp không hợp lệ.',
    };
  }

  const lowerPath = objectPath.toLowerCase();

  // Protected server-only answer keys and authoritative attempts MUST NEVER be downloaded via generic signed download endpoint
  if (
    lowerPath.startsWith('private/') ||
    lowerPath.includes('exam-answer-keys') ||
    lowerPath.includes('answer_keys') ||
    lowerPath.includes('exam-attempts') ||
    lowerPath.includes('teacher_private')
  ) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Không được phép tải trực tiếp tệp đáp án hoặc dữ liệu nội bộ.',
    };
  }

  if (caller.role === 'admin') {
    return { allowed: true, statusCode: 200 };
  }

  const safeUid = sanitizeUidForStoragePath(caller.uid);

  if (caller.role === 'student') {
    // Students cannot read teacher exam-source documents used for AI extraction
    if (lowerPath.startsWith('exam-documents/') || lowerPath.startsWith('documents/')) {
      return {
        allowed: false,
        statusCode: 403,
        error: 'Truy cập bị từ chối: Học sinh không có quyền truy cập tài liệu đề gốc của giáo viên.',
      };
    }

    // Students may only download their own homework submissions
    if (lowerPath.startsWith('submissions/') || lowerPath.startsWith('homework/submissions/')) {
      const segments = objectPath.split('/');
      const ownsSubmissionPath = segments.includes(safeUid) || segments.includes(caller.uid);
      if (!ownsSubmissionPath) {
        return {
          allowed: false,
          statusCode: 403,
          error: 'Truy cập bị từ chối: Bạn chỉ có thể tải tệp bài nộp của chính mình.',
        };
      }
    }

    return { allowed: true, statusCode: 200 };
  }

  // Teacher role: can download attachments, materials, question images, submissions, and own exam-documents
  if (lowerPath.startsWith('exam-documents/')) {
    const segments = objectPath.split('/');
    const ownerSegment = segments[1] || '';
    if (ownerSegment && ownerSegment !== safeUid && ownerSegment !== caller.uid) {
      return {
        allowed: false,
        statusCode: 403,
        error: 'Truy cập bị từ chối: Bạn chỉ có thể tải tài liệu nguồn do chính mình tải lên.',
      };
    }
  }

  return { allowed: true, statusCode: 200 };
}

/**
 * Authorizes deleting a file from Supabase Storage / server registry.
 */
export function authorizeStorageDelete(params: {
  caller: AuthContext | null;
  objectPath?: string;
  recordUploadedBy?: string | null;
}): PolicyDecision {
  const { caller, recordUploadedBy } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập để xóa tệp.',
    };
  }
  const objectPath = normalizeObjectPath(params.objectPath);
  if (objectPath && isPathTraversalAttempt(objectPath)) {
    return {
      allowed: false,
      statusCode: 400,
      error: 'Đường dẫn tệp không hợp lệ.',
    };
  }
  const lowerPath = objectPath.toLowerCase();
  if (
    lowerPath.startsWith('private/') ||
    lowerPath.includes('exam-answer-keys') ||
    lowerPath.includes('answer_keys') ||
    lowerPath.includes('exam-attempts') ||
    lowerPath.includes('teacher_private')
  ) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Không được phép xóa trực tiếp tệp đáp án hệ thống.',
    };
  }

  if (caller.role === 'admin') {
    return { allowed: true, statusCode: 200 };
  }

  const safeUid = sanitizeUidForStoragePath(caller.uid);
  const pathSegments = objectPath ? objectPath.split('/') : [];
  const ownsByPath =
    pathSegments.length > 0 &&
    (pathSegments.includes(safeUid) || pathSegments.includes(caller.uid));
  const ownsByRecord = Boolean(recordUploadedBy && recordUploadedBy === caller.uid);

  if (caller.role === 'student') {
    if (!ownsByRecord && !ownsByPath) {
      return {
        allowed: false,
        statusCode: 403,
        error: 'Truy cập bị từ chối: Bạn chỉ có quyền xóa tệp do chính mình tải lên.',
      };
    }
    return { allowed: true, statusCode: 200 };
  }

  // Teacher: must own the file (by uploader record or path) or be deleting a student submission under their management
  if (
    ownsByRecord ||
    ownsByPath ||
    lowerPath.startsWith('submissions/') ||
    lowerPath.startsWith('attachments/')
  ) {
    return { allowed: true, statusCode: 200 };
  }

  return {
    allowed: false,
    statusCode: 403,
    error: 'Truy cập bị từ chối: Bạn không có quyền xóa tệp thuộc giáo viên khác.',
  };
}

/**
 * Authorizes viewing/retrying/cancelling an AI extraction job.
 */
export function authorizeExtractionJobAccess(params: {
  caller: AuthContext | null;
  jobTeacherId?: string | null;
}): PolicyDecision {
  const { caller, jobTeacherId } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập tài khoản giáo viên.',
    };
  }
  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Chỉ giáo viên hoặc quản trị viên mới có quyền sử dụng tính năng trích xuất AI.',
    };
  }
  if (caller.role !== 'admin' && jobTeacherId && jobTeacherId !== caller.uid) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Bạn không có quyền truy cập tiến trình trích xuất của giáo viên khác.',
    };
  }
  return { allowed: true, statusCode: 200 };
}

/**
 * Authorizes AI learning analysis requests: students may only analyze their own profile.
 */
export function authorizeLearningAnalysis(params: {
  caller: AuthContext | null;
  targetStudentId: string;
}): PolicyDecision {
  const { caller, targetStudentId } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập để sử dụng phân tích học tập AI.',
    };
  }
  if (caller.role === 'student' && targetStudentId !== caller.uid) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Học sinh chỉ có thể xem phân tích học tập của chính mình.',
    };
  }
  return { allowed: true, statusCode: 200 };
}

export function isValidAttemptIdFormat(attemptId?: string | null): boolean {
  return (
    typeof attemptId === 'string' &&
    attemptId.length >= 4 &&
    attemptId.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(attemptId)
  );
}

/**
 * Authorizes an exam attempt finalization request against verified caller identity,
 * existing attempt ownership, examId binding, and post-finalization immutability.
 */
export function authorizeAttemptFinalization(params: {
  caller: AuthContext | null;
  attemptId: string;
  requestedExamId: string;
  requestedStudentId?: string;
  requestedStudentUid?: string;
  existingAttempt?: {
    id?: string;
    examId?: string;
    studentId?: string;
    studentUid?: string;
    userId?: string;
    status?: string;
  } | null;
}): PolicyDecision & { isAlreadyFinalized?: boolean } {
  const {
    caller,
    attemptId,
    requestedExamId,
    requestedStudentId,
    requestedStudentUid,
    existingAttempt,
  } = params;

  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập hợp lệ để nộp bài thi.',
    };
  }

  if (!isValidAttemptIdFormat(attemptId)) {
    return {
      allowed: false,
      statusCode: 400,
      error: 'Mã lượt làm bài (attemptId) không hợp lệ.',
    };
  }

  const isStaff = caller.role === 'teacher' || caller.role === 'admin';

  if (!isStaff) {
    const requestedMatchesCaller =
      (!requestedStudentUid || requestedStudentUid === caller.uid) &&
      (!requestedStudentId || requestedStudentId === caller.uid);
    if (!requestedMatchesCaller) {
      return {
        allowed: false,
        statusCode: 403,
        error: 'Truy cập bị từ chối: Bạn không có quyền nộp bài làm của học sinh khác.',
      };
    }
  }

  if (existingAttempt) {
    if (
      existingAttempt.examId &&
      requestedExamId &&
      existingAttempt.examId !== requestedExamId
    ) {
      return {
        allowed: false,
        statusCode: 403,
        error: 'Truy cập bị từ chối: Mã bài làm không khớp với kỳ thi đang nộp.',
      };
    }

    if (!isStaff) {
      const ownerIds = new Set(
        [existingAttempt.studentId, existingAttempt.studentUid, existingAttempt.userId]
          .filter(Boolean)
          .map(String)
      );
      if (ownerIds.size > 0 && !ownerIds.has(caller.uid)) {
        return {
          allowed: false,
          statusCode: 403,
          error: 'Truy cập bị từ chối: Bài làm này thuộc về tài khoản học sinh khác.',
        };
      }
    }

    const st = String(existingAttempt.status || '');
    if (st === 'submitted' || st === 'graded' || st === 'timeout') {
      return {
        allowed: false,
        statusCode: 409,
        isAlreadyFinalized: true,
        error: 'Lượt làm bài này đã được nộp và khóa điểm, không thể chỉnh sửa hoặc nộp lại.',
      };
    }
  }

  return { allowed: true, statusCode: 200 };
}
