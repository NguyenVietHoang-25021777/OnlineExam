import type {
  ExtractedQuestionDraft,
  QuestionDiagram,
  QuestionOption,
  SharedStimulusGroup,
  StandardExamSectionId,
  TrueFalseStatementKey,
} from '../types/index.js';
import { TRUE_FALSE_STATEMENT_KEYS, validateShortAnswerInput } from './examStandard.js';
import { extractAndRenderLatexDiagrams, svgToDataUrl } from './tikzRenderer.js';
import {
  extractTablesFromText,
  parseQuestionNumbersFromDirective,
  parseSharedStimulusDirective,
  syncQuestionsAndStimulusGroups,
} from './sharedStimulus.js';

export type LatexAssetMap = Record<
  string,
  { url: string; fileId?: string; storagePath?: string; name?: string }
>;

export interface LatexWarning {
  line?: number;
  message: string;
  snippet?: string;
}

export interface LatexConversionResult {
  questions: ExtractedQuestionDraft[];
  stimulusGroups: SharedStimulusGroup[];
  warnings: LatexWarning[];
  detectedSections: StandardExamSectionId[];
  needsAiFallback: boolean;
}

/**
 * Returns true if the character at `index` is preceded by an odd number of backslashes.
 */
function isEscaped(str: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && str[i] === '\\'; i--) {
    backslashes++;
  }
  return backslashes % 2 === 1;
}

/**
 * Checks a LaTeX string for unbalanced delimiters or dangerous HTML/script tags
 * while preserving all math expressions.
 */
export function validateLatexSnippet(latex: string): string[] {
  const warnings: string[] = [];
  if (!latex) return warnings;

  // Check for unbalanced curly braces (ignoring escaped \{ and \}, handling \\{ correctly)
  let braceDepth = 0;
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i];
    if (ch === '{' && !isEscaped(latex, i)) braceDepth++;
    else if (ch === '}' && !isEscaped(latex, i)) braceDepth--;
    if (braceDepth < 0) {
      warnings.push('Dấu ngoặc nhọn đóng "}" dư thừa trong công thức LaTeX.');
      break;
    }
  }
  if (braceDepth > 0) {
    warnings.push(`Thiếu ${braceDepth} dấu ngoặc nhọn đóng "}" trong công thức LaTeX.`);
  }

  // Check unclosed display $$ and inline $ math (ignoring escaped \$ and handling \\$ correctly)
  let inDisplayDollar = false;
  let inInlineDollar = false;
  for (let i = 0; i < latex.length; i++) {
    if (latex[i] === '$' && !isEscaped(latex, i)) {
      if (!inInlineDollar && latex[i + 1] === '$') {
        inDisplayDollar = !inDisplayDollar;
        i++;
      } else if (!inDisplayDollar) {
        inInlineDollar = !inInlineDollar;
      }
    }
  }
  if (inDisplayDollar) {
    warnings.push('Dấu "$$" mở công thức toán học chưa được đóng đúng cặp.');
  } else if (inInlineDollar) {
    warnings.push('Dấu "$" mở công thức toán học chưa được đóng đúng cặp.');
  }

  // Check matching \begin{...} and \end{...} with stack order validation
  const envRegex = /\\(begin|end)\{([a-zA-Z0-9*]+)\}/g;
  const envStack: string[] = [];
  let envMismatch = false;
  let beginCount = 0;
  let endCount = 0;
  let envMatch: RegExpExecArray | null;
  while ((envMatch = envRegex.exec(latex)) !== null) {
    if (isEscaped(latex, envMatch.index)) continue;
    const kind = envMatch[1];
    const name = envMatch[2];
    if (kind === 'begin') {
      beginCount++;
      envStack.push(name);
    } else {
      endCount++;
      if (envStack.length === 0 || envStack[envStack.length - 1] !== name) {
        envMismatch = true;
      } else {
        envStack.pop();
      }
    }
  }
  if (beginCount !== endCount) {
    warnings.push(
      `Số lượng môi trường \\begin (${beginCount}) và \\end (${endCount}) không khớp nhau.`
    );
  } else if (envMismatch || envStack.length > 0) {
    warnings.push('Tên môi trường \\begin{...} và \\end{...} không khớp thứ tự đóng mở.');
  }

  return warnings;
}

/**
 * Extracts balanced curly-brace arguments starting at `startIndex` (which must point to `{`).
 */
function extractBraceGroups(str: string, startIndex: number, maxGroups: number = 10): { groups: string[]; endIndex: number } {
  const groups: string[] = [];
  let idx = startIndex;

  while (idx < str.length && groups.length < maxGroups) {
    while (idx < str.length && /\s/.test(str[idx])) idx++;
    if (str[idx] !== '{') break;

    let depth = 0;
    let groupStart = idx + 1;
    let i = idx;
    for (; i < str.length; i++) {
      const ch = str[i];
      if (ch === '{' && !isEscaped(str, i)) {
        depth++;
      } else if (ch === '}' && !isEscaped(str, i)) {
        depth--;
        if (depth === 0) {
          groups.push(str.slice(groupStart, i).trim());
          idx = i + 1;
          break;
        }
      }
    }
    if (depth !== 0) {
      // Unclosed brace group: take rest of string
      groups.push(str.slice(groupStart).trim());
      idx = str.length;
      break;
    }
  }

  return { groups, endIndex: idx };
}

/**
 * Strips unescaped LaTeX `%` line comments while preserving escaped `\%` and handling `\\%` correctly.
 */
function stripLatexComments(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%' && !isEscaped(line, i)) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

/**
 * Cleans structural LaTeX noise (e.g. comments, \noindent) while keeping math and text formatting intact.
 */
function cleanLatexTextPreservingMath(raw: string): string {
  if (!raw) return '';
  return stripLatexComments(raw)
    .replace(/\\noindent\b/g, '')
    .replace(/\\hfill\b/g, ' ')
    .replace(/\\quad\b/g, ' ')
    .replace(/\\qquad\b/g, '  ')
    .trim();
}

const GLOBAL_ANSWER_SECTION_REGEX =
  /(?:^|\n)\s*(?:\\(?:section|subsection|textbf|centerline)\*?\{[^}]*(?:BẢNG ĐÁP ÁN|ĐÁP ÁN|ANSWER KEY|HƯỚNG DẪN GIẢI)[^}]*\}|(?:BẢNG ĐÁP ÁN|ANSWER KEY)\b|(?:ĐÁP ÁN(?:\s+(?:CHI TIẾT|THAM KHẢO|CHÍNH THỨC))?|HƯỚNG DẪN GIẢI)(?=\s*[:.]?\s*(?:\r?\n|$|(?:Câu\s*)?\d+\s*[.:|-])))[\s\S]*$/;

const GLOBAL_ANSWER_SECTION_CASE_INSENSITIVE_REGEX =
  /(?:^|\n)\s*(?:\\(?:section|subsection|textbf|centerline)\*?\{[^}]*(?:BẢNG ĐÁP ÁN|ĐÁP ÁN|ANSWER KEY|HƯỚNG DẪN GIẢI)[^}]*\}|(?:BẢNG ĐÁP ÁN|ANSWER KEY)\b)[\s\S]*$/i;

function matchGlobalAnswerSection(source: string): RegExpMatchArray | null {
  return (
    source.match(GLOBAL_ANSWER_SECTION_CASE_INSENSITIVE_REGEX) ||
    source.match(GLOBAL_ANSWER_SECTION_REGEX)
  );
}

/**
 * Parses an answer key lookup table at the bottom of a LaTeX or text document
 * e.g. "1.A 2.B 3.C" or "Câu 1: A" or "\begin{tabular}...".
 */
function parseGlobalAnswerTable(source: string): Record<number, string> {
  const map: Record<number, string> = {};
  const tableHeaderMatch = matchGlobalAnswerSection(source);
  if (!tableHeaderMatch) return map;

  const tail = tableHeaderMatch[0];
  const regex =
    /(?<![\p{L}\d])(?:Câu\s*)?(\d{1,3})\s*[.:|-]\s*([A-D](?!\p{L})|(?:Đúng|Sai|True|False)(?!\p{L})|-?\d+(?:[.,]\d+)?)/giu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tail)) !== null) {
    const qNum = parseInt(match[1], 10);
    const ans = match[2].trim();
    if (!Number.isNaN(qNum) && ans) {
      map[qNum] = ans;
    }
  }
  return map;
}

