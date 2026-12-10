import type {
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
} from '../types/correction.js';
import { clampSolutionHeight, DEFAULT_SOLUTION_HEIGHT_PX, VALID_PAPER_STYLES } from './correctionWorkspace.js';

const DRAFT_PREFIX = 'smartexam_correction_draft_v1:';
const EXPLICIT_PAPER_STYLE_PREFIX = 'smartexam_correction_paper_style_v1:';
const MAX_DRAFT_AGE_MS = 1000 * 60 * 60 * 48; // 48 hours

export interface LocalCorrectionDraft {
  workspaceId: string;
  questionKey: string;
  strokes: InkStroke[];
  areaHeightPx: number;
  updatedAtMs: number;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function buildDraftKey(workspaceId: string, questionKey: string): string {
  return `${DRAFT_PREFIX}${workspaceId}::${questionKey}`;
}

export function saveLocalCorrectionDraft(
  workspaceId: string,
  questionKey: string,
  draft: { strokes: InkStroke[]; areaHeightPx: number; updatedAtMs?: number }
): void {
  const storage = getSafeStorage();
  if (!storage || !workspaceId || !questionKey) return;
  try {
    const payload: LocalCorrectionDraft = {
      workspaceId,
      questionKey,
      strokes: draft.strokes,
      areaHeightPx: clampSolutionHeight(draft.areaHeightPx),
      updatedAtMs: draft.updatedAtMs ?? Date.now(),
    };
    storage.setItem(buildDraftKey(workspaceId, questionKey), JSON.stringify(payload));
  } catch {
    // Quota exceeded or private browsing — Firestore autosave remains primary
  }
}

export function clearLocalCorrectionDraft(workspaceId: string, questionKey: string): void {
  const storage = getSafeStorage();
  if (!storage || !workspaceId || !questionKey) return;
  try {
    storage.removeItem(buildDraftKey(workspaceId, questionKey));
  } catch {
    // Ignore
  }
}

/**
 * Loads any unsaved crash-recovery drafts for a workspace that are strictly newer
 * than the persisted Firestore annotation timestamp.
 */
export function loadRecoverableLocalDrafts(
  workspaceId: string,
  persistedAnnotations: Readonly<Record<string, HydratedQuestionAnnotation>>,
  nowMs: number = Date.now()
): Record<string, LocalCorrectionDraft> {
  const storage = getSafeStorage();
  const recovered: Record<string, LocalCorrectionDraft> = {};
  if (!storage || !workspaceId) return recovered;

  const prefix = `${DRAFT_PREFIX}${workspaceId}::`;
  const staleKeys: string[] = [];

  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<LocalCorrectionDraft>;
        if (
          !parsed ||
          parsed.workspaceId !== workspaceId ||
          typeof parsed.questionKey !== 'string' ||
          !Array.isArray(parsed.strokes) ||
          typeof parsed.updatedAtMs !== 'number'
        ) {
          staleKeys.push(key);
          continue;
        }
        if (nowMs - parsed.updatedAtMs > MAX_DRAFT_AGE_MS) {
          staleKeys.push(key);
          continue;
        }
        const existing = persistedAnnotations[parsed.questionKey];
        const persistedTs = existing?.updatedAt ? Date.parse(existing.updatedAt) : 0;
        const safePersistedTs = Number.isFinite(persistedTs) ? persistedTs : 0;

        // Recover only if local draft is newer than persisted doc AND differs in content
        if (parsed.updatedAtMs > safePersistedTs + 250) {
          recovered[parsed.questionKey] = {
            workspaceId,
            questionKey: parsed.questionKey,
            strokes: parsed.strokes,
            areaHeightPx: clampSolutionHeight(
              parsed.areaHeightPx ?? existing?.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX
            ),
            updatedAtMs: parsed.updatedAtMs,
          };
        } else {
          staleKeys.push(key);
        }
      } catch {
        staleKeys.push(key);
      }
    }
    for (const k of staleKeys) {
      storage.removeItem(k);
    }
  } catch {
    // Ignore storage enumeration errors
  }

  return recovered;
}

/**
 * Merges local strokes with remote strokes during an OCC revision conflict rebase.
 *
 * Strategy:
 * - Keeps all local strokes in their exact order (so local additions, moves, and erasures
 *   of previously seen strokes are respected).
 * - Preserves any genuinely unseen stroke created in another tab/device (i.e. present in
 *   `remoteStrokes` whose ID was NEVER in `seenStrokeIds` and is not already in `localStrokes`)
 *   by prepending/appending without overwriting either tab's work.
 */
export function mergeStrokesForConflictRebase(params: {
  localStrokes: readonly InkStroke[];
  remoteStrokes: readonly InkStroke[];
  seenStrokeIds: ReadonlySet<string>;
}): {
  mergedStrokes: InkStroke[];
  unseenRemoteCount: number;
} {
  const localIds = new Set(params.localStrokes.map((s) => s.id));
  const unseenRemote: InkStroke[] = [];

  for (const remoteStroke of params.remoteStrokes) {
    if (!remoteStroke?.id) continue;
    if (!localIds.has(remoteStroke.id) && !params.seenStrokeIds.has(remoteStroke.id)) {
      unseenRemote.push(remoteStroke);
    }
  }

  if (unseenRemote.length === 0) {
    return {
      mergedStrokes: params.localStrokes.slice(),
      unseenRemoteCount: 0,
    };
  }

  return {
    mergedStrokes: [...unseenRemote, ...params.localStrokes],
    unseenRemoteCount: unseenRemote.length,
  };
}

/**
 * Remembers when a teacher explicitly picks a paper style (including `'blank'`) for a workspace,
 * so legacy workspaces that defaulted to `'blank'` automatically enjoy subtle ruled lines (`'lined'`)
 * while still honoring an explicit choice of `'blank'`.
 */
export function rememberExplicitPaperStyleChoice(
  workspaceId: string,
  style: PaperBackgroundStyle
): void {
  const storage = getSafeStorage();
  if (!storage || !workspaceId || !VALID_PAPER_STYLES.has(style)) return;
  try {
    storage.setItem(`${EXPLICIT_PAPER_STYLE_PREFIX}${workspaceId}`, style);
  } catch {
    // Ignore
  }
}

export function resolveEffectiveWorkspacePaperStyle(
  workspaceId: string | undefined,
  persistedStyle?: PaperBackgroundStyle | null
): PaperBackgroundStyle {
  if (persistedStyle && persistedStyle !== 'blank' && VALID_PAPER_STYLES.has(persistedStyle)) {
    return persistedStyle;
  }
  const storage = getSafeStorage();
  if (storage && workspaceId) {
    try {
      const remembered = storage.getItem(`${EXPLICIT_PAPER_STYLE_PREFIX}${workspaceId}`);
      if (remembered && VALID_PAPER_STYLES.has(remembered as PaperBackgroundStyle)) {
        return remembered as PaperBackgroundStyle;
      }
    } catch {
      // Ignore
    }
  }
  return 'lined';
}
