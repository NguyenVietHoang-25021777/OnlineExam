import type {
  CorrectionSaveResult,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionSaveStatus,
} from '../types/correction.js';
import { stableHashHex } from './correctionWorkspace.js';

/** Default debounce (>= 1500ms) optimized for Firestore Spark quota & low workspace doc contention. */
export const DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS = 1500;

export interface QuestionSaveSnapshot {
  questionKey: string;
  strokes: InkStroke[];
  areaHeightPx?: number;
  minHeightPx?: number;
  paperStyle?: PaperBackgroundStyle;
}

export interface QuestionAutosaveState {
  status: QuestionSaveStatus;
  localRevision: number;
  savedRevision: number;
  inFlightRevision: number | null;
  lastError: string | null;
  lastErrorCode?: CorrectionSaveResult['code'] | null;
  conflictInfo?: {
    expectedRevision: number;
    actualRevision: number;
  };
  retryable: boolean;
  warnings: string[];
  lastSavedAt: string | null;
}

export type AutosaveExecutor = (
  snapshot: QuestionSaveSnapshot
) => Promise<CorrectionSaveResult<HydratedQuestionAnnotation>>;

export interface CorrectionAutosaveOptions {
  debounceMs?: number;
  executor: AutosaveExecutor;
  onStateChange?: (
    questionKey: string,
    state: QuestionAutosaveState,
    aggregateStatus: QuestionSaveStatus
  ) => void;
  onSaved?: (questionKey: string, saved: HydratedQuestionAnnotation) => void;
}

interface InternalQuestionQueue {
  state: QuestionAutosaveState;
  latestSnapshot: QuestionSaveSnapshot | null;
  lastSavedHash: string | null;
  debounceTimer: ReturnType<typeof setTimeout> | null;
  inFlightPromise: Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> | null;
}

/**
 * Computes a deterministic content fingerprint for a question's editable annotation state
 * so no-op saves (identical strokes, heights, and paper style) do not waste Firestore writes.
 */
export function computeQuestionSnapshotHash(snapshot: QuestionSaveSnapshot): string {
  const normalized = {
    questionKey: snapshot.questionKey,
    areaHeightPx: snapshot.areaHeightPx ?? null,
    minHeightPx: snapshot.minHeightPx ?? null,
    paperStyle: snapshot.paperStyle ?? null,
    strokes: snapshot.strokes,
  };
  return stableHashHex(JSON.stringify(normalized));
}

/**
 * Per-question + workspace-serialized, debounced autosave controller.
 *
 * Guarantees:
 * 1. Isolated state per `questionKey` (zero cross-question contamination).
 * 2. Debounces rapid edits (default 1500ms) and skips no-op saves via deterministic content hashing.
 * 3. Strictly serializes saves per question AND serializes commits across questions in the same
 *    workspace to reduce write contention on the shared `exam_correction_workspaces/{wsId}` doc.
 * 4. Monotonic local revision tracking: an older pending/in-flight save can NEVER overwrite
 *    a newer revision or falsely mark newer unsaved edits as `'saved'`.
 * 5. Retains full unsaved local snapshot on failure and surfaces `revision_conflict` without
 *    blindly overwriting newer revisions from another tab/device.
 * 6. Strictly sequential `flushAll()` (never `Promise.all`) when switching modes or exiting.
 */
export class CorrectionAutosaveManager {
  private readonly debounceMs: number;
  private readonly executor: AutosaveExecutor;
  private readonly onStateChange?: CorrectionAutosaveOptions['onStateChange'];
  private readonly onSaved?: CorrectionAutosaveOptions['onSaved'];
  private readonly queues = new Map<string, InternalQuestionQueue>();
  private workspaceCommitTail: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(options: CorrectionAutosaveOptions) {
    this.debounceMs = Math.max(0, options.debounceMs ?? DEFAULT_CORRECTION_AUTOSAVE_DEBOUNCE_MS);
    this.executor = options.executor;
    this.onStateChange = options.onStateChange;
    this.onSaved = options.onSaved;
  }

  private getOrCreate(questionKey: string): InternalQuestionQueue {
    let q = this.queues.get(questionKey);
    if (!q) {
      q = {
        state: {
          status: 'idle',
          localRevision: 0,
          savedRevision: 0,
          inFlightRevision: null,
          lastError: null,
          lastErrorCode: null,
          retryable: false,
          warnings: [],
          lastSavedAt: null,
        },
        latestSnapshot: null,
        lastSavedHash: null,
        debounceTimer: null,
        inFlightPromise: null,
      };
      this.queues.set(questionKey, q);
    }
    return q;
  }

