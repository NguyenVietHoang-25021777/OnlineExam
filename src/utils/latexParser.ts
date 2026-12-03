import type {
  ExtractedQuestionDraft,
  QuestionDiagram,
  QuestionOption,
  StandardExamSectionId,
  TrueFalseStatementKey,
} from '../types/index.js';
import { TRUE_FALSE_STATEMENT_KEYS, validateShortAnswerInput } from './examStandard.js';
import { extractAndRenderLatexDiagrams, svgToDataUrl } from './tikzRenderer.js';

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
      const stem = working
        .slice(0, cmdStart)
        .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
        .trim();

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
      const stem = working
        .slice(0, cmdStart)
        .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
        .trim();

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

      if (!correctLabel && globalAnswerMap[index]) {
        const mapped = globalAnswerMap[index].toUpperCase();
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
      const stem = working
        .slice(0, cmdStart)
        .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
        .trim();

      const valRes = validateShortAnswerInput(rawAns, true);
      const snippetWarnings = validateLatexSnippet(stem);

      return attachDiagramsToDraft(
        {
          tempId: `latex_q_${Date.now()}_${index}`,
          number: index,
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
    const stem = working
      .slice(0, firstMatchIdx)
      .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
      .trim();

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
    const stem = working
      .slice(0, firstOptIdx)
      .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
      .trim();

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

    if (!correctLabel && extractedInlineAnswer && /^[A-D]$/i.test(extractedInlineAnswer)) {
      correctLabel = extractedInlineAnswer.toUpperCase();
      options.forEach((o) => {
        o.isCorrect = o.label === correctLabel;
      });
    } else if (!correctLabel && globalAnswerMap[index] && /^[A-D]$/i.test(globalAnswerMap[index])) {
      correctLabel = globalAnswerMap[index].toUpperCase();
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
  const cleanStem = working
    .replace(/^(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*/i, '')
    .trim();
  const resolvedShortAnswer = extractedInlineAnswer || globalAnswerMap[index] || '';
  const valRes = validateShortAnswerInput(resolvedShortAnswer, true);
  const snippetWarnings = validateLatexSnippet(cleanStem);

  return attachDiagramsToDraft(
    {
      tempId: `latex_q_${Date.now()}_${index}`,
      number: index,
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

/**
 * Deterministic LaTeX parser supporting:
 * - Vietnamese `ex_test` package (`\begin{ex}...\end{ex}`, `\choice`, `\choiceTF`, `\shortans`, `\loigiai`)
 * - Standard `\begin{question}...\end{question}` or `\item` blocks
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
  const detectedSections = new Set<StandardExamSectionId>();

  if (!latexSource || !latexSource.trim()) {
    return {
      questions: [],
      warnings: [{ message: 'Nội dung LaTeX trống.' }],
      detectedSections: [],
      needsAiFallback: false,
    };
  }

  const globalAnswerMap = parseGlobalAnswerTable(latexSource);

  // Strip global answer/solution table from the body so it isn't parsed as duplicate questions
  const globalAnsSectionMatch = matchGlobalAnswerSection(latexSource);
  const bodyWithoutAnswerTable =
    globalAnsSectionMatch && globalAnsSectionMatch.index !== undefined
      ? latexSource.slice(0, globalAnsSectionMatch.index)
      : latexSource;

  // Strategy A: Check for \begin{ex} ... \end{ex} or \begin{bt} ... \end{bt} or \begin{question} ... \end{question}
  const envRegex = /\\begin\{(ex|bt|question|problem)\}([\s\S]*?)\\end\{\1\}/gi;
  const envMatches = [...bodyWithoutAnswerTable.matchAll(envRegex)];

  if (envMatches.length > 0) {
    envMatches.forEach((m, idx) => {
      const draft = parseSingleQuestionBlock(
        m[2],
        idx + 1,
        undefined,
        globalAnswerMap,
        warnings,
        assetUrlMap
      );
      if (draft) {
        if (draft.sectionId) detectedSections.add(draft.sectionId);
        questions.push(draft);
      }
    });
  } else {
    // Strategy B: Split by Câu X / Question X / Bài X while tracking PHẦN I / II / III headers
    const lines = bodyWithoutAnswerTable.split(/\r?\n/);
    let currentSection: StandardExamSectionId | undefined = undefined;
    let currentBlockLines: string[] = [];
    let currentSectionForBlock: StandardExamSectionId | undefined = undefined;
    const rawBlocks: { text: string; section?: StandardExamSectionId }[] = [];

    const flushBlock = () => {
      const joined = currentBlockLines.join('\n').trim();
      if (joined) {
        rawBlocks.push({ text: joined, section: currentSectionForBlock });
      }
      currentBlockLines = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      // Detect section headers
      if (/(?:PHẦN|SECTION|PART)\s*(?:I|1)\b/i.test(trimmed) && !/(?:PHẦN|SECTION|PART)\s*(?:II|III|2|3)\b/i.test(trimmed)) {
        flushBlock();
        currentSection = 'part_1_mcq';
        continue;
      }
      if (/(?:PHẦN|SECTION|PART)\s*(?:II|2)\b/i.test(trimmed) && !/(?:PHẦN|SECTION|PART)\s*(?:III|3)\b/i.test(trimmed)) {
        flushBlock();
        currentSection = 'part_2_tf';
        continue;
      }
      if (/(?:PHẦN|SECTION|PART)\s*(?:III|3)\b/i.test(trimmed)) {
        flushBlock();
        currentSection = 'part_3_short';
        continue;
      }
      // Stop cleanly at \end{document} so it does not leak into the final question
      if (/^\\end\{document\}(?:\s|$)/i.test(trimmed)) {
        flushBlock();
        break;
      }
      // Skip preamble commands before the first question
      if (
        currentBlockLines.length === 0 &&
        (/^\\(?:documentclass|usepackage|geometry|title|author|date|begin\{document\}|maketitle)/i.test(trimmed))
      ) {
        continue;
      }

      if (
        /^(?:\\textbf\{\s*(?:Câu|Question|Bài)\s*\d+\s*[.:)]?\s*\}[.:)]?|(?:Câu|Question|Bài)\s*\d+\s*[.:)])/i.test(
          trimmed
        )
      ) {
        flushBlock();
        currentSectionForBlock = currentSection;
        currentBlockLines.push(
          line.replace(/^\s*\\textbf\{\s*((?:Câu|Question|Bài)\s*\d+[^}]*)\}/i, '$1')
        );
      } else if (currentBlockLines.length > 0) {
        currentBlockLines.push(line);
      }
    }
    flushBlock();

    rawBlocks.forEach((blk, idx) => {
      const draft = parseSingleQuestionBlock(
        blk.text,
        idx + 1,
        blk.section,
        globalAnswerMap,
        warnings,
        assetUrlMap
      );
      if (draft) {
        if (draft.sectionId) detectedSections.add(draft.sectionId);
        questions.push(draft);
      }
    });
  }

  const needsAiFallback = questions.length === 0;

  return {
    questions,
    warnings,
    detectedSections: Array.from(detectedSections),
    needsAiFallback,
  };
}

export const SAMPLE_STANDARD_LATEX_SOURCE = `% Mẫu đề thi LaTeX chuẩn 10 điểm (Hỗ trợ gói ex_test, TikZ & PGFPlots)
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
`;
