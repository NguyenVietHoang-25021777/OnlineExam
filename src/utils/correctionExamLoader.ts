import type { Examination } from '../types';
import type {
  CorrectionSaveResult,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
} from '../types/correction';
import { sanitizeExaminationForCorrection } from './correctionWorkspace';

// ============================================================================
// PHASE E.1: OWNERSHIP-SAFE EXAMINATION LOADING & DECOUPLED WORKSPACE LOADER
// ============================================================================

export type CorrectionLoadErrorKind =
  | 'permission_denied'
  | 'unauthenticated'
  | 'network_or_unavailable'
  | 'unknown';

export type CorrectionErrorScope =
  | 'examinations'
  | 'workspaces'
  | 'workspace_open';

export interface ClassifiedCorrectionError {
  kind: CorrectionLoadErrorKind;
  message: string;
  retryable: boolean;
  rawCode?: string;
}

export const WORKSPACE_PERMISSION_WARNING_MESSAGE =
  'Danh sách đề thi đã tải thành công, nhưng SmartExam chưa có quyền truy cập dữ liệu không gian chữa đề. Có thể Firestore Rules chưa được triển khai phiên bản hỗ trợ Chữa đề.';

export const WORKSPACE_PERMISSION_WARNING_GENERIC_MESSAGE =
  'SmartExam chưa có quyền truy cập dữ liệu không gian chữa đề. Có thể Firestore Rules chưa được triển khai phiên bản hỗ trợ Chữa đề.';

/**
 * Classifies Firestore / auth / network errors into actionable categories
 * without swallowing failures or conflating examination errors with workspace errors.
 */