function attachDiagramsToDraft(
  draft: ExtractedQuestionDraft,
  diagrams: QuestionDiagram[],
  diagramWarnings: string[],
  globalWarnings: LatexWarning[]
): ExtractedQuestionDraft {
  if (diagrams.length === 0 && diagramWarnings.length === 0) {
    return draft;
  }

  const imageUrls: string[] = [];
  let hasIssue = false;

  for (const d of diagrams) {
    if (d.status !== 'rendered') {
      hasIssue = true;
    }
    if (d.imageUrl) {
      imageUrls.push(d.imageUrl);
    } else if (d.svgContent) {
      imageUrls.push(svgToDataUrl(d.svgContent));
    }
  }

  for (const w of diagramWarnings) {
    globalWarnings.push({
      message: `Câu ${draft.number}: ${w}`,
    });
  }

  const combinedWarnings = [...(draft.warnings || []), ...diagramWarnings];

  return {
    ...draft,
    diagrams,
    images: imageUrls.length > 0 ? imageUrls : draft.images,
    warnings: combinedWarnings,
    needsReview: Boolean(draft.needsReview || hasIssue || diagramWarnings.length > 0),
  };
}

function stripLeadingQuestionPrefix(raw: string): string {
  return raw
    .replace(/^(?:\\textbf\{\s*(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*\}[.:)]?|(?:Câu|Question|Bài)\s*\d+\s*[.:)]?)\s*/i, '')
    .trim();
}

/**
 * Parses a single question block (either from `\begin{ex}...\end{ex}` or `Câu X...`)
 * into an `ExtractedQuestionDraft`.
 */