  private emit(questionKey: string): void {
    if (!this.onStateChange) return;
    const q = this.queues.get(questionKey);
    if (!q) return;
    this.onStateChange(questionKey, { ...q.state }, this.getAggregateStatus());
  }

  /**
   * Serializes actual persistence calls across all questions belonging to the same workspace
   * so two questions never commit concurrently into the same workspace summary document.
   */
  private enqueueWorkspaceCommit<T>(task: () => Promise<T>): Promise<T> {
    const prev = this.workspaceCommitTail;
    let release!: () => void;
    this.workspaceCommitTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    return prev.then(task).finally(() => {
      release();
    });
  }

  /**
   * Seeds the already-persisted content hash when opening a workspace so unchanged
   * annotations never trigger redundant no-op writes.
   */
  seedSavedSnapshot(snapshot: QuestionSaveSnapshot): void {
    if (this.disposed) return;
    const q = this.getOrCreate(snapshot.questionKey);
    q.lastSavedHash = computeQuestionSnapshotHash(snapshot);
    q.latestSnapshot = {
      ...snapshot,
      strokes: snapshot.strokes.slice(),
    };
  }

  getQuestionState(questionKey: string): QuestionAutosaveState {
    const q = this.queues.get(questionKey);
    if (!q) {
      return {
        status: 'idle',
        localRevision: 0,
        savedRevision: 0,
        inFlightRevision: null,
        lastError: null,
        lastErrorCode: null,
        retryable: false,
        warnings: [],
        lastSavedAt: null,
      };
    }
    return { ...q.state };
  }

  getAllStates(): Record<string, QuestionAutosaveState> {
    const out: Record<string, QuestionAutosaveState> = {};
    for (const [key, q] of this.queues.entries()) {
      out[key] = { ...q.state };
    }
    return out;
  }

  getAggregateStatus(): QuestionSaveStatus {
    let hasError = false;
    let hasSaving = false;
    let hasUnsaved = false;
    let hasSaved = false;

    for (const q of this.queues.values()) {
      if (q.state.status === 'error') hasError = true;
      else if (q.state.status === 'saving') hasSaving = true;
      else if (q.state.status === 'unsaved') hasUnsaved = true;
      else if (q.state.status === 'saved') hasSaved = true;
    }

    if (hasError) return 'error';
    if (hasSaving) return 'saving';
    if (hasUnsaved) return 'unsaved';
    if (hasSaved) return 'saved';
    return 'idle';
  }

  hasPendingChanges(): boolean {
    for (const q of this.queues.values()) {
      if (
        q.state.localRevision > q.state.savedRevision ||
        q.inFlightPromise !== null ||
        q.debounceTimer !== null
      ) {
        return true;
      }
    }
    return false;
  }

  getFirstFailedQuestionKey(): string | null {
    for (const [key, q] of this.queues.entries()) {
      if (q.state.status === 'error') return key;
    }
    return null;
  }

  /**
   * Queues a new local annotation edit for `snapshot.questionKey`.
   * Skips redundant no-op writes when the content hash matches the last saved state.
   * Pauses background autosaves if this question is in an unresolved `revision_conflict` state.
   */
  scheduleSave(snapshot: QuestionSaveSnapshot): void {
    if (this.disposed) return;
    const key = snapshot.questionKey;
    const q = this.getOrCreate(key);
    const snapshotHash = computeQuestionSnapshotHash(snapshot);

    // No-op skip: content matches what is already durably saved and nothing is pending/failed
    if (
      q.lastSavedHash !== null &&
      snapshotHash === q.lastSavedHash &&
      q.state.localRevision === q.state.savedRevision &&
      q.inFlightPromise === null &&
      q.state.status !== 'error'
    ) {
      if (q.debounceTimer !== null) {
        clearTimeout(q.debounceTimer);
        q.debounceTimer = null;
      }
      return;
    }

    // Clone stroke array reference so external mutations never alter queued snapshot
    q.latestSnapshot = {
      ...snapshot,
      strokes: snapshot.strokes.slice(),
    };
    q.state.localRevision += 1;

    // Never silently retry/overwrite over a known OCC revision_conflict until user reloads
    if (q.state.lastErrorCode === 'revision_conflict') {
      if (q.debounceTimer !== null) {
        clearTimeout(q.debounceTimer);
        q.debounceTimer = null;
      }
      this.emit(key);
      return;
    }

    q.state.lastError = null;
    q.state.lastErrorCode = null;
    q.state.conflictInfo = undefined;
    q.state.retryable = false;

    if (q.inFlightPromise === null) {
      q.state.status = 'unsaved';
    }
    this.emit(key);

    if (q.debounceTimer !== null) {
      clearTimeout(q.debounceTimer);
      q.debounceTimer = null;
    }

    q.debounceTimer = setTimeout(() => {
      q.debounceTimer = null;
      void this.drainQuestion(key);
    }, this.debounceMs);
  }

