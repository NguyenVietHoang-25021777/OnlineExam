import type {
  CorrectionSaveResult,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionSaveStatus,
} from '../types/correction.js';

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
  debounceTimer: ReturnType<typeof setTimeout> | null;
  inFlightPromise: Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> | null;
}

/**
 * Per-question serialized, debounced autosave controller.
 *
 * Guarantees:
 * 1. Isolated state per `questionKey` (zero cross-question contamination).
 * 2. Debounces rapid edits so continuous writing doesn't flood Firestore.
 * 3. Strictly serializes saves per question (at most 1 in-flight write per question).
 * 4. Monotonic revision tracking: an older pending/in-flight save can NEVER overwrite
 *    a newer revision or falsely mark newer unsaved edits as `'saved'`.
 * 5. Retains full unsaved local snapshot on failure and exposes `retryQuestion()` / `retryAllFailed()`.
 * 6. Supports immediate `flushQuestion()` / `flushAll()` when switching questions or leaving.
 */
export class CorrectionAutosaveManager {
  private readonly debounceMs: number;
  private readonly executor: AutosaveExecutor;
  private readonly onStateChange?: CorrectionAutosaveOptions['onStateChange'];
  private readonly onSaved?: CorrectionAutosaveOptions['onSaved'];
  private readonly queues = new Map<string, InternalQuestionQueue>();
  private disposed = false;

  constructor(options: CorrectionAutosaveOptions) {
    this.debounceMs = Math.max(0, options.debounceMs ?? 900);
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
          retryable: false,
          warnings: [],
          lastSavedAt: null,
        },
        latestSnapshot: null,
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

  getQuestionState(questionKey: string): QuestionAutosaveState {
    const q = this.queues.get(questionKey);
    if (!q) {
      return {
        status: 'idle',
        localRevision: 0,
        savedRevision: 0,
        inFlightRevision: null,
        lastError: null,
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
   * Marks the question `'unsaved'` immediately and schedules a debounced save.
   */
  scheduleSave(snapshot: QuestionSaveSnapshot): void {
    if (this.disposed) return;
    const key = snapshot.questionKey;
    const q = this.getOrCreate(key);

    // Clone stroke array reference so external mutations never alter queued snapshot
    q.latestSnapshot = {
      ...snapshot,
      strokes: snapshot.strokes.slice(),
    };
    q.state.localRevision += 1;
    q.state.lastError = null;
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

    return this.drainQuestion(questionKey);
  }

  /**
   * Flushes all questions with pending unsaved changes in parallel (while still
   * strictly serializing writes within each individual question).
   */
  async flushAll(): Promise<void> {
    const keys = Array.from(this.queues.keys());
    await Promise.all(keys.map((key) => this.flushQuestion(key)));
  }

  /**
   * Retries saving a failed question using its latest retained local snapshot.
   */
  async retryQuestion(
    questionKey: string
  ): Promise<CorrectionSaveResult<HydratedQuestionAnnotation> | null> {
    const q = this.queues.get(questionKey);
    if (!q || !q.latestSnapshot) return null;
    if (q.debounceTimer !== null) {
      clearTimeout(q.debounceTimer);
      q.debounceTimer = null;
    }
    // Ensure localRevision > savedRevision so drainQuestion executes
    if (q.state.localRevision <= q.state.savedRevision) {
      q.state.localRevision = q.state.savedRevision + 1;
    }
    q.state.lastError = null;
    return this.drainQuestion(questionKey);
  }

  async retryAllFailed(): Promise<void> {
    const failedKeys: string[] = [];
    for (const [key, q] of this.queues.entries()) {
      if (q.state.status === 'error') {
        failedKeys.push(key);
      }
    }
    await Promise.all(failedKeys.map((key) => this.retryQuestion(key)));
  }

  private async drainQuestion(
    questionKey: string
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

      while (!this.disposed && q.latestSnapshot && q.state.localRevision > q.state.savedRevision) {
        const targetRevision = q.state.localRevision;
        const snapshotToSave: QuestionSaveSnapshot = {
          ...q.latestSnapshot,
          strokes: q.latestSnapshot.strokes.slice(),
        };

        q.state.inFlightRevision = targetRevision;
        q.state.status = 'saving';
        q.state.lastError = null;
        this.emit(questionKey);

        let result: CorrectionSaveResult<HydratedQuestionAnnotation>;
        try {
          result = await this.executor(snapshotToSave);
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
          // NEVER report Saved on failure; retain unsaved local state for retry.
          q.state.status = 'error';
          q.state.lastError = result.error || 'Không thể lưu bài giải. Vui lòng thử lại.';
          q.state.retryable = result.retryable;
          this.emit(questionKey);
          break;
        }

        // Save succeeded for `targetRevision`.
        q.state.savedRevision = Math.max(q.state.savedRevision, targetRevision);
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