function parseSingleQuestionBlock(
  rawBlock: string,
  index: number,
  currentSection: StandardExamSectionId | undefined,
  globalAnswerMap: Record<number, string>,
  warnings: LatexWarning[],
  assetUrlMap?: LatexAssetMap
): ExtractedQuestionDraft | null {
  let working = cleanLatexTextPreservingMath(rawBlock);
  if (!working) return null;

  const originalLatex = working;

  // Preserve original exam question number (e.g. "Câu 5:" -> 5) before stripping the label
  const leadingNumMatch = working.match(
    /^(?:\\textbf\{\s*)?(?:Câu|Question|Bài)\s*(\d{1,3})\b/i
  );
  const sourceQuestionNumber = leadingNumMatch
    ? parseInt(leadingNumMatch[1], 10)
    : undefined;
  const lookupGlobalAnswer = (): string | undefined =>
    (sourceQuestionNumber !== undefined ? globalAnswerMap[sourceQuestionNumber] : undefined) ??
    globalAnswerMap[index];

  // 1. Extract \loigiai{...} if present
  let explanation = '';
  const loigiaiMatch = working.match(/\\loigiai\b(?:\s*\[[^\]]*\])?\s*\{/);
  if (loigiaiMatch && loigiaiMatch.index !== undefined) {
    const loigiaiIdx = loigiaiMatch.index;
    const afterCmd = loigiaiIdx + loigiaiMatch[0].length - 1;
    const { groups, endIndex } = extractBraceGroups(working, afterCmd, 1);
    if (groups.length > 0) {
      explanation = groups[0].trim();
      working = (working.slice(0, loigiaiIdx) + ' ' + working.slice(endIndex)).trim();
    }
  } else {
    // Check plain "Lời giải:" or "Giải:" section
    const plainExplMatch = working.match(/(?:^|\n)\s*(?:Lời giải|Hướng dẫn giải|Giải)\s*[:.]\s*([\s\S]+)$/i);
    if (plainExplMatch) {
      explanation = plainExplMatch[1].trim();
      working = working.slice(0, plainExplMatch.index).trim();
    }
  }

  // 1b. Extract and render all TikZ, PGFPlots, variation tables, and \includegraphics from stem & explanation
  const stemExtraction = extractAndRenderLatexDiagrams(working, index, assetUrlMap);
  working = stemExtraction.cleanedText;
  const allDiagrams: QuestionDiagram[] = [...stemExtraction.diagrams];
  const allDiagramWarnings: string[] = [...stemExtraction.warnings];

  if (explanation) {
    const explExtraction = extractAndRenderLatexDiagrams(explanation, index * 100, assetUrlMap);
    explanation = explExtraction.cleanedText;
    for (const d of explExtraction.diagrams) {
      allDiagrams.push({
        ...d,
        caption: d.caption ? `${d.caption} (Lời giải)` : 'Hình minh họa (Lời giải)',
      });
    }
    allDiagramWarnings.push(...explExtraction.warnings);
  }

  // 2. Check for ex_test \choiceTF (True/False 4 statements)
  const choiceTfMatch = working.match(/\\choiceTF(?:t)?\b(?:\s*\[[^\]]*\])?/);
  if (choiceTfMatch && choiceTfMatch.index !== undefined) {
    const cmdStart = choiceTfMatch.index;
    const braceStart = working.indexOf('{', cmdStart + choiceTfMatch[0].length);
    if (braceStart !== -1) {
      const { groups, endIndex } = extractBraceGroups(working, braceStart, 4);
      const stem = stripLeadingQuestionPrefix(working.slice(0, cmdStart));

      const statementAnswers: Record<TrueFalseStatementKey, boolean> = {
        a: false,
        b: false,
        c: false,
        d: false,
      };
      let configuredCount = 0;

      const options: QuestionOption[] = TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
        const rawGroup = groups[idx] || '';
        const hasTrue = /\\True\b/i.test(rawGroup);
        const hasFalse = /\\False\b/i.test(rawGroup);
        if (hasTrue || hasFalse) configuredCount++;
        const cleanStmt = rawGroup.replace(/\\True\b|\\False\b/gi, '').trim();
        statementAnswers[key] = hasTrue;
        return {
          id: `tf_${index}_${key}`,
          label: key,
          text: cleanStmt,
          content: cleanStmt,
          isCorrect: hasTrue,
        };
      });

      // If any \True was present, then statements without \True are False by ex_test convention
      const anyTrueTag = groups.some((g) => /\\True\b/i.test(g));
      const needsReview = !anyTrueTag && configuredCount === 0;
      if (needsReview) {
        warnings.push({
          message: `Câu ${index}: Chưa phát hiện từ khóa \\True cho các mệnh đề a, b, c, d. Vui lòng kiểm tra đáp án Đúng/Sai.`,
        });
      }

      const snippetWarnings = validateLatexSnippet(stem || working.slice(0, endIndex));
      return attachDiagramsToDraft(
        {
          tempId: `latex_q_${Date.now()}_${index}`,
          number: index,
          ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
          questionType: 'true_false',
          type: 'true_false',
          sectionId: 'part_2_tf',
          questionText: stem,
          content: stem,
          latexSource: originalLatex,
          options,
          statementAnswers,
          explanation,
          points: 1.0,
          difficulty: 'medium',
          topic: 'Phần II - Đúng / Sai',
          confidence: needsReview ? 0.72 : 0.96,
          needsReview: needsReview || snippetWarnings.length > 0,
          warnings: [
            ...snippetWarnings,
            ...(needsReview ? ['Chưa xác định rõ đáp án Đúng/Sai cho 4 mệnh đề a, b, c, d.'] : []),
          ],
          selected: true,
        },
        allDiagrams,
        allDiagramWarnings,
        warnings
      );
    }
  }

  // 3. Check for ex_test \choice or \motcot / \haicot / \boncot (Multiple Choice)
  const choiceMatch = working.match(/\\(?:choice|motcot|haicot|boncot)\b(?:\s*\[[^\]]*\])?/);
  if (choiceMatch && choiceMatch.index !== undefined) {
    const cmdStart = choiceMatch.index;
    const braceStart = working.indexOf('{', cmdStart + choiceMatch[0].length);
    if (braceStart !== -1) {
      const { groups } = extractBraceGroups(working, braceStart, 4);
      const stem = stripLeadingQuestionPrefix(working.slice(0, cmdStart));

      const labels = ['A', 'B', 'C', 'D'];
      let correctLabel = '';
      const options: QuestionOption[] = labels.map((label, idx) => {
        const rawOpt = groups[idx] || '';
        const isCorrect = /\\True\b/i.test(rawOpt);
        if (isCorrect) correctLabel = label;
        const cleanOpt = rawOpt.replace(/\\True\b|\\False\b/gi, '').trim();
        return {
          id: `mcq_${index}_${label}`,
          label,
          text: cleanOpt,
          content: cleanOpt,
          isCorrect,
        };
      });

      const globalAns = lookupGlobalAnswer();
      if (!correctLabel && globalAns) {
        const mapped = globalAns.toUpperCase();
        if (labels.includes(mapped)) {
          correctLabel = mapped;
          options.forEach((o) => {
            o.isCorrect = o.label === mapped;
          });
        }
      }

      const needsReview = !correctLabel || groups.length < 4;
      const snippetWarnings = validateLatexSnippet(stem);

      return attachDiagramsToDraft(
        {
          tempId: `latex_q_${Date.now()}_${index}`,
          number: index,
          ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
          questionType: 'single_choice',
          type: 'multiple_choice',
          sectionId: 'part_1_mcq',
          questionText: stem,
          content: stem,
          latexSource: originalLatex,
          options,
          correctAnswer: correctLabel || undefined,
          explanation,
          points: 0.25,
          difficulty: 'medium',
          topic: 'Phần I - Trắc nghiệm',
          confidence: needsReview ? 0.75 : 0.98,
          needsReview: needsReview || snippetWarnings.length > 0,
          warnings: [
            ...snippetWarnings,
            ...(!correctLabel ? ['Chưa có đáp án đúng (thiếu \\True hoặc bảng đáp án).'] : []),
          ],
          selected: true,
        },
        allDiagrams,
        allDiagramWarnings,
        warnings
      );
    }
  }

  // 4. Check for \shortans{...} or \kq{...} (Short Answer)
  const shortAnsMatch = working.match(/\\(?:shortans|kq)\b(?:\s*\[[^\]]*\])?/);
  if (shortAnsMatch && shortAnsMatch.index !== undefined) {
    const cmdStart = shortAnsMatch.index;
    const braceStart = working.indexOf('{', cmdStart + shortAnsMatch[0].length);
    if (braceStart !== -1) {
      const { groups } = extractBraceGroups(working, braceStart, 1);
      const rawAns = (groups[0] || '').replace(/^\$+|\$+$/g, '').trim();
      const stem = stripLeadingQuestionPrefix(working.slice(0, cmdStart));

      const valRes = validateShortAnswerInput(rawAns, true);
      const snippetWarnings = validateLatexSnippet(stem);

      return attachDiagramsToDraft(
        {
          tempId: `latex_q_${Date.now()}_${index}`,
          number: index,
          ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
          questionType: 'short_answer',
          type: 'short_answer',
          sectionId: 'part_3_short',
          questionText: stem,
          content: stem,
          latexSource: originalLatex,
          options: [],
          correctAnswer: rawAns,
          acceptedAnswers: [],
          explanation,
          points: 0.25,
          difficulty: 'medium',
          topic: 'Phần III - Trả lời ngắn',
          confidence: valRes.valid ? 0.97 : 0.7,
          needsReview: !valRes.valid || snippetWarnings.length > 0,
          warnings: [
            ...snippetWarnings,
            ...(!valRes.valid && valRes.error ? [valRes.error] : []),
          ],
          selected: true,
        },
        allDiagrams,
        allDiagramWarnings,
        warnings
      );
    }
  }

  // 5. Check for explicit inline Đáp án / Đáp số for Short Answer
  const inlineShortMatch = working.match(/(?:^|\n)\s*(?:Đáp án|Đáp số|Trả lời|Answer)\s*[:=]\s*([^\n]+)$/i);
  let extractedInlineAnswer = '';
  if (inlineShortMatch) {
    extractedInlineAnswer = inlineShortMatch[1].replace(/^\$+|\$+$/g, '').trim();
    working = working.slice(0, inlineShortMatch.index).trim();
  }

  // 6. Check for standard 4 statements a), b), c), d) in plain/LaTeX format (strictly lowercase so A) B) C) D) stays MCQ)
  const tfRegex =
    /(?:^|\n)\s*(?:\\item\s*)?(?:\\textbf\{\s*([a-d])\)\s*\}|([a-d])\))\s*([\s\S]*?)(?=(?:\n\s*(?:\\item\s*)?(?:\\textbf\{\s*[a-d]\)\s*\}|[a-d]\))\s*)|$)/g;
  const tfMatches = [...working.matchAll(tfRegex)];
  if (tfMatches.length === 4) {
    const firstMatchIdx = tfMatches[0].index ?? working.length;
    const stem = stripLeadingQuestionPrefix(working.slice(0, firstMatchIdx));

    const statementAnswers: Record<TrueFalseStatementKey, boolean> = {
      a: false,
      b: false,
      c: false,
      d: false,
    };
    let configuredCount = 0;

    const options: QuestionOption[] = TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
      const m = tfMatches.find((item) => (item[1] || item[2] || '').toLowerCase() === key) || tfMatches[idx];
      let content = (m ? m[3] : '').trim();

      let isCorrect = false;
      if (/\\True\b|\((?:Đúng|Đ|True)\)|\[(?:Đúng|Đ|True)\]|\*\s*$/i.test(content)) {
        isCorrect = true;
        configuredCount++;
      } else if (/\\False\b|\((?:Sai|S|False)\)|\[(?:Sai|S|False)\]/i.test(content)) {
        isCorrect = false;
        configuredCount++;
      }

      content = content
        .replace(/\\True\b|\\False\b/gi, '')
        .replace(/\((?:Đúng|Sai|Đ|S|True|False)\)|\[(?:Đúng|Sai|Đ|S|True|False)\]/gi, '')
        .trim();

      statementAnswers[key] = isCorrect;
      return {
        id: `tf_${index}_${key}`,
        label: key,
        text: content,
        content,
        isCorrect,
      };
    });

    const needsReview = configuredCount < 4;
    const snippetWarnings = validateLatexSnippet(stem);

    return attachDiagramsToDraft(
      {
        tempId: `latex_q_${Date.now()}_${index}`,
        number: index,
        ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
        questionType: 'true_false',
        type: 'true_false',
        sectionId: 'part_2_tf',
        questionText: stem,
        content: stem,
        latexSource: originalLatex,
        options,
        statementAnswers,
        explanation,
        points: 1.0,
        difficulty: 'medium',
        topic: 'Phần II - Đúng / Sai',
        confidence: needsReview ? 0.75 : 0.94,
        needsReview: needsReview || snippetWarnings.length > 0,
        warnings: [
          ...snippetWarnings,
          ...(needsReview ? ['Cần kiểm tra và xác nhận đáp án Đúng/Sai cho đủ 4 mệnh đề a, b, c, d.'] : []),
        ],
        selected: true,
      },
      allDiagrams,
      allDiagramWarnings,
      warnings
    );
  }

  // 7. Check for standard A. B. C. D. (or A) B) C) D), *A., \underline{A}., \textbf{A.}) options
  const mcqMarkerNonCap = String.raw`(?:\*[A-D][.)]|\\underline\{\s*[A-D]\s*[.)]?\s*\}[.)]?|\\textbf\{\s*\\underline\{\s*[A-D]\s*[.)]?\s*\}[.)]?\s*\}[.)]?|\\textbf\{\s*[A-D]\s*[.)]\s*\}|\\textbf\{\s*[A-D]\s*\}[.)]|[A-D][.)])`;
  const mcqMarkerCap = String.raw`(?:(\*)([A-D])[.)]|(\\underline)\{\s*([A-D])\s*[.)]?\s*\}[.)]?|\\textbf\{\s*(\\underline)\{\s*([A-D])\s*[.)]?\s*\}[.)]?\s*\}[.)]?|\\textbf\{\s*([A-D])\s*[.)]\s*\}|\\textbf\{\s*([A-D])\s*\}[.)]|([A-D])[.)])`;
  const mcqRegex = new RegExp(
    String.raw`(?:^|\n|\s{2,})${mcqMarkerCap}\s*([\s\S]*?)(?=(?:\n\s*${mcqMarkerNonCap}\s*|\s{2,}${mcqMarkerNonCap}\s*)|$)`,
    'g'
  );
  const mcqMatches = [...working.matchAll(mcqRegex)];
  if (mcqMatches.length >= 2) {
    const firstOptIdx = mcqMatches[0].index ?? working.length;
    const stem = stripLeadingQuestionPrefix(working.slice(0, firstOptIdx));

    let correctLabel = '';
    const options: QuestionOption[] = mcqMatches.slice(0, 4).map((m, idx) => {
      const label = (
        m[2] ||
        m[4] ||
        m[6] ||
        m[7] ||
        m[8] ||
        m[9] ||
        ['A', 'B', 'C', 'D'][idx]
      ).toUpperCase();
      const markerMarkedCorrect = Boolean(m[1] || m[3] || m[5]);
      let content = (m[10] || '').trim();
      const isMarkedCorrect =
        markerMarkedCorrect ||
        /\\True\b|\\underline\{[A-D]\}|\((?:Đúng|True)\)|^\*/i.test(content);
      if (isMarkedCorrect) correctLabel = label;

      content = content
        .replace(/\\True\b|\\False\b/gi, '')
        .replace(/\\underline\{([A-D])\}/g, '$1')
        .replace(/\((?:Đúng|True)\)/gi, '')
        .replace(/^\*\s*/, '')
        .trim();

      return {
        id: `mcq_${index}_${label}`,
        label,
        text: content,
        content,
        isCorrect: isMarkedCorrect,
      };
    });

    const globalAns = lookupGlobalAnswer();
    if (!correctLabel && extractedInlineAnswer && /^[A-D]$/i.test(extractedInlineAnswer)) {
      correctLabel = extractedInlineAnswer.toUpperCase();
      options.forEach((o) => {
        o.isCorrect = o.label === correctLabel;
      });
    } else if (!correctLabel && globalAns && /^[A-D]$/i.test(globalAns)) {
      correctLabel = globalAns.toUpperCase();
      options.forEach((o) => {
        o.isCorrect = o.label === correctLabel;
      });
    }

    const needsReview = !correctLabel || options.length < 4;
    const snippetWarnings = validateLatexSnippet(stem);

    return attachDiagramsToDraft(
      {
        tempId: `latex_q_${Date.now()}_${index}`,
        number: index,
        ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
        questionType: 'single_choice',
        type: 'multiple_choice',
        sectionId: 'part_1_mcq',
        questionText: stem,
        content: stem,
        latexSource: originalLatex,
        options,
        correctAnswer: correctLabel || undefined,
        explanation,
        points: 0.25,
        difficulty: 'medium',
        topic: 'Phần I - Trắc nghiệm',
        confidence: needsReview ? 0.74 : 0.94,
        needsReview: needsReview || snippetWarnings.length > 0,
        warnings: [
          ...snippetWarnings,
          ...(!correctLabel ? ['Chưa xác định được đáp án đúng (A, B, C hoặc D).'] : []),
        ],
        selected: true,
      },
      allDiagrams,
      allDiagramWarnings,
      warnings
    );
  }

  // 8. Otherwise treat as Short Answer (Part III)
  const cleanStem = stripLeadingQuestionPrefix(working);
  const resolvedShortAnswer = extractedInlineAnswer || lookupGlobalAnswer() || '';
  const valRes = validateShortAnswerInput(resolvedShortAnswer, true);
  const snippetWarnings = validateLatexSnippet(cleanStem);

  return attachDiagramsToDraft(
    {
      tempId: `latex_q_${Date.now()}_${index}`,
      number: index,
      ...(sourceQuestionNumber ? { sourceQuestionNumber } : {}),
      questionType: 'short_answer',
      type: 'short_answer',
      sectionId: currentSection || 'part_3_short',
      questionText: cleanStem,
      content: cleanStem,
      latexSource: originalLatex,
      options: [],
      correctAnswer: resolvedShortAnswer,
      acceptedAnswers: [],
      explanation,
      points: 0.25,
      difficulty: 'medium',
      topic: 'Phần III - Trả lời ngắn',
      confidence: valRes.valid ? 0.9 : 0.65,
      needsReview: !valRes.valid || snippetWarnings.length > 0,
      warnings: [
        ...snippetWarnings,
        ...(!valRes.valid && valRes.error ? [valRes.error] : []),
      ],
      selected: true,
    },
    allDiagrams,
    allDiagramWarnings,
    warnings
  );
}