export function classifyCorrectionLoadError(
  err: unknown,
  scope: CorrectionErrorScope
): ClassifiedCorrectionError {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '').trim()
      : '';
  const codeLower = rawCode.toLowerCase();
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : '';
  const msgLower = rawMessage.toLowerCase();

  let kind: CorrectionLoadErrorKind = 'unknown';

  if (
    codeLower === 'permission-denied' ||
    codeLower.endsWith('/permission-denied') ||
    codeLower === 'permission_denied' ||
    msgLower.includes('missing or insufficient permissions') ||
    msgLower.includes('permission-denied') ||
    msgLower.includes('permission denied')
  ) {
    kind = 'permission_denied';
  } else if (
    codeLower === 'unauthenticated' ||
    codeLower.endsWith('/unauthenticated') ||
    codeLower.startsWith('auth/') ||
    msgLower.includes('unauthenticated') ||
    msgLower.includes('phiên đăng nhập') ||
    msgLower.includes('not authenticated') ||
    msgLower.includes('token expired')
  ) {
    kind = 'unauthenticated';
  } else if (
    codeLower === 'unavailable' ||
    codeLower.endsWith('/unavailable') ||
    codeLower === 'deadline-exceeded' ||
    codeLower.endsWith('/deadline-exceeded') ||
    codeLower === 'aborted' ||
    codeLower.endsWith('/aborted') ||
    codeLower.includes('network') ||
    msgLower.includes('failed to fetch') ||
    msgLower.includes('networkerror') ||
    msgLower.includes('network error') ||
    msgLower.includes('client is offline') ||
    msgLower.includes('offline') ||
    msgLower.includes('unavailable') ||
    msgLower.includes('deadline exceeded') ||
    msgLower.includes('err_network')
  ) {
    kind = 'network_or_unavailable';
  }

  if (scope === 'examinations') {
    switch (kind) {
      case 'permission_denied':
        return {
          kind,
          message:
            'Tài khoản hiện tại chưa đủ quyền đọc danh sách đề thi trong Firestore. Vui lòng kiểm tra trạng thái tài khoản giáo viên hoặc liên hệ quản trị viên.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      case 'unauthenticated':
        return {
          kind,
          message:
            'Phiên đăng nhập đã hết hạn hoặc chưa được xác thực. Vui lòng đăng nhập lại rồi thử tải danh sách đề thi.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      case 'network_or_unavailable':
        return {
          kind,
          message:
            'Không thể kết nối tới máy chủ dữ liệu đề thi. Vui lòng kiểm tra kết nối mạng và thử lại.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      default:
        return {
          kind: 'unknown',
          message:
            rawMessage.trim() ||
            'Không thể tải danh sách đề thi do lỗi không mong muốn. Vui lòng thử lại.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
    }
  }

  if (scope === 'workspaces') {
    switch (kind) {
      case 'permission_denied':
        return {
          kind,
          message: WORKSPACE_PERMISSION_WARNING_MESSAGE,
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      case 'unauthenticated':
        return {
          kind,
          message:
            'Phiên đăng nhập đã hết hạn nên chưa thể tải trạng thái các không gian chữa đề đã mở. Vui lòng đăng nhập lại và thử lại.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      case 'network_or_unavailable':
        return {
          kind,
          message:
            'Không thể kết nối để tải trạng thái không gian chữa đề đã mở. Danh sách đề thi vẫn khả dụng — vui lòng thử tải lại khi mạng ổn định.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
      default:
        return {
          kind: 'unknown',
          message:
            rawMessage.trim() ||
            'Không thể tải thông tin không gian chữa đề đã mở lúc này. Vui lòng thử tải lại.',
          retryable: true,
          ...(rawCode ? { rawCode } : {}),
        };
    }
  }

  // scope === 'workspace_open'
  switch (kind) {
    case 'permission_denied':
      return {
        kind,
        message:
          'Không thể mở hoặc khởi tạo không gian chữa đề vì Firestore từ chối quyền truy cập (exam_correction_workspaces). Có thể Firestore Rules cho tính năng Chữa đề chưa được triển khai trên cơ sở dữ liệu hiện tại.',
        retryable: true,
        ...(rawCode ? { rawCode } : {}),
      };
    case 'unauthenticated':
      return {
        kind,
        message:
          'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại trước khi mở không gian chữa đề.',
        retryable: false,
        ...(rawCode ? { rawCode } : {}),
      };
    case 'network_or_unavailable':
      return {
        kind,
        message:
          'Không thể kết nối tới cơ sở dữ liệu để mở không gian chữa đề. Vui lòng kiểm tra kết nối mạng và thử lại.',
        retryable: true,
        ...(rawCode ? { rawCode } : {}),
      };
    default:
      return {
        kind: 'unknown',
        message:
          rawMessage.trim() ||
          'Không thể mở không gian chữa đề lúc này. Vui lòng thử lại.',
        retryable: true,
        ...(rawCode ? { rawCode } : {}),
      };
  }
}

export interface RawFirestoreDocRecord {
  id: string;
  data: Record<string, unknown>;
}

export interface CorrectionExamQueryAdapter {
  /**
   * Authoritatively verifies whether the authenticated user has a `/admins/{uid}`
   * document in Firestore, matching Firestore Rules `isAdmin()`.
   * Never trusts React `isAdmin`, `PRIMARY_TEACHER_EMAIL`, or `/users/{uid}.role`.
   */
  verifyFirestoreAdminDoc: (uid: string) => Promise<boolean>;
  /**
   * Default owner-scoped query: `where('teacherId', '==', uid)`.
   */
  queryOwnedExaminations: (uid: string) => Promise<RawFirestoreDocRecord[]>;
  /**
   * Full `/examinations` collection query. Invoked ONLY after `verifyFirestoreAdminDoc(uid)`
   * has returned `true` in this request.
   */
  queryAllExaminations: () => Promise<RawFirestoreDocRecord[]>;
}

export interface LoadCorrectionExamsResult {
  examinations: Examination[];
  queryMode: 'owner_scoped' | 'verified_admin';
  fellBackToOwnerScoped: boolean;
}

function sanitizeAndSortCorrectionExams(records: RawFirestoreDocRecord[]): Examination[] {
  const exams: Examination[] = records.map((record) =>
    sanitizeExaminationForCorrection({ ...record.data, id: record.id }, record.id)
  );
  return exams.sort((a, b) => {
    const aTime = Date.parse(a.updatedAt || a.createdAt || '') || 0;
    const bTime = Date.parse(b.updatedAt || b.createdAt || '') || 0;
    return bTime - aTime;
  });
}

/**
 * Loads read-only source examinations for the Chữa đề workspace with strict ownership safety:
 * - Always defaults to `where('teacherId', '==', authenticatedUid)`.
 * - Never executes an unfiltered `/examinations` query merely because client-side `isAdmin` is true.
 * - Only runs the unfiltered admin query after independently verifying `/admins/{uid}` exists.
 * - If admin verification fails, returns false, or the admin query returns `permission-denied`,
 *   safely falls back to the owner-scoped `teacherId == authenticatedUid` query.
 * - Passes every returned document through `sanitizeExaminationForCorrection()`.
 */
export async function loadCorrectionSourceExaminationsWithAdapter(
  authenticatedUid: string,
  requestAdminScope: boolean,
  adapter: CorrectionExamQueryAdapter
): Promise<LoadCorrectionExamsResult> {
  const uid = (authenticatedUid || '').trim();
  if (!uid) {
    const unauthErr = new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') as Error & {
      code?: string;
    };
    unauthErr.code = 'unauthenticated';
    throw unauthErr;
  }

  let fellBackToOwnerScoped = false;

  if (requestAdminScope === true) {
    let hasAuthoritativeAdminDoc = false;
    try {
      hasAuthoritativeAdminDoc = Boolean(await adapter.verifyFirestoreAdminDoc(uid));
    } catch {
      // Verification failed or denied — safely fall back to owner-scoped query.
      hasAuthoritativeAdminDoc = false;
      fellBackToOwnerScoped = true;
    }

    if (hasAuthoritativeAdminDoc) {
      try {
        const allRecords = await adapter.queryAllExaminations();
        return {
          examinations: sanitizeAndSortCorrectionExams(allRecords),
          queryMode: 'verified_admin',
          fellBackToOwnerScoped: false,
        };
      } catch (adminQueryErr) {
        const classified = classifyCorrectionLoadError(adminQueryErr, 'examinations');
        if (classified.kind === 'permission_denied') {
          fellBackToOwnerScoped = true;
        } else {
          throw adminQueryErr;
        }
      }
    } else {
      fellBackToOwnerScoped = true;
    }
  }

  const ownedRecords = await adapter.queryOwnedExaminations(uid);
  return {
    examinations: sanitizeAndSortCorrectionExams(ownedRecords),
    queryMode: 'owner_scoped',
    fellBackToOwnerScoped,
  };
}

// ============================================================================
// INDEPENDENT EXAMINATION & WORKSPACE LOADER CONTROLLER (STALE & DEDUPE SAFE)
// ============================================================================

export interface ChannelLoadState<T> {
  data: T;
  loading: boolean;
  hasLoadedOnce: boolean;
  error: ClassifiedCorrectionError | null;
}

export interface CorrectionSelectorLoadState {
  examinations: ChannelLoadState<Examination[]>;
  workspaces: ChannelLoadState<ExamCorrectionWorkspace[]>;
}

export interface CorrectionSelectorLoaderDeps {
  fetchExaminations: () => Promise<Examination[]>;
  fetchWorkspaces: () => Promise<ExamCorrectionWorkspace[]>;
}

export interface ChannelLoadOptions {
  /**
   * When true (e.g. auth/role context changed), invalidates any previous in-flight
   * request so its stale response cannot overwrite the newer request.
   * When false (default, e.g. rapid user retries), deduplicates against an active
   * in-flight request so concurrent duplicate queries are prevented.
   */
  invalidateInFlight?: boolean;
}

export class CorrectionSelectorLoader {
  private deps: CorrectionSelectorLoaderDeps;
  private state: CorrectionSelectorLoadState;
  private listeners = new Set<(state: CorrectionSelectorLoadState) => void>();
  private disposed = false;

  private examsSeq = 0;
  private workspacesSeq = 0;
  private examsInFlight: Promise<void> | null = null;
  private workspacesInFlight: Promise<void> | null = null;

  constructor(deps: CorrectionSelectorLoaderDeps) {
    this.deps = deps;
    this.state = {
      examinations: {
        data: [],
        loading: true,
        hasLoadedOnce: false,
        error: null,
      },
      workspaces: {
        data: [],
        loading: true,
        hasLoadedOnce: false,
        error: null,
      },
    };
  }

  updateDeps(deps: CorrectionSelectorLoaderDeps): void {
    this.deps = deps;
  }

  getState(): CorrectionSelectorLoadState {
    return this.state;
  }

  subscribe(listener: (state: CorrectionSelectorLoadState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: CorrectionSelectorLoadState): void {
    this.state = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  loadExaminations(options?: ChannelLoadOptions): Promise<void> {
    if (this.disposed) return Promise.resolve();
    const invalidate = Boolean(options?.invalidateInFlight);

    if (this.examsInFlight && !invalidate) {
      return this.examsInFlight;
    }

    const mySeq = ++this.examsSeq;
    this.emit({
      ...this.state,
      examinations: {
        ...this.state.examinations,
        loading: true,
        error: null,
      },
    });

    const runPromise = (async () => {
      try {
        const exams = await this.deps.fetchExaminations();
        if (this.disposed || mySeq !== this.examsSeq) return;
        this.emit({
          ...this.state,
          examinations: {
            data: Array.isArray(exams) ? exams : [],
            loading: false,
            hasLoadedOnce: true,
            error: null,
          },
        });
      } catch (err) {
        if (this.disposed || mySeq !== this.examsSeq) return;
        this.emit({
          ...this.state,
          examinations: {
            ...this.state.examinations,
            loading: false,
            error: classifyCorrectionLoadError(err, 'examinations'),
          },
        });
      } finally {
        if (mySeq === this.examsSeq) {
          this.examsInFlight = null;
        }
      }
    })();

    this.examsInFlight = runPromise;
    return runPromise;
  }

  loadWorkspaces(options?: ChannelLoadOptions): Promise<void> {
    if (this.disposed) return Promise.resolve();
    const invalidate = Boolean(options?.invalidateInFlight);

    if (this.workspacesInFlight && !invalidate) {
      return this.workspacesInFlight;
    }

    const mySeq = ++this.workspacesSeq;
    this.emit({
      ...this.state,
      workspaces: {
        ...this.state.workspaces,
        loading: true,
        error: null,
      },
    });

    const runPromise = (async () => {
      try {
        const workspaces = await this.deps.fetchWorkspaces();
        if (this.disposed || mySeq !== this.workspacesSeq) return;
        this.emit({
          ...this.state,
          workspaces: {
            data: Array.isArray(workspaces) ? workspaces : [],
            loading: false,
            hasLoadedOnce: true,
            error: null,
          },
        });
      } catch (err) {
        if (this.disposed || mySeq !== this.workspacesSeq) return;
        this.emit({
          ...this.state,
          workspaces: {
            ...this.state.workspaces,
            loading: false,
            error: classifyCorrectionLoadError(err, 'workspaces'),
          },
        });
      } finally {
        if (mySeq === this.workspacesSeq) {
          this.workspacesInFlight = null;
        }
      }
    })();

    this.workspacesInFlight = runPromise;
    return runPromise;
  }

  async loadAll(options?: ChannelLoadOptions): Promise<void> {
    await Promise.allSettled([
      this.loadExaminations(options),
      this.loadWorkspaces(options),
    ]);
  }

  retryExaminations(): Promise<void> {
    return this.loadExaminations({ invalidateInFlight: false });
  }

  retryWorkspaces(): Promise<void> {
    return this.loadWorkspaces({ invalidateInFlight: false });
  }

  dispose(): void {
    this.disposed = true;
    this.examsSeq += 1;
    this.workspacesSeq += 1;
    this.examsInFlight = null;
    this.workspacesInFlight = null;
    this.listeners.clear();
  }
}

// ============================================================================
// SAFE WORKSPACE OPEN HELPER (NEVER FABRICATES IN-MEMORY WORKSPACES ON FAILURE)
// ============================================================================

export type OpenCorrectionWorkspaceResult =
  | {
      ok: true;
      workspace: ExamCorrectionWorkspace;
      annotations: Record<string, HydratedQuestionAnnotation>;
    }
  | {
      ok: false;
      error: ClassifiedCorrectionError;
    };

/**
 * Opens or creates a persisted correction workspace and loads its annotations.
 * Fail-closed: if workspace metadata creation/read or annotation loading is rejected
 * (e.g. `permission-denied`), returns `{ ok: false, error }` and NEVER fabricates
 * an unpersistable in-memory workspace.
 */
export async function openCorrectionWorkspaceSafe(
  exam: Examination,
  deps: {
    loadOrCreateWorkspace: (
      exam: Examination
    ) => Promise<CorrectionSaveResult<ExamCorrectionWorkspace>>;
    loadWorkspaceAnnotations: (
      workspaceId: string
    ) => Promise<Record<string, HydratedQuestionAnnotation>>;
  }
): Promise<OpenCorrectionWorkspaceResult> {
  try {
    const wsResult = await deps.loadOrCreateWorkspace(exam);
    if (!wsResult.ok || !wsResult.data) {
      if (wsResult.code === 'permission_denied') {
        return {
          ok: false,
          error: classifyCorrectionLoadError(
            { code: 'permission-denied', message: wsResult.error },
            'workspace_open'
          ),
        };
      }
      return {
        ok: false,
        error: {
          kind: wsResult.code === 'network_or_storage' ? 'network_or_unavailable' : 'unknown',
          message: wsResult.error || 'Không thể mở không gian chữa đề cho đề thi này.',
          retryable: wsResult.retryable,
        },
      };
    }

    const loadedWorkspace = wsResult.data;
    const loadedAnnotations = await deps.loadWorkspaceAnnotations(loadedWorkspace.id);
    return {
      ok: true,
      workspace: loadedWorkspace,
      annotations: loadedAnnotations,
    };
  } catch (err) {
    return {
      ok: false,
      error: classifyCorrectionLoadError(err, 'workspace_open'),
    };
  }
}
