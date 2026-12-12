import type { Question, QuestionDiagram, QuestionOption } from '../types';

export interface ResolvedOptionItem {
  label: string;
  text: string;
  diagrams?: QuestionDiagram[];
}

export interface ResolvedTrueFalseItem {
  key: 'a' | 'b' | 'c' | 'd';
  choice: boolean | null;
  text: string;
}

export type ResolvedStudentAnswer =
  | { kind: 'unanswered' }
  | { kind: 'options'; items: ResolvedOptionItem[] }
  | { kind: 'true_false'; statements: ResolvedTrueFalseItem[] }
  | { kind: 'text'; value: string };

const TF_KEYS = ['a', 'b', 'c', 'd'] as const;
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

/**
 * Unwraps StudentAnswerItem ({ questionId, answer, ... }) if present,
 * returning the inner answer payload without ever touching answer keys.
 */
export function unwrapStudentAnswerValue(rawAns: unknown): unknown {
  if (rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns)) {
    const record = rawAns as Record<string, unknown>;
    if ('answer' in record) {
      return record.answer;
    }
  }
  return rawAns;
}

/**
 * Removes a redundant leading option label like "A. " or "a) " from option text
 * when the label is already rendered separately.
 */
function stripDuplicateLeadingLabel(text: string, label: string): string {
  const trimmed = (text || '').trim();
  if (!trimmed || !label) return trimmed;
  const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escapedLabel}\\s*[.):\\-]\\s+`, 'i');
  return trimmed.replace(pattern, '').trim();
}

function getOptionText(option: QuestionOption | undefined): string {
  if (!option) return '';
  return String(option.text ?? option.content ?? '').trim();
}

function getOptionLabel(option: QuestionOption | undefined, fallbackIndex: number): string {
  if (option?.label && option.label.trim()) return option.label.trim();
  if (option?.id && /^[A-Za-z]$/.test(option.id.trim())) return option.id.trim().toUpperCase();
  return OPTION_LETTERS[fallbackIndex] || String(fallbackIndex + 1);
}

function matchOptionByToken(
  options: readonly QuestionOption[],
  token: string
): { option: QuestionOption; index: number } | undefined {
  const normalized = token.trim();
  if (!normalized) return undefined;
  const lower = normalized.toLowerCase();

  // 1. Exact id or label match
  const exactIdx = options.findIndex(
    o =>
      (o.id && o.id.trim().toLowerCase() === lower) ||
      (o.label && o.label.trim().toLowerCase() === lower)
  );
  if (exactIdx >= 0) {
    return { option: options[exactIdx], index: exactIdx };
  }

  // 2. Single-letter positional fallback (e.g. 'A' -> index 0)
  if (/^[a-h]$/i.test(normalized)) {
    const letterIndex = normalized.toUpperCase().charCodeAt(0) - 65;
    if (letterIndex >= 0 && letterIndex < options.length) {
      return { option: options[letterIndex], index: letterIndex };
    }
  }

  // 3. Exact option text match (legacy stored text answers)
  const textIdx = options.findIndex(o => getOptionText(o).toLowerCase() === lower);
  if (textIdx >= 0) {
    return { option: options[textIdx], index: textIdx };
  }

  return undefined;
}

function parseBooleanChoice(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === 'đúng' || lower === 'dung' || lower === 'đ' || lower === 'd') {
      return true;
    }
    if (lower === 'false' || lower === 'sai' || lower === 's') {
      return false;
    }
  }
  return null;
}

function isTrueFalseAnswerObject(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const keys = Object.keys(val as Record<string, unknown>).map(k => k.toLowerCase());
  return keys.some(k => k === 'a' || k === 'b' || k === 'c' || k === 'd');
}

/**
 * Resolves a student's selected answer into structured display items with full
 * option/statement content. Strictly NEVER reads correctAnswer, isCorrect,
 * statementAnswers, or explanation so it is 100% safe for student-facing views.
 */
export function resolveStudentAnswerDisplay(
  question: Pick<Question, 'questionType' | 'type' | 'options'>,
  rawAns: unknown
): ResolvedStudentAnswer {
  const unwrapped = unwrapStudentAnswerValue(rawAns);
  if (unwrapped === undefined || unwrapped === null || unwrapped === '') {
    return { kind: 'unanswered' };
  }

  const qType = question.questionType || question.type;
  const options = Array.isArray(question.options) ? question.options : [];

  // Part II: True/False 4 statements
  if (qType === 'true_false' || isTrueFalseAnswerObject(unwrapped)) {
    let record: Record<string, unknown> = {};
    if (typeof unwrapped === 'object' && unwrapped !== null && !Array.isArray(unwrapped)) {
      record = unwrapped as Record<string, unknown>;
    } else if (typeof unwrapped === 'string') {
      try {
        const parsed = JSON.parse(unwrapped);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          record = parsed as Record<string, unknown>;
        }
      } catch {
        return { kind: 'text', value: unwrapped.trim() };
      }
    }

    const statements: ResolvedTrueFalseItem[] = TF_KEYS.map((key, idx) => {
      const rawChoice = record[key] ?? record[key.toUpperCase()];
      const choice = parseBooleanChoice(rawChoice);
      const matchedOpt =
        options.find(
          o =>
            o.id?.trim().toLowerCase() === key ||
            o.label?.trim().toLowerCase() === key
        ) || options[idx];
      const rawText = getOptionText(matchedOpt);
      const cleanText = stripDuplicateLeadingLabel(rawText, key);
      return { key, choice, text: cleanText };
    });

    const hasAnyChoice = statements.some(s => s.choice !== null);
    if (!hasAnyChoice) return { kind: 'unanswered' };
    return { kind: 'true_false', statements };
  }

  // Multiple selection array (e.g. ['A', 'C'])
  if (Array.isArray(unwrapped)) {
    const tokens = unwrapped
      .map(v => String(v ?? '').trim())
      .filter(Boolean);
    if (tokens.length === 0) return { kind: 'unanswered' };

    if (options.length > 0) {
      const items: ResolvedOptionItem[] = tokens.map(token => {
        const matched = matchOptionByToken(options, token);
        if (matched) {
          const label = getOptionLabel(matched.option, matched.index);
          const text = stripDuplicateLeadingLabel(getOptionText(matched.option), label);
          return {
            label,
            text,
            diagrams: matched.option.diagrams,
          };
        }
        return { label: token, text: '' };
      });
      return { kind: 'options', items };
    }

    return { kind: 'text', value: tokens.join(', ') };
  }

  // Single choice or text-based answer
  const str = String(unwrapped).trim();
  if (!str) return { kind: 'unanswered' };

  if (
    options.length > 0 &&
    (qType === 'single_choice' || qType === 'multiple_choice' || !qType)
  ) {
    const matched = matchOptionByToken(options, str);
    if (matched) {
      const label = getOptionLabel(matched.option, matched.index);
      const text = stripDuplicateLeadingLabel(getOptionText(matched.option), label);
      return {
        kind: 'options',
        items: [
          {
            label,
            text,
            diagrams: matched.option.diagrams,
          },
        ],
      };
    }
  }

  return { kind: 'text', value: str };
}