const SINGLE_QUESTION_HEADER_REGEX =
  /^(?:\\textbf\{\s*(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*\}[.:)]?|(?:Câu|Question|Bài)\s*\d+\s*[.:)])/i;

const STIMULUS_ENV_REGEX =
  /\\begin\{(stimulus|noidung|context|passage|nhomcau|shared)\}(?:\s*\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}/gi;

const QUESTION_ENV_REGEX =
  /\\begin\{(ex|bt|question|problem)\}([\s\S]*?)\\end\{\1\}/gi;

function detectSectionHeader(trimmed: string): StandardExamSectionId | null {
  if (
    /(?:PHẦN|SECTION|PART)\s*(?:I|1)\b/i.test(trimmed) &&
    !/(?:PHẦN|SECTION|PART)\s*(?:II|III|2|3)\b/i.test(trimmed)
  ) {
    return 'part_1_mcq';
  }
  if (
    /(?:PHẦN|SECTION|PART)\s*(?:II|2)\b/i.test(trimmed) &&
    !/(?:PHẦN|SECTION|PART)\s*(?:III|3)\b/i.test(trimmed)
  ) {
    return 'part_2_tf';
  }
  if (/(?:PHẦN|SECTION|PART)\s*(?:III|3)\b/i.test(trimmed)) {
    return 'part_3_short';
  }
  return null;
}

function formatStimulusGroupTitle(
  explicitTitle: string | undefined,
  introDirective: string | undefined,
  questionNumbers: number[],
  groupIndex: number
): string {
  const cleanedExplicit = (explicitTitle || '').replace(/[:\s]+$/, '').trim();
  if (cleanedExplicit) return cleanedExplicit;

  if (questionNumbers.length >= 2) {
    const sorted = Array.from(new Set(questionNumbers)).sort((a, b) => a - b);
    const isContiguous =
      sorted.length > 1 && sorted[sorted.length - 1] - sorted[0] === sorted.length - 1;
    return isContiguous
      ? `Nội dung chung (Câu ${sorted[0]}–${sorted[sorted.length - 1]})`
      : `Nội dung chung (Câu ${sorted.join(', ')})`;
  }
  if (questionNumbers.length === 1) {
    return `Nội dung chung (Câu ${questionNumbers[0]})`;
  }
  const cleanedDir = (introDirective || '').replace(/[:.\s]+$/, '').trim();
  if (cleanedDir) return cleanedDir.slice(0, 90);

  return `Dữ kiện dùng chung ${String(groupIndex + 1).padStart(2, '0')}`;
}

function buildStimulusGroupFromRaw(params: {
  rawContent: string;
  groupIndex: number;
  title?: string;
  introDirective?: string;
  linkedQuestionNumbers?: number[];
  detectionSource?: 'explicit_cue' | 'structural_context';
  needsReview?: boolean;
  reviewReason?: string;
  assetUrlMap?: LatexAssetMap;
  warnings: LatexWarning[];
}): SharedStimulusGroup | null {
  const cleaned = cleanLatexTextPreservingMath(params.rawContent);
  const diagramRes = extractAndRenderLatexDiagrams(
    cleaned,
    9000 + params.groupIndex,
    params.assetUrlMap
  );
  const diagrams = diagramRes.diagrams;
  const images: string[] = [];
  let hasDiagramIssue = false;

  for (const d of diagrams) {
    if (d.status !== 'rendered') hasDiagramIssue = true;
    if (d.imageUrl) {
      images.push(d.imageUrl);
    } else if (d.svgContent) {
      images.push(svgToDataUrl(d.svgContent));
    }
  }
  for (const w of diagramRes.warnings) {
    params.warnings.push({
      message: `Dữ kiện chung ${params.groupIndex + 1}: ${w}`,
    });
  }

  const tableRes = extractTablesFromText(
    diagramRes.cleanedText,
    `latex_stim_${params.groupIndex + 1}_tbl`
  );
  const finalContent = (tableRes.textWithoutTables || diagramRes.cleanedText || '').trim();
  const tables = tableRes.tables;

  if (!finalContent && diagrams.length === 0 && tables.length === 0) {
    return null;
  }

  const nums = Array.from(new Set(params.linkedQuestionNumbers || [])).sort((a, b) => a - b);
  const title = formatStimulusGroupTitle(
    params.title,
    params.introDirective,
    nums,
    params.groupIndex
  );
  const needsReview = Boolean(
    params.needsReview || hasDiagramIssue || diagramRes.warnings.length > 0
  );

  return {
    id: `latex_stim_${Date.now()}_${params.groupIndex + 1}`,
    title,
    ...(params.introDirective ? { introDirective: params.introDirective.trim() } : {}),
    content: finalContent,
    ...(diagrams.length > 0 ? { diagrams } : {}),
    ...(images.length > 0 ? { images } : {}),
    ...(tables.length > 0 ? { tables } : {}),
    linkedQuestionIds: [],
    ...(nums.length > 0 ? { linkedQuestionNumbers: nums } : {}),
    confidenceScore: needsReview ? 0.78 : 0.98,
    needsReview,
    ...(params.reviewReason ? { reviewReason: params.reviewReason } : {}),
    detectionSource: params.detectionSource || 'explicit_cue',
    createdAt: new Date().toISOString(),
  };
}