  /**
   * Immediately flushes any pending debounced or queued edits for a single question,
   * waiting until the latest local revision has been attempted.
   */
  async flushQuestion(
    questionKey: string
  ): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> {
    const q = this.queues.get(questionKey);
    if (!q) return null;

    if (q.debounceTimer !== null) {
      clearTimeout(q.debounceTimer);
      q.debounceTimer = null;
    }

    if (q.state.lastErrorCode === 'revision_conflict') {
      return null;
    }

    return this.drainQuestion(questionKey);
  }

  /**
   * Strictly SEQUENTIAL flush of all questions with pending unsaved changes.
   * Never uses `Promise.all()` so commits to the shared workspace document do not contend.
   */
  async flushAll(): Promise<void> {
    const keys = Array.from(this.queues.keys());
    // Cancel all debounce timers first so no timer fires concurrently during sequential draining
    for (const key of keys) {
      const q = this.queues.get(key);
      if (q && q.debounceTimer !== null) {
        clearTimeout(q.debounceTimer);
        q.debounceTimer = null;
      }
    }

    for (const key of keys) {
      if (this.disposed) break;
      await this.flushQuestion(key);
    }
  }

  /**
   * Retries saving a failed question using its latest retained local snapshot.
   * Refuses blind retries on `revision_conflict` (caller must reload latest revision first).
   */
  async retryQuestion(
    questionKey: string
  ): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> {
    const q = this.queues.get(questionKey);
    if (!q || !q.latestSnapshot) return null;
    if (q.state.lastErrorCode === 'revision_conflict') {
      return {
        ok: false,
        error:
          q.state.lastError ||
          'Xung đột phiên bản bài giải. Vui lòng tải lại phiên bản mới nhất.',
        code: 'revision_conflict',
        retryable: false,
        ...(q.state.conflictInfo ? { conflictInfo: q.state.conflictInfo } : {}),
      };
    }
    if (q.debounceTimer !== null) {
      clearTimeout(q.debounceTimer);
      q.debounceTimer = null;
    }
    // Ensure localRevision > savedRevision so drainQuestion executes
    if (q.state.localRevision <= q.state.savedRevision) {
      q.state.localRevision = q.state.savedRevision + 1;
    }
    q.state.lastError = null;
    q.state.lastErrorCode = null;
    q.state.conflictInfo = undefined;
    return this.drainQuestion(questionKey, true);
  }

  /**
   * Explicitly clears a `revision_conflict` state AFTER the caller has fetched the latest
   * remote revision and merged/rebased local edits, then immediately saves the merged snapshot.
   */
  async resolveConflictAndRetry(
    questionKey: string,
    rebasedSnapshot: QuestionSaveSnapshot
  ): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> {
    if (this.disposed) return null;
    const q = this.getOrCreate(questionKey);
    if (q.debounceTimer !== null) {
      clearTimeout(q.debounceTimer);
      q.debounceTimer = null;
    }
    q.latestSnapshot = {
      ...rebasedSnapshot,
      strokes: rebasedSnapshot.strokes.slice(),
    };
    q.state.localRevision = Math.max(q.state.localRevision, q.state.savedRevision) + 1;
    q.state.lastError = null;
    q.state.lastErrorCode = null;
    q.state.conflictInfo = undefined;
    q.state.retryable = false;
    q.state.status = 'unsaved';
    this.emit(questionKey);
    return this.drainQuestion(questionKey, true);
  }

  async retryAllFailed(): Promise<void> {
    const failedKeys: string[] = [];
    for (const [key, q] of this.queues.entries()) {
      if (q.state.status === 'error' && q.state.lastErrorCode !== 'revision_conflict') {
        failedKeys.push(key);
      }
    }
    for (const key of failedKeys) {
      if (this.disposed) break;
      await this.retryQuestion(key);
    }
  }