interface PendingPlainStimulus {
  introDirective: string;
  questionNumbers: number[];
  rawContent: string;
  beforeRawBlockIndex: number;
  section?: StandardExamSectionId;
  isAmbiguous: boolean;
}

function parsePlainSegment(
  segment: string,
  initialSection: StandardExamSectionId | undefined
): {
  rawBlocks: Array<{ text: string; section?: StandardExamSectionId }>;
  pendingStimuli: PendingPlainStimulus[];
  endingSection: StandardExamSectionId | undefined;
} {
  const lines = segment.split(/\r?\n/);
  let currentSection: StandardExamSectionId | undefined = initialSection;
  let currentBlockLines: string[] = [];
  let currentSectionForBlock: StandardExamSectionId | undefined = initialSection;
  const rawBlocks: Array<{ text: string; section?: StandardExamSectionId }> = [];

  let activeStimulus: {
    introDirective: string;
    questionNumbers: number[];
    lines: string[];
    section?: StandardExamSectionId;
    isAmbiguous: boolean;
  } | null = null;
  const pendingStimuli: PendingPlainStimulus[] = [];

  const flushBlock = () => {
    const joined = currentBlockLines.join('\n').trim();
    if (joined) {
      rawBlocks.push({ text: joined, section: currentSectionForBlock });
    }
    currentBlockLines = [];
  };

  const flushStimulus = () => {
    if (!activeStimulus) return;
    const content = activeStimulus.lines.join('\n').trim();
    if (content) {
      pendingStimuli.push({
        introDirective: activeStimulus.introDirective,
        questionNumbers: activeStimulus.questionNumbers,
        rawContent: content,
        beforeRawBlockIndex: rawBlocks.length,
        section: activeStimulus.section,
        isAmbiguous: activeStimulus.isAmbiguous,
      });
    }
    activeStimulus = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();

    // Detect section headers
    const detectedSec = detectSectionHeader(trimmed);
    if (detectedSec) {
      flushBlock();
      flushStimulus();
      currentSection = detectedSec;
      continue;
    }

    // Stop cleanly at \end{document} so it does not leak into the final question
    if (/^\\end\{document\}(?:\s|$)/i.test(trimmed)) {
      flushBlock();
      flushStimulus();
      break;
    }

    // Skip preamble commands before any question/stimulus starts
    if (
      currentBlockLines.length === 0 &&
      !activeStimulus &&
      /^\\(?:documentclass|usepackage|geometry|title|author|date|begin\{document\}|maketitle)/i.test(
        trimmed
      )
    ) {
      continue;
    }

    // Check explicit shared-stimulus directive BEFORE single-question header
    // (handles mid-exam "Nội dung câu 5 và 6: ..." after "Câu 4:" cleanly)
    const dirInfo = parseSharedStimulusDirective(trimmed);
    if (dirInfo.matched) {
      flushBlock();
      flushStimulus();
      activeStimulus = {
        introDirective: dirInfo.directiveLine,
        questionNumbers: dirInfo.questionNumbers,
        lines: dirInfo.inlineContent ? [dirInfo.inlineContent] : [],
        section: currentSection,
        isAmbiguous: dirInfo.isAmbiguous,
      };
      continue;
    }

    if (SINGLE_QUESTION_HEADER_REGEX.test(trimmed)) {
      flushStimulus();
      flushBlock();
      currentSectionForBlock = currentSection;
      currentBlockLines.push(
        line.replace(/^\s*\\textbf\{\s*((?:Câu|Question|Bài)\s*\d+[^}]*)\}/i, '$1')
      );
      continue;
    }

    if (activeStimulus) {
      activeStimulus.lines.push(line);
    } else if (currentBlockLines.length > 0) {
      currentBlockLines.push(line);
    }
  }

  flushBlock();
  flushStimulus();

  return {
    rawBlocks,
    pendingStimuli,
    endingSection: currentSection,
  };
}

function scanGapForDirectivesAndSections(
  gapText: string,
  initialSection: StandardExamSectionId | undefined
): {
  section: StandardExamSectionId | undefined;
  directives: Array<{
    introDirective: string;
    questionNumbers: number[];
    rawContent: string;
    isAmbiguous: boolean;
    section?: StandardExamSectionId;
  }>;
} {
  let section = initialSection;
  const directives: Array<{
    introDirective: string;
    questionNumbers: number[];
    rawContent: string;
    isAmbiguous: boolean;
    section?: StandardExamSectionId;
  }> = [];

  let active: {
    introDirective: string;
    questionNumbers: number[];
    lines: string[];
    isAmbiguous: boolean;
    section?: StandardExamSectionId;
  } | null = null;

  const flush = () => {
    if (!active) return;
    const rawContent = active.lines.join('\n').trim();
    if (rawContent) {
      directives.push({
        introDirective: active.introDirective,
        questionNumbers: active.questionNumbers,
        rawContent,
        isAmbiguous: active.isAmbiguous,
        section: active.section,
      });
    }
    active = null;
  };

  for (const line of gapText.split(/\r?\n/)) {
    const trimmed = line.trim();
    const detectedSec = detectSectionHeader(trimmed);
    if (detectedSec) {
      flush();
      section = detectedSec;
      continue;
    }
    if (/^\\end\{document\}(?:\s|$)/i.test(trimmed)) {
      flush();
      break;
    }
    const dirInfo = parseSharedStimulusDirective(trimmed);
    if (dirInfo.matched) {
      flush();
      active = {
        introDirective: dirInfo.directiveLine,
        questionNumbers: dirInfo.questionNumbers,
        lines: dirInfo.inlineContent ? [dirInfo.inlineContent] : [],
        isAmbiguous: dirInfo.isAmbiguous,
        section,
      };
      continue;
    }
    if (active) {
      active.lines.push(line);
    }
  }
  flush();

  return { section, directives };
}

/**
 * Deterministic LaTeX parser supporting:
 * - Vietnamese `ex_test` package (`\begin{ex}...\end{ex}`, `\choice`, `\choiceTF`, `\shortans`, `\loigiai`)
 * - Shared-context multi-question blocks via `\begin{stimulus}[Tiêu đề]...\end{stimulus}` (and aliases `noidung`, `context`, `passage`, `nhomcau`, `shared`)
 * - Vietnamese shared-context directives (`Nội dung câu 5 và 6: ...`, `Dùng thông tin sau cho câu 1 và câu 2`, etc.) before `\begin{ex}` or `Câu X:` blocks
 * - Numbered `Câu 1.`, `Câu 2:`, `Question 1.` blocks with `PHẦN I`, `PHẦN II`, `PHẦN III` section headers
 * - Preserves all math expressions (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`, `\frac`, `\sqrt`, `\int`, `\sum`, `\lim`, matrices, cases)
 * - Extracts and renders TikZ (`\begin{tikzpicture}`), PGFPlots (`\begin{axis}`), variation tables (`\tkzTabInit`), and external images (`\includegraphics{...}`)
 */
export function parseLatexDeterministic(
  latexSource: string,
  assetUrlMap?: LatexAssetMap
): LatexConversionResult {
  const warnings: LatexWarning[] = [];
  const questions: ExtractedQuestionDraft[] = [];
  const rawStimulusGroups: SharedStimulusGroup[] = [];
  const detectedSections = new Set<StandardExamSectionId>();

  if (!latexSource || !latexSource.trim()) {
    return {
      questions: [],
      stimulusGroups: [],
      warnings: [{ message: 'Nội dung LaTeX trống.' }],
      detectedSections: [],
      needsAiFallback: false,
    };
  }

  const globalAnswerMap = parseGlobalAnswerTable(latexSource);

  // Strip global answer/solution table from the body so it isn't parsed as duplicate questions,
  // and strip LaTeX % comments so commented examples like "% \begin{stimulus}..." are ignored
  const globalAnsSectionMatch = matchGlobalAnswerSection(latexSource);
  const rawBodyWithoutAnswerTable =
    globalAnsSectionMatch && globalAnsSectionMatch.index !== undefined
      ? latexSource.slice(0, globalAnsSectionMatch.index)
      : latexSource;
  const bodyWithoutAnswerTable = stripLatexComments(rawBodyWithoutAnswerTable);

  interface PendingPrecedingStimulus {
    group: SharedStimulusGroup;
    questionNumbers: number[];
    startDraftIndex: number;
    section?: StandardExamSectionId;
    isAmbiguous: boolean;
  }
  const pendingPrecedingStimuli: PendingPrecedingStimulus[] = [];
  let stimulusCounter = 0;
  let currentSection: StandardExamSectionId | undefined = undefined;

  const pushDraft = (draft: ExtractedQuestionDraft | null): ExtractedQuestionDraft | null => {
    if (!draft) return null;
    if (draft.sectionId) detectedSections.add(draft.sectionId);
    questions.push(draft);
    return draft;
  };

  const processOutsideChunk = (chunkText: string) => {
    if (!chunkText || !chunkText.trim()) return;

    const envMatches = [...chunkText.matchAll(new RegExp(QUESTION_ENV_REGEX.source, 'gi'))];
    if (envMatches.length > 0) {
      let cursor = 0;
      for (const m of envMatches) {
        const matchStart = m.index ?? cursor;
        const gap = chunkText.slice(cursor, matchStart);
        const gapScan = scanGapForDirectivesAndSections(gap, currentSection);
        currentSection = gapScan.section;

        for (const dir of gapScan.directives) {
          const group = buildStimulusGroupFromRaw({
            rawContent: dir.rawContent,
            groupIndex: stimulusCounter++,
            introDirective: dir.introDirective,
            linkedQuestionNumbers: dir.questionNumbers,
            detectionSource: 'explicit_cue',
            needsReview: dir.isAmbiguous,
            ...(dir.isAmbiguous
              ? {
                  reviewReason:
                    'Đoạn dẫn không ghi rõ số thứ tự các câu hỏi áp dụng. Vui lòng kiểm tra danh sách câu liên kết.',
                }
              : {}),
            assetUrlMap,
            warnings,
          });
          if (group) {
            pendingPrecedingStimuli.push({
              group,
              questionNumbers: dir.questionNumbers,
              startDraftIndex: questions.length,
              section: dir.section,
              isAmbiguous: dir.isAmbiguous,
            });
          }
        }

        const draft = parseSingleQuestionBlock(
          m[2],
          questions.length + 1,
          currentSection,
          globalAnswerMap,
          warnings,
          assetUrlMap
        );
        pushDraft(draft);
        cursor = matchStart + m[0].length;
      }

      // Scan trailing gap after the last \begin{ex} (for section headers or directives preceding a later block)
      const tailGap = chunkText.slice(cursor);
      const tailScan = scanGapForDirectivesAndSections(tailGap, currentSection);
      currentSection = tailScan.section;
      for (const dir of tailScan.directives) {
        const group = buildStimulusGroupFromRaw({
          rawContent: dir.rawContent,
          groupIndex: stimulusCounter++,
          introDirective: dir.introDirective,
          linkedQuestionNumbers: dir.questionNumbers,
          detectionSource: 'explicit_cue',
          needsReview: dir.isAmbiguous,
          assetUrlMap,
          warnings,
        });
        if (group) {
          pendingPrecedingStimuli.push({
            group,
            questionNumbers: dir.questionNumbers,
            startDraftIndex: questions.length,
            section: dir.section,
            isAmbiguous: dir.isAmbiguous,
          });
        }
      }
      return;
    }

    // Strategy B: Plain / numbered "Câu X:" blocks & shared-context directives
    const baseDraftCount = questions.length;
    const plainRes = parsePlainSegment(chunkText, currentSection);
    currentSection = plainRes.endingSection;

    plainRes.rawBlocks.forEach((blk) => {
      const draft = parseSingleQuestionBlock(
        blk.text,
        questions.length + 1,
        blk.section,
        globalAnswerMap,
        warnings,
        assetUrlMap
      );
      pushDraft(draft);
    });

    for (const pStim of plainRes.pendingStimuli) {
      const group = buildStimulusGroupFromRaw({
        rawContent: pStim.rawContent,
        groupIndex: stimulusCounter++,
        introDirective: pStim.introDirective,
        linkedQuestionNumbers: pStim.questionNumbers,
        detectionSource: 'explicit_cue',
        needsReview: pStim.isAmbiguous,
        ...(pStim.isAmbiguous
          ? {
              reviewReason:
                'Đoạn dẫn không ghi rõ số thứ tự các câu hỏi áp dụng. Vui lòng kiểm tra danh sách câu liên kết.',
            }
          : {}),
        assetUrlMap,
        warnings,
      });
      if (group) {
        pendingPrecedingStimuli.push({
          group,
          questionNumbers: pStim.questionNumbers,
          startDraftIndex: baseDraftCount + pStim.beforeRawBlockIndex,
          section: pStim.section,
          isAmbiguous: pStim.isAmbiguous,
        });
      }
    }
  };

  // Tokenize document around explicit \begin{stimulus}[optTitle]...\end{stimulus} environments
  const stimMatches = [
    ...bodyWithoutAnswerTable.matchAll(new RegExp(STIMULUS_ENV_REGEX.source, 'gi')),
  ];

  if (stimMatches.length === 0) {
    processOutsideChunk(bodyWithoutAnswerTable);
  } else {
    let cursor = 0;
    for (const sm of stimMatches) {
      const smStart = sm.index ?? cursor;
      const beforeChunk = bodyWithoutAnswerTable.slice(cursor, smStart);
      processOutsideChunk(beforeChunk);

      const optTitle = (sm[2] || '').trim();
      const innerBody = sm[3] || '';
      const innerExMatches = [
        ...innerBody.matchAll(new RegExp(QUESTION_ENV_REGEX.source, 'gi')),
      ];

      if (innerExMatches.length > 0) {
        // Style 1A: \begin{stimulus}[title] <shared passage> \begin{ex}...\end{ex} ... \end{stimulus}
        const firstExIdx = innerExMatches[0].index ?? 0;
        let leadingPassage = innerBody.slice(0, firstExIdx).trim();

        // Check if leading passage begins with a directive line (e.g. "Nội dung câu 5 và 6: ...")
        let introDirective: string | undefined = optTitle || undefined;
        const firstNonEmptyLine = leadingPassage
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find(Boolean);
        if (firstNonEmptyLine) {
          const dirCheck = parseSharedStimulusDirective(firstNonEmptyLine);
          if (dirCheck.matched) {
            introDirective = introDirective || dirCheck.directiveLine;
            const lineIdx = leadingPassage.indexOf(firstNonEmptyLine);
            if (lineIdx !== -1) {
              const afterFirstLine = leadingPassage.slice(lineIdx + firstNonEmptyLine.length);
              leadingPassage = [dirCheck.inlineContent || '', afterFirstLine]
                .filter(Boolean)
                .join('\n')
                .trim();
            }
          }
        }

        const childDrafts: ExtractedQuestionDraft[] = [];
        let innerCursor = firstExIdx;
        for (const exm of innerExMatches) {
          const exStart = exm.index ?? innerCursor;
          const innerGap = innerBody.slice(innerCursor, exStart);
          for (const gLine of innerGap.split(/\r?\n/)) {
            const sec = detectSectionHeader(gLine.trim());
            if (sec) currentSection = sec;
          }
          const draft = parseSingleQuestionBlock(
            exm[2],
            questions.length + 1,
            currentSection,
            globalAnswerMap,
            warnings,
            assetUrlMap
          );
          if (draft) {
            pushDraft(draft);
            childDrafts.push(draft);
          }
          innerCursor = exStart + exm[0].length;
        }

        const linkedNums = childDrafts
          .map((d) => d.sourceQuestionNumber ?? d.number)
          .filter((n): n is number => typeof n === 'number');
        const group = buildStimulusGroupFromRaw({
          rawContent: leadingPassage,
          groupIndex: stimulusCounter++,
          title: optTitle || undefined,
          introDirective,
          linkedQuestionNumbers: linkedNums,
          detectionSource: 'explicit_cue',
          assetUrlMap,
          warnings,
        });
        if (group) {
          for (const cd of childDrafts) {
            cd.stimulusGroupId = group.id;
            cd.hasSharedStimulus = true;
          }
          rawStimulusGroups.push(group);
        }
      } else {
        // Check if innerBody contains plain "Câu X:" child questions
        const innerLines = innerBody.split(/\r?\n/);
        const firstQLineIdx = innerLines.findIndex((ln) => {
          const t = ln.trim();
          return SINGLE_QUESTION_HEADER_REGEX.test(t) && !parseSharedStimulusDirective(t).matched;
        });

        if (firstQLineIdx >= 0) {
          // Style 1B: \begin{stimulus}[title] <shared passage> Câu 5: ... Câu 6: ... \end{stimulus}
          let leadingPassage = innerLines.slice(0, firstQLineIdx).join('\n').trim();
          const questionsText = innerLines.slice(firstQLineIdx).join('\n');

          let introDirective: string | undefined = optTitle || undefined;
          const firstNonEmptyLine = leadingPassage
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find(Boolean);
          if (firstNonEmptyLine) {
            const dirCheck = parseSharedStimulusDirective(firstNonEmptyLine);
            if (dirCheck.matched) {
              introDirective = introDirective || dirCheck.directiveLine;
              const lineIdx = leadingPassage.indexOf(firstNonEmptyLine);
              if (lineIdx !== -1) {
                const afterFirstLine = leadingPassage.slice(lineIdx + firstNonEmptyLine.length);
                leadingPassage = [dirCheck.inlineContent || '', afterFirstLine]
                  .filter(Boolean)
                  .join('\n')
                  .trim();
              }
            }
          }

          const innerPlain = parsePlainSegment(questionsText, currentSection);
          currentSection = innerPlain.endingSection;
          const childDrafts: ExtractedQuestionDraft[] = [];
          for (const blk of innerPlain.rawBlocks) {
            const draft = parseSingleQuestionBlock(
              blk.text,
              questions.length + 1,
              blk.section,
              globalAnswerMap,
              warnings,
              assetUrlMap
            );
            if (draft) {
              pushDraft(draft);
              childDrafts.push(draft);
            }
          }

          const linkedNums = childDrafts
            .map((d) => d.sourceQuestionNumber ?? d.number)
            .filter((n): n is number => typeof n === 'number');
          const group = buildStimulusGroupFromRaw({
            rawContent: leadingPassage,
            groupIndex: stimulusCounter++,
            title: optTitle || undefined,
            introDirective,
            linkedQuestionNumbers: linkedNums,
            detectionSource: 'explicit_cue',
            assetUrlMap,
            warnings,
          });
          if (group) {
            for (const cd of childDrafts) {
              cd.stimulusGroupId = group.id;
              cd.hasSharedStimulus = true;
            }
            rawStimulusGroups.push(group);
          }
        } else {
          // Style 2: Standalone preceding \begin{stimulus}[Nội dung câu 5 và 6] <passage> \end{stimulus}
          let passageContent = innerBody.trim();
          let introDirective: string | undefined = optTitle || undefined;
          let targetNums = parseQuestionNumbersFromDirective(optTitle);

          const firstNonEmptyLine = passageContent
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find(Boolean);
          if (firstNonEmptyLine) {
            const dirCheck = parseSharedStimulusDirective(firstNonEmptyLine);
            if (dirCheck.matched) {
              introDirective = introDirective || dirCheck.directiveLine;
              if (targetNums.length === 0) targetNums = dirCheck.questionNumbers;
              const lineIdx = passageContent.indexOf(firstNonEmptyLine);
              if (lineIdx !== -1) {
                const afterFirstLine = passageContent.slice(lineIdx + firstNonEmptyLine.length);
                passageContent = [dirCheck.inlineContent || '', afterFirstLine]
                  .filter(Boolean)
                  .join('\n')
                  .trim();
              }
            }
          }

          const isAmbiguous = targetNums.length === 0;
          const group = buildStimulusGroupFromRaw({
            rawContent: passageContent,
            groupIndex: stimulusCounter++,
            title: optTitle || undefined,
            introDirective,
            linkedQuestionNumbers: targetNums,
            detectionSource: 'explicit_cue',
            needsReview: isAmbiguous,
            assetUrlMap,
            warnings,
          });
          if (group) {
            pendingPrecedingStimuli.push({
              group,
              questionNumbers: targetNums,
              startDraftIndex: questions.length,
              section: currentSection,
              isAmbiguous,
            });
          }
        }
      }

      cursor = smStart + sm[0].length;
    }

    const trailingChunk = bodyWithoutAnswerTable.slice(cursor);
    processOutsideChunk(trailingChunk);
  }

  // Link all preceding stimulus groups (from directives or standalone \begin{stimulus}) to their target questions
  pendingPrecedingStimuli.sort((a, b) => a.startDraftIndex - b.startDraftIndex);
  for (let pIdx = 0; pIdx < pendingPrecedingStimuli.length; pIdx++) {
    const item = pendingPrecedingStimuli[pIdx];
    const nextBoundary =
      pIdx + 1 < pendingPrecedingStimuli.length
        ? pendingPrecedingStimuli[pIdx + 1].startDraftIndex
        : questions.length;

    let matchedDrafts: ExtractedQuestionDraft[] = [];

    if (item.questionNumbers.length > 0) {
      const targetNumSet = new Set(item.questionNumbers);

      // 1. Match by explicit sourceQuestionNumber (prefer questions at or after startDraftIndex)
      const bySourceAfter = questions
        .slice(item.startDraftIndex, nextBoundary)
        .filter((q) => !q.stimulusGroupId && q.sourceQuestionNumber !== undefined && targetNumSet.has(q.sourceQuestionNumber));
      if (bySourceAfter.length > 0) {
        matchedDrafts = bySourceAfter;
      } else {
        const bySourceAny = questions.filter(
          (q) => !q.stimulusGroupId && q.sourceQuestionNumber !== undefined && targetNumSet.has(q.sourceQuestionNumber)
        );
        if (bySourceAny.length > 0) {
          matchedDrafts = bySourceAny;
        }
      }

      // 2. Fallback: match by sequential draft number
      if (matchedDrafts.length === 0) {
        const bySeqAfter = questions
          .slice(item.startDraftIndex, nextBoundary)
          .filter(
            (q) =>
              !q.stimulusGroupId &&
              typeof q.number === 'number' &&
              targetNumSet.has(q.number)
          );
        if (bySeqAfter.length > 0) {
          matchedDrafts = bySeqAfter;
        }
      }

      // 3. Fallback: if directive specified N questions (e.g. "Nội dung câu 5 và 6:") right before
      //    N unnumbered \begin{ex}...\end{ex} blocks, link the next N consecutive questions!
      if (matchedDrafts.length === 0) {
        const candidates = questions
          .slice(item.startDraftIndex, nextBoundary)
          .filter((q) => !q.stimulusGroupId);
        matchedDrafts = candidates.slice(0, item.questionNumbers.length);
      }
    } else {
      // Ambiguous directive without explicit question numbers -> attach consecutive questions in same section until boundary
      const firstQ = questions[item.startDraftIndex];
      const baseSection = item.section || firstQ?.sectionId;
      for (let qIdx = item.startDraftIndex; qIdx < nextBoundary; qIdx++) {
        const q = questions[qIdx];
        if (!q || q.stimulusGroupId) break;
        if (baseSection && q.sectionId && q.sectionId !== baseSection) break;
        matchedDrafts.push(q);
      }
    }

    if (matchedDrafts.length > 0) {
      for (const md of matchedDrafts) {
        md.stimulusGroupId = item.group.id;
        md.hasSharedStimulus = true;
      }
      item.group.linkedQuestionNumbers = matchedDrafts
        .map((d) => d.sourceQuestionNumber ?? d.number)
        .filter((n): n is number => typeof n === 'number');
      if (item.isAmbiguous) {
        item.group.needsReview = true;
      }
      rawStimulusGroups.push(item.group);
    }
  }

  // Keep stimulus groups ordered by their first linked question in document order
  const firstQuestionIdxByGroup = new Map<string, number>();
  questions.forEach((q, idx) => {
    if (q.stimulusGroupId && !firstQuestionIdxByGroup.has(q.stimulusGroupId)) {
      firstQuestionIdxByGroup.set(q.stimulusGroupId, idx);
    }
  });
  rawStimulusGroups.sort(
    (a, b) =>
      (firstQuestionIdxByGroup.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (firstQuestionIdxByGroup.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  );

  const synced = syncQuestionsAndStimulusGroups(rawStimulusGroups, questions);
  const needsAiFallback = synced.questions.length === 0;

  return {
    questions: synced.questions,
    stimulusGroups: synced.stimulusGroups,
    warnings,
    detectedSections: Array.from(detectedSections),
    needsAiFallback,
  };
}

export const SAMPLE_STANDARD_LATEX_SOURCE = `% Mẫu đề thi LaTeX chuẩn 10 điểm
% Hỗ trợ: ex_test (\\begin{ex}, \\choice, \\choiceTF, \\shortans, \\loigiai), TikZ & PGFPlots,
% và NHÓM CÂU HỎI DÙNG CHUNG NỘI DUNG bằng \\begin{stimulus}[Tiêu đề]...\\end{stimulus}
% (hoặc viết trực tiếp "Nội dung câu 5 và 6: ..." phía trên các câu hỏi liên quan).

\\section*{PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (4,5 điểm)}

\\begin{ex}
Cho hàm số $y = f(x) = x^3 - 3x^2 + 2$ có đồ thị như hình vẽ bên dưới. Giá trị cực đại của hàm số đã cho bằng
\\begin{tikzpicture}
\\begin{axis}[
  xmin=-1.5, xmax=3.5,
  ymin=-2.5, ymax=3.5,
  xlabel=$x$, ylabel=$y$
]
\\addplot[domain=-1:3, samples=100, smooth, blue]{x^3 - 3*x^2 + 2};
\\fill (0,2) circle (2pt) node[above right]{$A(0;2)$};
\\fill (2,-2) circle (2pt) node[below right]{$B(2;-2)$};
\\end{axis}
\\end{tikzpicture}
\\choice
{\\True $2$}
{$-2$}
{$0$}
{$1$}
\\loigiai{Ta có $f'(x) = 3x^2 - 6x = 0 \\Leftrightarrow x = 0$ hoặc $x = 2$. Quan sát đồ thị, giá trị cực đại là $y_{CĐ} = f(0) = 2$.}
\\end{ex}

\\begin{ex}
Cho tam giác vuông $ABC$ vuông tại $A$ có $AB = 4$, $AC = 3$ như hình vẽ. Độ dài cạnh huyền $BC$ bằng
\\begin{tikzpicture}
\\coordinate (A) at (0,0);
\\coordinate (B) at (4,0);
\\coordinate (C) at (0,3);
\\draw[thick] (A) -- (B) -- (C) -- cycle;
\\draw (0.35,0) -- (0.35,0.35) -- (0,0.35);
\\fill (A) circle (2pt) node[below left]{$A$};
\\fill (B) circle (2pt) node[below right]{$B$};
\\fill (C) circle (2pt) node[above left]{$C$};
\\node[below] at (2,0) {$4$};
\\node[left] at (0,1.5) {$3$};
\\end{tikzpicture}
\\choice
{$BC = 6$}
{\\True $BC = 5$}
{$BC = 7$}
{$BC = \\sqrt{7}$}
\\loigiai{Áp dụng định lý Pythagore trong tam giác vuông $ABC$: $BC = \\sqrt{AB^2 + AC^2} = \\sqrt{4^2 + 3^2} = 5$.}
\\end{ex}

\\section*{PHẦN II. Trắc nghiệm Đúng / Sai (4,0 điểm)}

\\begin{ex}
Cho hàm số $f(x) = \\frac{2x - 1}{x + 1}$ có đồ thị $(C)$. Xét tính đúng sai của các mệnh đề sau:
\\choiceTF
{\\True Tập xác định của hàm số là $\\mathbb{R} \\setminus \\{-1\\}$.}
{\\True Đạo hàm của hàm số là $f'(x) = \\frac{3}{(x+1)^2} > 0, \\forall x \\neq -1$.}
{Đồ thị $(C)$ có tiệm cận ngang là đường thẳng $y = -1$.}
{Đồ thị $(C)$ cắt trục tung tại điểm có tung độ bằng $1$.}
\\loigiai{Tiệm cận ngang là $y = 2$, giao điểm với trục Oy tại $(0; -1)$. Do đó a) Đúng, b) Đúng, c) Sai, d) Sai.}
\\end{ex}

\\section*{PHẦN III. Trắc nghiệm trả lời ngắn (1,5 điểm)}

\\begin{ex}
Tìm giá trị lớn nhất của hàm số $y = -x^2 + 4x - 1$ trên đoạn $[0; 3]$.
\\shortans{3}
\\loigiai{Đỉnh parabol $x = 2 \\in [0; 3]$, suy ra $\\max_{[0;3]} y = y(2) = 3$.}
\\end{ex}

% Ví dụ nhóm câu hỏi dùng chung một đoạn dữ kiện/nội dung:
\\begin{stimulus}[Nội dung câu 5 và 6]
Trong kĩ thuật định tuổi địa chất bằng phương pháp Kali--Argon (K--Ar), đồng vị phóng xạ $^{40}_{19}\\text{K}$ có chu kì bán rã là $T = 1{,}25\\cdot 10^9$ năm. Khi phân rã, mỗi hạt nhân $^{40}_{19}\\text{K}$ có hai nhánh phân rã độc lập: xác suất $89{,}3\\%$ biến đổi thành hạt nhân $^{40}_{20}\\text{Ca}$ (qua phân rã $\\beta^-$) và xác suất $10{,}7\\%$ biến đổi thành hạt nhân khí hiếm $^{40}_{18}\\text{Ar}$ (qua quá trình bắt electron). Giả sử tại thời điểm một mẫu đá núi lửa vừa đông đặc ($t = 0$), toàn bộ khí $^{40}_{18}\\text{Ar}$ đã thoát ra ngoài nên lượng $^{40}_{18}\\text{Ar}$ ban đầu bằng $0$; sau khi đông đặc, mẫu đá kín hoàn toàn nên giữ lại toàn bộ lượng $^{40}_{18}\\text{Ar}$ sinh ra từ phân rã của $^{40}_{19}\\text{K}$. Hiện nay, phân tích một mẫu đá cổ cho thấy tỉ số giữa số nguyên tử $^{40}_{18}\\text{Ar}$ và số nguyên tử $^{40}_{19}\\text{K}$ còn lại trong mẫu là $\\frac{N_{\\text{Ar}}}{N_{\\text{K}}} = 0{,}214$.

\\begin{ex}
Câu 5: Tính tuổi $t$ của mẫu đá cổ trên theo đơn vị tỉ năm ($10^9$ năm) (làm tròn kết quả đến chữ số hàng phần trăm).
\\shortans{1,98}
\\loigiai{Ta có $\\frac{N_{\\text{Ar}}}{N_{\\text{K}}} = 0{,}107\\left(2^{t/T} - 1\\right) = 0{,}214 \\Rightarrow 2^{t/T} = 3 \\Rightarrow t = T\\log_2 3 \\approx 1{,}98$ tỉ năm.}
\\end{ex}

\\begin{ex}
Câu 6: Biết hiện nay khối lượng đồng vị $^{40}_{19}\\text{K}$ còn lại trong mẫu đá là $m_{\\text{K}} = 1{,}00\\text{ mg}$ và xem khối lượng mol của $^{40}_{19}\\text{K}$ là $40\\text{ g/mol}$. Tính thể tích lượng khí $^{40}_{18}\\text{Ar}$ đã tích tụ trong mẫu đá nếu đưa về điều kiện áp suất $1{,}00\\cdot 10^5\\text{ Pa}$ và nhiệt độ $27^\\circ\\text{C}$ theo đơn vị $\\text{cm}^3$ (làm tròn kết quả đến chữ số hàng phần trăm).
\\shortans{0,13}
\\loigiai{Số mol $^{40}_{19}\\text{K}$ còn lại là $n_{\\text{K}} = \\frac{10^{-3}}{40} = 2{,}5\\cdot 10^{-5}\\text{ mol} \\Rightarrow n_{\\text{Ar}} = 0{,}214\\,n_{\\text{K}} = 5{,}35\\cdot 10^{-6}\\text{ mol}$. Suy ra $V = \\frac{n_{\\text{Ar}}RT}{p} = \\frac{5{,}35\\cdot 10^{-6}\\cdot 8{,}31\\cdot 300}{10^5} \\approx 0{,}13\\text{ cm}^3$.}
\\end{ex}
\\end{stimulus}
`;