  private async drainQuestion(
    questionKey: string,
    forceExecute: boolean = false
  ): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> {
    const q = this.queues.get(questionKey);
    if (!q) return null;

    // Strict per-question serialization: if a write is already running, wait for it
    // and then loop if newer local edits arrived while it was in flight.
    if (q.inFlightPromise) {
      const prevRes = await q.inFlightPromise;
      if (
        !this.disposed &&
        q.state.localRevision > q.state.savedRevision &&
        q.state.status !== 'error'
      ) {
        return this.drainQuestion(questionKey);
      }
      return prevRes;
    }

    if (!q.latestSnapshot || q.state.localRevision <= q.state.savedRevision) {
      return null;
    }

    const runLoop = async (): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> => {
      let lastResult: CorrectionSaveResult<HydratedQuestionAnnotation> | null = null;
      let forceOnce = forceExecute;

      while (!this.disposed && q.latestSnapshot && q.state.localRevision > q.state.savedRevision) {
        const targetRevision = q.state.localRevision;
        const snapshotToSave: QuestionSaveSnapshot = {
          ...q.latestSnapshot,
          strokes: q.latestSnapshot.strokes.slice(),
        };
        const snapshotHash = computeQuestionSnapshotHash(snapshotToSave);

        // No-op skip before hitting Firestore (e.g. draw then undo back to saved state)
        if (!forceOnce && q.lastSavedHash !== null && snapshotHash === q.lastSavedHash) {
          q.state.savedRevision = Math.max(q.state.savedRevision, targetRevision);
          q.state.inFlightRevision = null;
          if (q.state.localRevision === q.state.savedRevision) {
            q.state.status = 'saved';
            this.emit(questionKey);
            break;
          }
          continue;
        }
        forceOnce = false;

        q.state.inFlightRevision = targetRevision;
        q.state.status = 'saving';
        q.state.lastError = null;
        q.state.lastErrorCode = null;
        q.state.conflictInfo = undefined;
        this.emit(questionKey);

        let result: CorrectionSaveResult<HydratedQuestionAnnotation>;
        try {
          result = await this.enqueueWorkspaceCommit(() => this.executor(snapshotToSave));
        } catch (err) {
          result = {
            ok: false,
            error: err instanceof Error ? err.message : 'Lỗi không xác định khi lưu bài giải.',
            retryable: true,
            code: 'network_or_storage',
          };
        }

        lastResult = result;
        q.state.inFlightRevision = null;

        if (!result.ok) {
          // NEVER report Saved on failure; retain unsaved local state for retry or reload.
          q.state.status = 'error';
          q.state.lastError = result.error || 'Không thể lưu bài giải. Vui lòng thử lại.';
          q.state.lastErrorCode = result.code || 'network_or_storage';
          q.state.conflictInfo = result.conflictInfo;
          q.state.retryable = result.retryable;
          this.emit(questionKey);
          break;
        }

        // Save succeeded for `targetRevision`.
        q.state.savedRevision = Math.max(q.state.savedRevision, targetRevision);
        q.lastSavedHash = snapshotHash;
        q.state.warnings = result.warnings || [];
        q.state.lastSavedAt = result.data?.updatedAt || new Date().toISOString();

        if (result.data) {
          this.onSaved?.(questionKey, result.data);
        }

        // Only report `'saved'` if no newer edits arrived while this write was in flight!
        if (q.state.localRevision === q.state.savedRevision) {
          q.state.status = 'saved';
          this.emit(questionKey);
          break;
        } else {
          // Newer local edits arrived during save — mark unsaved and loop immediately
          // (cancel any redundant debounce timer because we are already draining the latest state).
          if (q.debounceTimer !== null) {
            clearTimeout(q.debounceTimer);
            q.debounceTimer = null;
          }
          q.state.status = 'unsaved';
          this.emit(questionKey);
        }
      }

      return lastResult;
    };

    const promise = runLoop().finally(() => {
      if (q.inFlightPromise === promise) {
        q.inFlightPromise = null;
      }
    });
    q.inFlightPromise = promise;
    return promise;
  }

  /**
   * Cancels pending debounce timers without losing state references (call on unmount).
   */
  dispose(): void {
    this.disposed = true;
    for (const q of this.queues.values()) {
      if (q.debounceTimer !== null) {
        clearTimeout(q.debounceTimer);
        q.debounceTimer = null;
      }
    }
  }
}
