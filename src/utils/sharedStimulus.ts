/**
 * Shared Stimulus & Multi-Question Context Recognition, Multi-Page Continuity,
 * Group-Aware Shuffling, and Teacher Editing Utilities.
 *
 * Pure TypeScript module shared by both backend extraction routes (server.ts)
 * and frontend review / exam editor / student exam rendering components.
 */

import type {
  ExtractedQuestionDraft,
  Question,
  QuestionDiagram,
  SharedStimulusGroup,
  SharedStimulusTable,
} from '../types/index.js';

export interface DocumentPageSlice {
  pageNumber: number;
  text: string;
}

export interface ParsedDirectiveInfo {
  matched: boolean;
  directiveLine: string;
  inlineContent?: string;
  questionNumbers: number[];
  isAmbiguous: boolean;
  referencesFigureOrTable: boolean;
}

export interface DetectedStimulusBlock {
  tempGroupId: string;
  title: string;
  introDirective?: string;
  content: string;
  tables: SharedStimulusTable[];
  linkedQuestionNumbers: number[];
  sourcePages: number[];
  sourceExcerpt: string;
  confidenceScore: number;
  needsReview: boolean;
  reviewReason?: string;
  detectionSource: 'explicit_cue' | 'structural_context';
}

export interface DocumentStimulusAnalysisResult {
  cleanedText: string;
  pages: DocumentPageSlice[];
  stimulusBlocks: DetectedStimulusBlock[];
  questionPageMap: Record<number, number[]>;
  questionFigureRefs: Record<number, string>;
}

// ============================================================================
// 1. MULTI-PAGE CONTINUITY & HEADER / FOOTER NOISE FILTERING
// ============================================================================

const EXPLICIT_PAGE_BREAK_REGEX =
  /(?:\f|^[ \t]*(?:={3,}|-{3,})\s*(?:PAGE|TRANG)\s+(\d+)(?:\s*(?:\/|of)\s*\d+)?\s*(?:={3,}|-{3,})[ \t]*(?:\r?\n|$)|^[ \t]*\[(?:PAGE|TRANG)\s+(\d+)\][ \t]*(?:\r?\n|$))/gim;

const STANDALONE_PAGE_FOOTER_REGEX =
  /^\s*(?:[-–—_=*\s]*)(?:Trang|Page)\s+\d+(?:\s*(?:\/|of|trên)\s*\d+)?(?:\s*[-–—_=*]*)\s*$/i;

const DECORATIVE_SEPARATOR_REGEX = /^\s*[-=_*~•·—–]{4,}\s*$/;

const STANDALONE_EXAM_CODE_HEADER_REGEX =
  /^\s*(?:Mã\s*đề(?:\s*thi)?|Đề\s*số|SỞ\s+GIÁO\s+DỤC\s+VÀ\s+ĐÀO\s+TẠO|BỘ\s+GIÁO\s+DỤC\s+VÀ\s+ĐÀO\s+TẠO|KỲ\s+THI\s+TỐT\s+NGHIỆP|Họ,?\s*tên\s*thí\s*sinh|Số\s*báo\s*danh|---+\s*HẾT\s*---+)\b.*$/i;

/**
 * Splits raw extracted document text into page slices while preserving exact reading order.
 */
export function splitDocumentIntoPages(rawText: string): DocumentPageSlice[] {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) return [];

  // Check if explicit page markers or form-feed characters exist
  const hasExplicitBreaks =
    normalized.includes('\f') ||
    /(?:={3,}|-{3,})\s*(?:PAGE|TRANG)\s+\d+/i.test(normalized) ||
    /\[(?:PAGE|TRANG)\s+\d+\]/i.test(normalized);

  if (!hasExplicitBreaks) {
    // Also support inline standalone "Trang X / Y" footer lines as page boundaries
    const lines = normalized.split('\n');
    const pages: DocumentPageSlice[] = [];
    let currentLines: string[] = [];
    let currentPage = 1;

    for (const line of lines) {
      const footerMatch = line.match(/^\s*(?:[-–—*\s]*)(?:Trang|Page)\s+(\d+)(?:\s*(?:\/|of)\s*\d+)?(?:\s*[-–—*]*)\s*$/i);
      if (footerMatch) {
        const parsedPage = parseInt(footerMatch[1], 10);
        if (currentLines.some((l) => l.trim().length > 0)) {
          pages.push({
            pageNumber: Number.isFinite(parsedPage) ? parsedPage : currentPage,
            text: currentLines.join('\n').trim(),
          });
          currentLines = [];
          currentPage = (Number.isFinite(parsedPage) ? parsedPage : currentPage) + 1;
        }
        continue;
      }
      currentLines.push(line);
    }

    if (currentLines.some((l) => l.trim().length > 0)) {
      pages.push({ pageNumber: currentPage, text: currentLines.join('\n').trim() });
    }
    return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized.trim() }];
  }

  // Split by explicit markers / form feeds
  const pages: DocumentPageSlice[] = [];
  let lastIndex = 0;
  let currentPageNumber = 1;
  EXPLICIT_PAGE_BREAK_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = EXPLICIT_PAGE_BREAK_REGEX.exec(normalized)) !== null) {
    const slice = normalized.slice(lastIndex, match.index).trim();
    if (slice) {
      pages.push({ pageNumber: currentPageNumber, text: slice });
    }
    const explicitNum = match[1] || match[2];
    if (explicitNum) {
      currentPageNumber = parseInt(explicitNum, 10) || currentPageNumber + 1;
    } else {
      currentPageNumber += 1;
    }
    lastIndex = match.index + match[0].length;
  }

  const tail = normalized.slice(lastIndex).trim();
  if (tail) {
    pages.push({ pageNumber: currentPageNumber, text: tail });
  }

  return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized.trim() }];
}

/**
 * Removes repeated running headers, footers, page numbers, and decorative separators
 * across pages while keeping all genuine exam content and page numbers intact.
 */
export function cleanMultiPageNoise(pages: DocumentPageSlice[]): DocumentPageSlice[] {
  if (pages.length === 0) return [];

  // Identify lines that repeat identically as the first or last non-empty line across >= 2 pages
  const edgeLineCounts = new Map<string, number>();
  for (const page of pages) {
    const nonEmpty = page.text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (nonEmpty.length === 0) continue;
    const candidates = new Set<string>([
      nonEmpty[0],
      nonEmpty[nonEmpty.length - 1],
      ...(nonEmpty.length > 2 ? [nonEmpty[1], nonEmpty[nonEmpty.length - 2]] : []),
    ]);
    for (const c of candidates) {
      const key = c.toLowerCase().replace(/\d+/g, '#');
      edgeLineCounts.set(key, (edgeLineCounts.get(key) || 0) + 1);
    }
  }

  return pages.map((page) => {
    const rawLines = page.text.split('\n');
    const kept: string[] = [];

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        kept.push('');
        continue;
      }

      if (STANDALONE_PAGE_FOOTER_REGEX.test(trimmed)) continue;
      if (DECORATIVE_SEPARATOR_REGEX.test(trimmed)) continue;

      const isEdgeLine = i < 2 || i >= rawLines.length - 2;
      if (isEdgeLine && STANDALONE_EXAM_CODE_HEADER_REGEX.test(trimmed)) {
        continue;
      }

      if (isEdgeLine && pages.length >= 2) {
        const key = trimmed.toLowerCase().replace(/\d+/g, '#');
        const count = edgeLineCounts.get(key) || 0;
        // Strip repeated short running headers/footers, never real questions or directives
        if (
          count >= 2 &&
          trimmed.length < 110 &&
          !/^(?:Câu|Question|Bài|PHẦN)\s+\d+/i.test(trimmed) &&
          !parseSharedStimulusDirective(trimmed).matched
        ) {
          continue;
        }
      }

      kept.push(line);
    }

    return {
      pageNumber: page.pageNumber,
      text: kept.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    };
  });
}

// ============================================================================
// 2. VIETNAMESE & ENGLISH SHARED-STIMULUS DIRECTIVE PATTERNS
// ============================================================================

const EXPLICIT_DIRECTIVE_PATTERNS: RegExp[] = [
  // "Nội dung câu 5 và 6: ..." / "Nội dung dùng chung cho câu 5 và câu 6:" / "Dữ kiện câu 5, 6:"
  /^(?:Nội\s+dung|Dữ\s+kiện|Thông\s+tin|Giả\s+thiết|Đoạn\s+thông\s+tin|Đoạn\s+văn|Bài\s+đọc)\s+(?:(?:dùng\s+chung\s+|chung\s+)?(?:cho\s+|của\s+|về\s+)?)?(?:(?:các\s+|từ\s+)?câu(?:\s+hỏi)?\s+\d+\s*(?:đến|tới|-|–|—|,|;|và|&)\s*(?:câu(?:\s+hỏi)?\s+)?\d+|(?:dùng\s+chung|sau|dưới\s+đây)\b)/i,
  // "Dùng thông tin sau cho câu 1 và câu 2." / "Dùng dữ kiện sau để trả lời câu 1, 2"
  /^(?:Sử\s+dụng|Dùng)\s+(?:các\s+)?(?:thông\s+tin|dữ\s+kiện|đoạn\s+thông\s+tin|đoạn\s+văn|bảng\s+số\s+liệu|bảng|đồ\s+thị|hình\s+vẽ|hình|thí\s+nghiệm|giả\s+thiết|nội\s+dung)\s+(?:sau|dưới\s+đây|trên|bên\s+dưới|sau\s+đây)\b/i,
  // "Dựa vào hình vẽ dưới đây, trả lời câu 4 và câu 5." / "Dựa vào thông tin sau."
  /^Dựa\s+(?:vào|trên)\s+(?:các\s+)?(?:thông\s+tin|dữ\s+kiện|hình\s+vẽ|hình|đồ\s+thị|sơ\s+đồ|bảng\s+số\s+liệu|bảng|đoạn\s+thông\s+tin|đoạn\s+văn|thí\s+nghiệm|nội\s+dung)\s*(?:sau|dưới\s+đây|bên\s+dưới|sau\s+đây|trên)?\b/i,
  // "Cho thí nghiệm sau." / "Cho đoạn thông tin sau." / "Cho bảng số liệu sau."
  /^(?:Cho|Đọc|Quan\s+sát|Xét)\s+(?:đoạn\s+)?(?:thí\s+nghiệm|bảng\s+số\s+liệu|bảng|thông\s+tin|dữ\s+kiện|đoạn\s+văn|đồ\s+thị|hình\s+vẽ|sơ\s+đồ|nội\s+dung)\s+(?:sau|dưới\s+đây|sau\s+đây|bên\s+dưới)\b/i,
  // "Các câu 6 đến 8 sử dụng dữ kiện sau." / "Từ câu 6 đến câu 8 dùng thông tin sau."
  /^(?:Các\s+câu|Từ\s+câu|Câu)\s+\d+\s*(?:đến|tới|-|–|—|,|và|&)\s*(?:câu\s+)?\d+.*(?:sử\s+dụng|dùng|dựa\s+vào|trả\s+lời|thông\s+tin|dữ\s+kiện|đoạn|hình|bảng|nội\s+dung)/i,
  // "Đọc kỹ đoạn văn/thông tin sau và trả lời các câu hỏi..."
  /^Đọc\s+(?:kỹ\s+)?(?:đoạn\s+văn|đoạn\s+thông\s+tin|bài\s+đọc|bảng\s+số\s+liệu|thông\s+tin|dữ\s+kiện|nội\s+dung)\s+(?:sau|dưới\s+đây)\b/i,
  // English patterns
  /^(?:Use|Read|Refer\s+to|Based\s+on)\s+the\s+following\s+(?:information|passage|data|experiment|table|diagram|graph|figure)\b/i,
  /^(?:Context|Passage|Information)\s+for\s+Questions?\s+\d+\s*(?:to|-|–|and|,)\s*\d+/i,
  /^Questions?\s+\d+\s*(?:to|-|–|and|,)\s*\d+\s+(?:refer\s+to|use|are\s+based\s+on)\b/i,
];

const CONTINUATION_ANAPHORA_REGEX =
  /(?:ngay\s+sau\s+khi|tiếp\s+tục\b|trong\s+(?:thí\s+nghiệm|quá\s+trình|mạch\s+điện|hệ|bài\s+toán|bảng)\s+(?:trên|này)|(?:nguồn\s+điện|vật|hệ\s+vật|khối\s+khí|chất\s+điểm|con\s+lắc|mạch\s+điện|dây\s+dẫn|nhiệt\s+lượng\s+kế)\s+trên\b|từ\s+(?:bảng\s+số\s+liệu|bảng|đồ\s+thị|hình\s+vẽ|hình|thí\s+nghiệm|thông\s+tin|dữ\s+kiện)\s+(?:trên|ở\s+trang\s+trước|đã\s+cho)|dựa\s+vào\s+(?:hình\s+vẽ|hình|đồ\s+thị|bảng|sơ\s+đồ|thông\s+tin|dữ\s+kiện)\s+(?:trên|ở\s+trang\s+trước)|với\s+(?:dữ\s+kiện|thông\s+tin|kết\s+quả)\s+(?:trên|ở\s+câu\s+\d+)|ở\s+câu\s+(?:trên|\d+)|như\s+(?:hình|đồ\s+thị|bảng|sơ\s+đồ)\s+(?:trên|vẽ\s+trên|ở\s+trang\s+trước)|immediately\s+after|continue\s+supplying|continuing\s+from|from\s+the\s+(?:diagram|figure|table|graph|experiment)\s+(?:above|on\s+(?:the\s+)?previous\s+page|on\s+page\s+\d+)|in\s+the\s+experiment\s+above)/i;

const FIGURE_OR_TABLE_LABEL_REGEX =
  /\b((?:Hình|Hinh|Figure|Fig\.?|Bảng|Bang|Table|Đồ\s+thị|Sơ\s+đồ)\s*(?:vẽ\s*)?(?:số\s*)?\d+(?:\.\d+)?)\b/i;

const QUESTION_HEADER_REGEX = /^\s*(?:Câu|Question|Bài)\s+(\d+)\s*[:.)\-–]?\s*(.*)$/i;

const SECTION_HEADER_REGEX =
  /^\s*(?:PHẦN\s+[IVX\d]+|PART\s+[IVX\d]+|I+\.\s*TRẮC\s+NGHIỆM|II+\.\s*ĐÚNG|III+\.\s*TRẢ\s+LỜI|TỰ\s+LUẬN)\b/i;

/**
 * Extracts explicit question numbers referenced in a stimulus directive line.
 * Handles ranges ("1 đến 3", "6-8", "từ câu 4 đến câu 6") and lists ("1 và 2", "1, 2, 3", "4, 5 và 6").
 */
export function parseQuestionNumbersFromDirective(directiveLine: string): number[] {
  const line = String(directiveLine || '').trim();
  if (!line) return [];

  const nums = new Set<number>();

  // 1. Ranges attached to question cues: "từ câu 6 đến câu 8", "các câu từ 5 đến 8", "câu 1-3", "questions 4 to 6"
  const rangeRegex =
    /(?:(?:từ\s+)?(?:các\s+)?(?:câu(?:\s+hỏi)?|questions?)\s+(?:từ\s+)?)(\d{1,3})\s*(?:đến|tới|to|-|–|—)\s*(?:câu(?:\s+hỏi)?\s+)?(\d{1,3})\b/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rangeRegex.exec(line)) !== null) {
    const start = parseInt(rm[1], 10);
    const end = parseInt(rm[2], 10);
    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      start > 0 &&
      end >= start &&
      end - start <= 25
    ) {
      for (let n = start; n <= end; n++) {
        nums.add(n);
      }
    }
  }

  // 2. Lists attached to "câu" / "question": "câu 1 và câu 2", "các câu hỏi 1, 2, 3", "câu 4, 5 và 6"
  const listContextRegex =
    /(?:các\s+)?(?:câu(?:\s+hỏi)?|questions?)\s+((?:\d{1,3})(?:\s*(?:,|;|và|&|and)\s*(?:câu(?:\s+hỏi)?\s+)?\d{1,3})*)/gi;
  let lm: RegExpExecArray | null;
  while ((lm = listContextRegex.exec(line)) !== null) {
    const segment = lm[1];
    const individual = segment.match(/\d{1,3}/g) || [];
    for (const tok of individual) {
      const n = parseInt(tok, 10);
      if (Number.isFinite(n) && n > 0 && n <= 300) {
        nums.add(n);
      }
    }
  }

  return Array.from(nums).sort((a, b) => a - b);
}

/**
 * Strips leading LaTeX inline emphasis commands like \textbf{...}, \textit{...}, \emph{...}
 * around a directive prefix (e.g. "\textbf{Nội dung câu 5 và 6:} Trong kĩ thuật...")
 * so directive matching works cleanly on both plain text and LaTeX source.
 */
function unwrapLeadingLatexFormatting(line: string): string {
  let out = line.trim();
  // Unwrap leading \textbf{prefix} or \textit{prefix} at the start of a line
  let prev = '';
  while (out !== prev) {
    prev = out;
    out = out.replace(/^\\(?:textbf|textit|emph|underline|bfseries)\s*\{([^{}]+)\}/i, '$1').trim();
  }
  return out;
}

/**
 * Detects whether a line is an explicit shared-stimulus directive and parses its target range.
 * Also supports single-paragraph directives where the passage starts on the same line after `:`
 * (e.g. "Nội dung câu 5 và 6: Trong kĩ thuật định tuổi địa chất...").
 */
export function parseSharedStimulusDirective(line: string): ParsedDirectiveInfo {
  const rawTrimmed = String(line || '').trim();
  if (!rawTrimmed) {
    return {
      matched: false,
      directiveLine: '',
      questionNumbers: [],
      isAmbiguous: false,
      referencesFigureOrTable: false,
    };
  }

  const trimmed = unwrapLeadingLatexFormatting(rawTrimmed);

  // Split leading directive prefix before ":" if the line is long or carries inline passage text
  let candidateHead = trimmed;
  let inlineContent: string | undefined;
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 180) {
    const beforeColon = trimmed.slice(0, colonIdx + 1).trim();
    const afterColon = trimmed.slice(colonIdx + 1).trim();
    if (afterColon.length > 0 && EXPLICIT_DIRECTIVE_PATTERNS.some((rx) => rx.test(beforeColon))) {
      candidateHead = beforeColon;
      inlineContent = afterColon;
    }
  }

  if (!inlineContent && trimmed.length > 260) {
    return {
      matched: false,
      directiveLine: '',
      questionNumbers: [],
      isAmbiguous: false,
      referencesFigureOrTable: false,
    };
  }

  // Avoid mistaking a regular "Câu 1. ..." stem for a directive unless it explicitly references multiple questions
  if (/^(?:Câu|Question)\s+\d+\s*[:.)]/i.test(candidateHead)) {
    const multiCue = /^(?:Câu|Question)\s+\d+\s*(?:đến|tới|-|–|,|và|&)\s*(?:câu\s+)?\d+/i.test(candidateHead);
    if (!multiCue) {
      return {
        matched: false,
        directiveLine: '',
        questionNumbers: [],
        isAmbiguous: false,
        referencesFigureOrTable: false,
      };
    }
  }

  const matched = EXPLICIT_DIRECTIVE_PATTERNS.some((rx) => rx.test(candidateHead));
  if (!matched) {
    return {
      matched: false,
      directiveLine: '',
      questionNumbers: [],
      isAmbiguous: false,
      referencesFigureOrTable: false,
    };
  }

  const questionNumbers = parseQuestionNumbersFromDirective(candidateHead);
  const referencesFigureOrTable = /(?:hình\s+vẽ|hình|đồ\s+thị|sơ\s+đồ|bảng\s+số\s+liệu|bảng|diagram|figure|graph|table)/i.test(
    candidateHead
  );

  return {
    matched: true,
    directiveLine: candidateHead,
    ...(inlineContent ? { inlineContent } : {}),
    questionNumbers,
    isAmbiguous: questionNumbers.length === 0,
    referencesFigureOrTable,
  };
}

// ============================================================================
// 3. STRUCTURED TABLE EXTRACTION FROM SHARED STIMULUS TEXT
// ============================================================================

function splitPipeOutsideMath(row: string): string[] {
  const cells: string[] = [];
  let inMath = false;
  let start = 0;

  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '$') {
      inMath = !inMath;
      continue;
    }
    if (ch === '|' && !inMath) {
      cells.push(row.slice(start, i));
      start = i + 1;
    }
  }
  cells.push(row.slice(start));
  return cells;
}

function countPipesOutsideMath(row: string): number {
  return splitPipeOutsideMath(row).length - 1;
}

/**
 * Extracts Markdown pipe tables or tab-separated tables from a shared passage
 * without altering numbers, signs, decimals, or units.
 */
export function extractTablesFromText(
  text: string,
  idPrefix: string = 'tbl'
): { tables: SharedStimulusTable[]; textWithoutTables: string } {
  const lines = String(text || '').split('\n');
  const tables: SharedStimulusTable[] = [];
  const keptLines: string[] = [];

  let i = 0;
  let tableIdx = 1;

  const isPipeDivider = (row: string) =>
    /^\|?[\s:\-–—|]+\|?$/.test(row) && row.includes('-');

  const parsePipeRow = (row: string): string[] => {
    let s = row.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return splitPipeOutsideMath(s).map((cell) => cell.trim());
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const nextTrimmed = i + 1 < lines.length ? lines[i + 1].trim() : '';

    // Case 1: Markdown pipe table (ignoring | inside $...$ math like $|q_1|$)
    const pipesOnLine = countPipesOutsideMath(trimmed);
    const pipesOnNext = countPipesOutsideMath(nextTrimmed);
    const hasValidPipeTableStart =
      pipesOnLine >= 1 &&
      pipesOnNext >= 1 &&
      parsePipeRow(trimmed).filter((c) => c.length > 0).length >= 2 &&
      (isPipeDivider(nextTrimmed) ||
        (trimmed.startsWith('|') &&
          trimmed.endsWith('|') &&
          nextTrimmed.startsWith('|') &&
          nextTrimmed.endsWith('|')));

    if (hasValidPipeTableStart) {
      const tableLines: string[] = [];
      let caption: string | undefined;
      if (
        keptLines.length > 0 &&
        /^(?:Bảng|Table)\s*\d*[:.\-\s]/i.test(keptLines[keptLines.length - 1].trim())
      ) {
        caption = keptLines.pop()?.trim();
      }

      while (i < lines.length && countPipesOutsideMath(lines[i].trim()) >= 1) {
        tableLines.push(lines[i].trim());
        i++;
      }

      const nonDividerRows = tableLines.filter((r) => !isPipeDivider(r)).map(parsePipeRow);
      if (nonDividerRows.length >= 2) {
        const headers = nonDividerRows[0];
        const rows = nonDividerRows.slice(1).map((r) => {
          const padded = [...r];
          while (padded.length < headers.length) padded.push('');
          return padded.slice(0, headers.length);
        });
        tables.push({
          id: `${idPrefix}_${tableIdx++}`,
          ...(caption ? { caption } : {}),
          headers,
          rows,
        });
        continue;
      } else {
        if (caption) keptLines.push(caption);
        keptLines.push(...tableLines);
        continue;
      }
    }

    // Case 2: Tab-separated table (at least 2 consecutive lines with >= 2 tabs)
    if (
      trimmed.includes('\t') &&
      trimmed.split('\t').filter((c) => c.trim().length > 0).length >= 2 &&
      i + 1 < lines.length &&
      lines[i + 1].includes('\t')
    ) {
      const tsvLines: string[] = [];
      let caption: string | undefined;
      if (
        keptLines.length > 0 &&
        /^(?:Bảng|Table)\s*\d*[:.\-\s]/i.test(keptLines[keptLines.length - 1].trim())
      ) {
        caption = keptLines.pop()?.trim();
      }

      while (i < lines.length && lines[i].includes('\t')) {
        tsvLines.push(lines[i]);
        i++;
      }

      if (tsvLines.length >= 2) {
        const parsed = tsvLines.map((r) => r.split('\t').map((c) => c.trim()));
        const headers = parsed[0];
        const rows = parsed.slice(1).map((r) => {
          const padded = [...r];
          while (padded.length < headers.length) padded.push('');
          return padded.slice(0, headers.length);
        });
        tables.push({
          id: `${idPrefix}_${tableIdx++}`,
          ...(caption ? { caption } : {}),
          headers,
          rows,
        });
        continue;
      } else {
        if (caption) keptLines.push(caption);
        keptLines.push(...tsvLines);
        continue;
      }
    }

    keptLines.push(line);
    i++;
  }

  return {
    tables,
    textWithoutTables: keptLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  };
}

// ============================================================================
// 4. AUTOMATIC SHARED-STIMULUS & CROSS-PAGE DOCUMENT ANALYSIS
// ============================================================================

interface RawIndexedLine {
  pageNumber: number;
  text: string;
}

interface ParsedQuestionSpan {
  questionNumber: number;
  text: string;
  pages: number[];
  figureRef?: string;
}

interface CandidateStimulusSpan {
  directiveInfo: ParsedDirectiveInfo;
  lines: RawIndexedLine[];
  precedingQuestionIndex: number; // index in questions array immediately following this span
}

function buildGroupTitle(
  linkedQuestionNumbers: number[],
  index: number,
  introDirective?: string
): string {
  if (linkedQuestionNumbers.length >= 2) {
    const sorted = [...linkedQuestionNumbers].sort((a, b) => a - b);
    const isContiguous = sorted.every((n, idx) => idx === 0 || n === sorted[idx - 1] + 1);
    if (isContiguous && sorted.length >= 3) {
      return `Nhóm dữ kiện ${String(index + 1).padStart(2, '0')} — Câu ${sorted[0]} đến Câu ${sorted[sorted.length - 1]}`;
    }
    return `Nhóm dữ kiện ${String(index + 1).padStart(2, '0')} — Câu ${sorted.join(', ')}`;
  }
  if (linkedQuestionNumbers.length === 1) {
    return `Nhóm dữ kiện ${String(index + 1).padStart(2, '0')} — Câu ${linkedQuestionNumbers[0]}`;
  }
  if (introDirective && introDirective.length <= 72) {
    return introDirective.replace(/[.:\s]+$/, '');
  }
  return `Nhóm dữ kiện chung ${String(index + 1).padStart(2, '0')}`;
}

/**
 * Analyzes multi-page Vietnamese/English exam text to detect shared stimulus blocks,
 * preserve cross-page continuity, strip running headers/footers, extract tables,
 * and resolve linked question numbers without attaching unrelated questions.
 */
export function analyzeDocumentForSharedStimuli(rawText: string): DocumentStimulusAnalysisResult {
  const rawPages = splitDocumentIntoPages(rawText);
  const cleanedPages = cleanMultiPageNoise(rawPages);

  // Build unified stream of indexed lines across all pages (preserving page numbers across page breaks)
  const indexedLines: RawIndexedLine[] = [];
  for (const page of cleanedPages) {
    const lines = page.text.split('\n');
    for (const line of lines) {
      indexedLines.push({ pageNumber: page.pageNumber, text: line });
    }
  }

  const cleanedText = cleanedPages
    .map((p) => (cleanedPages.length > 1 ? `--- PAGE ${p.pageNumber} ---\n${p.text}` : p.text))
    .join('\n\n')
    .trim();

  // Pass 1: Segment stream into Candidate Stimulus Spans and Question Spans
  const questions: ParsedQuestionSpan[] = [];
  const candidateSpans: CandidateStimulusSpan[] = [];

  let currentQuestion: {
    questionNumber: number;
    lines: RawIndexedLine[];
  } | null = null;
  let pendingStimulus: {
    directiveInfo: ParsedDirectiveInfo;
    lines: RawIndexedLine[];
  } | null = null;
  let preambleBuffer: RawIndexedLine[] = [];

  const flushQuestion = () => {
    if (!currentQuestion) return;
    const text = currentQuestion.lines.map((l) => l.text).join('\n').trim();
    const pages = Array.from(new Set(currentQuestion.lines.map((l) => l.pageNumber))).sort(
      (a, b) => a - b
    );
    const figMatch = text.match(FIGURE_OR_TABLE_LABEL_REGEX);
    questions.push({
      questionNumber: currentQuestion.questionNumber,
      text,
      pages,
      figureRef: figMatch ? figMatch[1] : undefined,
    });
    currentQuestion = null;
  };

  for (let i = 0; i < indexedLines.length; i++) {
    const item = indexedLines[i];
    const trimmed = item.text.trim();

    if (!trimmed) {
      if (pendingStimulus) pendingStimulus.lines.push(item);
      else if (currentQuestion) currentQuestion.lines.push(item);
      else preambleBuffer.push(item);
      continue;
    }

    // Stop capturing inside a question if a new Section header appears
    if (SECTION_HEADER_REGEX.test(trimmed)) {
      flushQuestion();
      if (pendingStimulus) {
        // An unlinked stimulus before a section break shouldn't leak across sections
        pendingStimulus = null;
      }
      preambleBuffer = [];
      continue;
    }

    // Check explicit shared-stimulus directive
    const dirInfo = parseSharedStimulusDirective(trimmed);
    if (dirInfo.matched) {
      flushQuestion();
      preambleBuffer = [];
      pendingStimulus = {
        directiveInfo: dirInfo,
        lines: [item],
      };
      continue;
    }

    // Check numbered question header ("Câu 1.", "Question 2:")
    const qMatch = trimmed.match(QUESTION_HEADER_REGEX);
    if (qMatch) {
      const qNum = parseInt(qMatch[1], 10);
      if (Number.isFinite(qNum) && qNum > 0 && qNum <= 300) {
        flushQuestion();

        // If we had an explicit pending stimulus, finalize it right before this question
        if (pendingStimulus) {
          candidateSpans.push({
            directiveInfo: pendingStimulus.directiveInfo,
            lines: pendingStimulus.lines,
            precedingQuestionIndex: questions.length,
          });
          pendingStimulus = null;
        } else if (preambleBuffer.length > 0) {
          // Check if preambleBuffer contains a meaningful structural context block
          // (substantial passage, table, physics setup, or figure caption)
          const nonEmptyPreamble = preambleBuffer.filter((l) => l.text.trim().length > 0);
          const preambleText = nonEmptyPreamble.map((l) => l.text).join('\n').trim();
          const hasTable = preambleText.includes('|') || preambleText.includes('\t');
          const hasFigure = FIGURE_OR_TABLE_LABEL_REGEX.test(preambleText) || /\[(?:Hình|Ảnh|Image|Figure)/i.test(preambleText);
          const looksLikeExamMetadataOnly =
            preambleText.length < 70 &&
            !hasTable &&
            !hasFigure &&
            /(?:ĐỀ\s+KIỂM\s+TRA|ĐỀ\s+THI|MÔN|THỜI\s+GIAN|NĂM\s+HỌC)/i.test(preambleText);

          if (
            !looksLikeExamMetadataOnly &&
            (preambleText.length >= 90 || hasTable || hasFigure)
          ) {
            candidateSpans.push({
              directiveInfo: {
                matched: false,
                directiveLine: '',
                questionNumbers: [],
                isAmbiguous: true,
                referencesFigureOrTable: hasFigure || hasTable,
              },
              lines: nonEmptyPreamble,
              precedingQuestionIndex: questions.length,
            });
          }
          preambleBuffer = [];
        }

        currentQuestion = {
          questionNumber: qNum,
          lines: [item],
        };
        continue;
      }
    }

    // Check if an unprefixed figure/table caption or substantial passage appears AFTER a completed
    // question's options (e.g., after D. ...) — indicates a new structural shared context block!
    if (currentQuestion) {
      const curTextSoFar = currentQuestion.lines.map((l) => l.text).join('\n');
      const hasOptionD = /(?:^|\n)\s*D[.)]\s+/m.test(curTextSoFar);
      const isNewContextStart =
        hasOptionD &&
        (FIGURE_OR_TABLE_LABEL_REGEX.test(trimmed) ||
          /^\|.*\|$/.test(trimmed) ||
          trimmed.startsWith('[Hình') ||
          trimmed.startsWith('[Ảnh'));

      if (isNewContextStart) {
        flushQuestion();
        preambleBuffer = [item];
        continue;
      }

      currentQuestion.lines.push(item);
    } else if (pendingStimulus) {
      pendingStimulus.lines.push(item);
    } else {
      preambleBuffer.push(item);
    }
  }

  flushQuestion();

  const questionPageMap: Record<number, number[]> = {};
  const questionFigureRefs: Record<number, string> = {};
  for (const q of questions) {
    questionPageMap[q.questionNumber] = q.pages;
    if (q.figureRef) {
      questionFigureRefs[q.questionNumber] = q.figureRef;
    }
  }

  // Pass 2: Convert Candidate Stimulus Spans into validated DetectedStimulusBlock[]
  const stimulusBlocks: DetectedStimulusBlock[] = [];
  const claimedQuestionNumbers = new Set<number>();

  for (let cIdx = 0; cIdx < candidateSpans.length; cIdx++) {
    const span = candidateSpans[cIdx];
    const nextSpanQuestionIdx =
      cIdx + 1 < candidateSpans.length ? candidateSpans[cIdx + 1].precedingQuestionIndex : questions.length;

    const nonEmptyLines = span.lines.filter((l) => l.text.trim().length > 0);
    if (nonEmptyLines.length === 0) continue;

    const sourcePages = Array.from(new Set(nonEmptyLines.map((l) => l.pageNumber))).sort(
      (a, b) => a - b
    );

    // Separate intro directive line (if explicit) from body text, preserving inline passage text after ":"
    const introDirective = span.directiveInfo.matched ? span.directiveInfo.directiveLine : undefined;
    const trailingLines = span.directiveInfo.matched ? nonEmptyLines.slice(1) : nonEmptyLines;
    const bodyTextParts: string[] = [];
    if (span.directiveInfo.matched && span.directiveInfo.inlineContent) {
      bodyTextParts.push(span.directiveInfo.inlineContent);
    }
    if (trailingLines.length > 0) {
      bodyTextParts.push(trailingLines.map((l) => l.text).join('\n').trim());
    }
    const fullBodyRaw = (
      bodyTextParts.length > 0
        ? bodyTextParts.join('\n')
        : nonEmptyLines.map((l) => l.text).join('\n')
    ).trim();

    const { tables, textWithoutTables } = extractTablesFromText(
      fullBodyRaw,
      `stim_tbl_${cIdx + 1}`
    );
    const stimulusContent = textWithoutTables || fullBodyRaw;
    const fullExcerpt = nonEmptyLines.map((l) => l.text).join('\n').trim().slice(0, 600);

    // Determine linked question numbers carefully (NEVER blindly attach unrelated questions!)
    let linkedNumbers: number[] = [];
    let needsReview = false;
    let reviewReason: string | undefined;
    let confidenceScore = 0.94;
    const detectionSource: 'explicit_cue' | 'structural_context' = span.directiveInfo.matched
      ? 'explicit_cue'
      : 'structural_context';

    if (span.directiveInfo.matched && span.directiveInfo.questionNumbers.length > 0) {
      // Explicit range/list (e.g., "Dùng thông tin sau cho câu 1 và câu 2")
      const existingNums = new Set(questions.map((q) => q.questionNumber));
      linkedNumbers = span.directiveInfo.questionNumbers.filter(
        (n) => existingNums.has(n) && !claimedQuestionNumbers.has(n)
      );
      if (linkedNumbers.length === 0 && span.directiveInfo.questionNumbers.length > 0) {
        // Keep declared numbers even if questions appear in another chunk
        linkedNumbers = span.directiveInfo.questionNumbers.filter((n) => !claimedQuestionNumbers.has(n));
        needsReview = true;
        reviewReason =
          'Đoạn dẫn ghi rõ số câu tham chiếu nhưng chưa khớp đủ câu hỏi trong phần văn bản hiện tại. Vui lòng kiểm tra lại liên kết câu hỏi.';
        confidenceScore = 0.72;
      } else if (linkedNumbers.length < span.directiveInfo.questionNumbers.length) {
        needsReview = true;
        reviewReason = `Đoạn dẫn tham chiếu các câu ${span.directiveInfo.questionNumbers.join(', ')}, hệ thống tìm thấy câu ${linkedNumbers.join(', ')}.`;
        confidenceScore = 0.78;
      }
    } else {
      // Missing/ambiguous explicit range OR structural/implicit context block
      const figLabelMatch = fullBodyRaw.match(FIGURE_OR_TABLE_LABEL_REGEX);
      const figLabelNorm = figLabelMatch ? figLabelMatch[1].toLowerCase().replace(/\s+/g, ' ') : '';

      const windowQuestions = questions.slice(span.precedingQuestionIndex, nextSpanQuestionIdx);
      const candidateLinked: number[] = [];

      for (let wIdx = 0; wIdx < windowQuestions.length; wIdx++) {
        const q = windowQuestions[wIdx];
        if (claimedQuestionNumbers.has(q.questionNumber)) break;

        const qReferencesThisFigure =
          Boolean(figLabelNorm) &&
          q.text.toLowerCase().replace(/\s+/g, ' ').includes(figLabelNorm);
        const qHasContinuationCue = CONTINUATION_ANAPHORA_REGEX.test(q.text);

        if (wIdx === 0) {
          // First question immediately after the block
          if (span.directiveInfo.matched || qReferencesThisFigure || qHasContinuationCue) {
            candidateLinked.push(q.questionNumber);
          } else {
            // Check if the SECOND question has a strong continuation cue (meaning Q1 + Q2 share this preamble!)
            const nextQ = windowQuestions[1];
            const nextHasContinuation =
              nextQ &&
              (CONTINUATION_ANAPHORA_REGEX.test(nextQ.text) ||
                (Boolean(figLabelNorm) &&
                  nextQ.text.toLowerCase().replace(/\s+/g, ' ').includes(figLabelNorm)));
            if (nextHasContinuation) {
              candidateLinked.push(q.questionNumber);
            } else {
              break;
            }
          }
        } else {
          // Subsequent questions: ONLY attach if explicit semantic continuation or matching figure/table reference exists!
          if (qReferencesThisFigure || qHasContinuationCue) {
            candidateLinked.push(q.questionNumber);
          } else {
            break;
          }
        }
      }

      // Also check any later questions in the document that explicitly reference this block's figure label
      if (figLabelNorm) {
        for (const q of questions) {
          if (
            !claimedQuestionNumbers.has(q.questionNumber) &&
            !candidateLinked.includes(q.questionNumber) &&
            q.text.toLowerCase().replace(/\s+/g, ' ').includes(figLabelNorm)
          ) {
            candidateLinked.push(q.questionNumber);
          }
        }
      }

      linkedNumbers = candidateLinked.sort((a, b) => a - b);

      // Only promote an implicit/structural block into a shared stimulus group if:
      // - it had an explicit directive (even if ambiguous / missing question numbers), OR
      // - it is linked to >= 2 questions, OR
      // - it is a cross-page figure/table referenced by a question on a later page
      const isCrossPageRef =
        linkedNumbers.length >= 1 &&
        sourcePages.length > 0 &&
        linkedNumbers.some((qn) => {
          const qPages = questionPageMap[qn] || [];
          return qPages.some((p) => p > sourcePages[sourcePages.length - 1]);
        });

      if (!span.directiveInfo.matched && linkedNumbers.length < 2 && !isCrossPageRef) {
        continue;
      }

      if (span.directiveInfo.isAmbiguous) {
        needsReview = true;
        confidenceScore = linkedNumbers.length >= 2 ? 0.74 : 0.62;
        reviewReason = span.directiveInfo.matched
          ? 'Đoạn dẫn không ghi rõ số thứ tự các câu hỏi áp dụng. Vui lòng kiểm tra và xác nhận danh sách câu hỏi liên kết.'
          : 'Phát hiện đoạn dữ kiện/hình vẽ dùng chung theo ngữ cảnh (không có câu dẫn tường minh). Vui lòng xác nhận các câu hỏi liên kết.';
      }
    }

    if (linkedNumbers.length === 0 && !span.directiveInfo.matched) {
      continue;
    }

    for (const n of linkedNumbers) {
      claimedQuestionNumbers.add(n);
    }

    const idx = stimulusBlocks.length;
    stimulusBlocks.push({
      tempGroupId: `stim_det_${idx + 1}`,
      title: buildGroupTitle(linkedNumbers, idx, introDirective),
      ...(introDirective ? { introDirective } : {}),
      content: stimulusContent,
      tables,
      linkedQuestionNumbers: linkedNumbers,
      sourcePages,
      sourceExcerpt: fullExcerpt,
      confidenceScore,
      needsReview,
      ...(reviewReason ? { reviewReason } : {}),
      detectionSource,
    });
  }

  return {
    cleanedText,
    pages: cleanedPages,
    stimulusBlocks,
    questionPageMap,
    questionFigureRefs,
  };
}

// ============================================================================
// 5. RECONCILIATION BETWEEN AI EXTRACTION & STRUCTURAL DETECTION (CROSS-CHUNK)
// ============================================================================

export function extractQuestionNumberFromText(text?: string): number | undefined {
  if (!text) return undefined;
  const m = String(text).trim().match(/^(?:Câu|Question|Bài)\s+(\d{1,3})\b/i);
  if (!m) return undefined;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/**
 * Normalizes and reconciles AI-extracted stimulus groups with deterministic document analysis
 * across chunks and pages, producing stable SharedStimulusGroup[] and linked questions.
 */
export interface StimulusLinkableQuestion {
  id?: string;
  tempId?: string;
  stimulusGroupId?: string;
  hasSharedStimulus?: boolean;
  stimulusQuestionIndex?: number;
  hasIndividualMedia?: boolean;
  referencedFigureLabel?: string;
  sourcePage?: number;
  sourcePages?: number[];
  sourceQuestionNumber?: number;
  diagrams?: QuestionDiagram[];
  images?: string[];
}

export function reconcileExtractedStimuli<
  T extends StimulusLinkableQuestion & {
    questionText: string;
  }
>(params: {
  questions: T[];
  aiStimulusGroups?: Array<Partial<SharedStimulusGroup> & { tempGroupId?: string }>;
  rawDocumentText?: string;
  idSeed?: string;
}): {
  questions: T[];
  stimulusGroups: SharedStimulusGroup[];
} {
  const seed = params.idSeed || `stim_${Date.now()}`;
  const workingQuestions: T[] = params.questions.map((q) => ({ ...q }));

  // Ensure every question has a stable identifier for linking
  const getQId = (q: T, idx: number): string => q.tempId || q.id || `q_${idx + 1}`;

  // Build map: questionNumber -> question IDs
  const numToQuestionId = new Map<number, string>();
  workingQuestions.forEach((q, idx) => {
    const qId = getQId(q, idx);
    const maybeDraftNum = (q as { number?: unknown }).number;
    const qNum =
      typeof q.sourceQuestionNumber === 'number' && q.sourceQuestionNumber > 0
        ? q.sourceQuestionNumber
        : extractQuestionNumberFromText(q.questionText) ??
          (typeof maybeDraftNum === 'number' && maybeDraftNum > 0 ? maybeDraftNum : undefined);
    if (qNum && !numToQuestionId.has(qNum)) {
      numToQuestionId.set(qNum, qId);
      q.sourceQuestionNumber = qNum;
    }
  });

  // Step 1: Collect normalized AI groups
  const groupMap = new Map<string, SharedStimulusGroup>();
  const oldIdToStableId = new Map<string, string>();
  let groupCounter = 1;

  const registerGroup = (raw: Partial<SharedStimulusGroup> & { tempGroupId?: string }): SharedStimulusGroup | null => {
    const rawContent = String(raw.content || '').trim();
    const rawTables = Array.isArray(raw.tables) ? raw.tables : [];
    const rawDiagrams = Array.isArray(raw.diagrams) ? raw.diagrams : [];
    const rawImages = Array.isArray(raw.images) ? raw.images : [];
    if (!rawContent && rawTables.length === 0 && rawDiagrams.length === 0 && rawImages.length === 0) {
      return null;
    }

    const fingerprint = rawContent
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .slice(0, 140);

    // Check if an identical or overlapping group already exists (e.g., across chunks)
    let existing: SharedStimulusGroup | undefined;
    for (const g of groupMap.values()) {
      const gFp = g.content.toLowerCase().replace(/\s+/g, ' ').slice(0, 140);
      if (fingerprint && gFp && (gFp === fingerprint || (fingerprint.length > 40 && (gFp.includes(fingerprint) || fingerprint.includes(gFp))))) {
        existing = g;
        break;
      }
      // Or matching exact source tempGroupId
      if (raw.tempGroupId && oldIdToStableId.get(raw.tempGroupId) === g.id) {
        existing = g;
        break;
      }
    }

    const incomingNumbers = Array.isArray(raw.linkedQuestionNumbers)
      ? raw.linkedQuestionNumbers.filter((n): n is number => typeof n === 'number' && n > 0)
      : [];

    if (existing) {
      if (raw.tempGroupId) oldIdToStableId.set(raw.tempGroupId, existing.id);
      if (raw.id) oldIdToStableId.set(raw.id, existing.id);

      // Keep the richer text content without re-injecting already-extracted inline tables
      const extractedMerge =
        rawTables.length === 0 && rawContent
          ? extractTablesFromText(rawContent, `${existing.id}_tbl`)
          : { tables: rawTables, textWithoutTables: rawContent };
      const normalizedIncomingContent = extractedMerge.textWithoutTables || rawContent;
      if (normalizedIncomingContent.length > existing.content.length) {
        existing.content = normalizedIncomingContent;
      }
      if (!existing.introDirective && raw.introDirective) {
        existing.introDirective = raw.introDirective;
      }
      if (extractedMerge.tables.length > 0 && (!existing.tables || existing.tables.length === 0)) {
        existing.tables = extractedMerge.tables;
      }
      if (rawDiagrams.length > 0) {
        const mergedDiagrams = [...(existing.diagrams || [])];
        const seenDiagKeys = new Set(
          mergedDiagrams.map((d) => d.id || d.imageUrl || d.rawSource || '')
        );
        for (const d of rawDiagrams) {
          const key = d.id || d.imageUrl || d.rawSource || '';
          if (!key || !seenDiagKeys.has(key)) {
            if (key) seenDiagKeys.add(key);
            mergedDiagrams.push(d);
          }
        }
        existing.diagrams = mergedDiagrams;
      }
      if (rawImages.length > 0) {
        existing.images = Array.from(new Set([...(existing.images || []), ...rawImages]));
      }
      existing.linkedQuestionNumbers = Array.from(
        new Set([...(existing.linkedQuestionNumbers || []), ...incomingNumbers])
      ).sort((a, b) => a - b);
      existing.sourcePages = Array.from(
        new Set([...(existing.sourcePages || []), ...(raw.sourcePages || [])])
      ).sort((a, b) => a - b);
      return existing;
    }

    const stableId = `${seed}_${groupCounter++}`;
    if (raw.tempGroupId) oldIdToStableId.set(raw.tempGroupId, stableId);
    if (raw.id) oldIdToStableId.set(raw.id, stableId);

    const { tables: extractedInlineTables, textWithoutTables } =
      rawTables.length === 0 && rawContent
        ? extractTablesFromText(rawContent, `${stableId}_tbl`)
        : { tables: rawTables, textWithoutTables: rawContent };

    const finalGroup: SharedStimulusGroup = {
      id: stableId,
      title: String(raw.title || '').trim() || buildGroupTitle(incomingNumbers, groupCounter - 2, raw.introDirective),
      ...(raw.introDirective ? { introDirective: String(raw.introDirective).trim() } : {}),
      content: textWithoutTables || rawContent,
      ...(rawDiagrams.length > 0 ? { diagrams: rawDiagrams } : {}),
      ...(rawImages.length > 0 ? { images: rawImages } : {}),
      ...(extractedInlineTables.length > 0 ? { tables: extractedInlineTables } : {}),
      linkedQuestionIds: Array.isArray(raw.linkedQuestionIds) ? [...raw.linkedQuestionIds] : [],
      ...(incomingNumbers.length > 0 ? { linkedQuestionNumbers: incomingNumbers } : {}),
      ...(Array.isArray(raw.sourcePages) && raw.sourcePages.length > 0
        ? { sourcePages: Array.from(new Set(raw.sourcePages)).sort((a, b) => a - b) }
        : {}),
      ...(raw.sourceExcerpt ? { sourceExcerpt: String(raw.sourceExcerpt).trim() } : {}),
      confidenceScore: typeof raw.confidenceScore === 'number' ? raw.confidenceScore : 0.9,
      needsReview: Boolean(raw.needsReview),
      ...(raw.reviewReason ? { reviewReason: String(raw.reviewReason).trim() } : {}),
      detectionSource: raw.detectionSource || 'ai_multimodal',
      createdAt: new Date().toISOString(),
    };

    groupMap.set(stableId, finalGroup);
    return finalGroup;
  };

  for (const g of params.aiStimulusGroups || []) {
    registerGroup(g);
  }

  // Remap question.stimulusGroupId from AI tempGroupId to stableId
  workingQuestions.forEach((q) => {
    if (q.stimulusGroupId && oldIdToStableId.has(q.stimulusGroupId)) {
      q.stimulusGroupId = oldIdToStableId.get(q.stimulusGroupId);
    }
  });

  // Step 2: Run deterministic multi-page analysis on rawDocumentText (if provided) to catch
  // cross-page / cross-chunk groups or missing explicit directives!
  if (params.rawDocumentText && params.rawDocumentText.trim().length > 0) {
    const det = analyzeDocumentForSharedStimuli(params.rawDocumentText);

    // Enrich question sourcePages & referencedFigureLabel
    workingQuestions.forEach((q) => {
      if (q.sourceQuestionNumber) {
        const pages = det.questionPageMap[q.sourceQuestionNumber];
        if (pages && pages.length > 0) {
          q.sourcePages = pages;
          if (!q.sourcePage) q.sourcePage = pages[0];
        }
        if (!q.referencedFigureLabel && det.questionFigureRefs[q.sourceQuestionNumber]) {
          q.referencedFigureLabel = det.questionFigureRefs[q.sourceQuestionNumber];
        }
      }
    });

    for (const block of det.stimulusBlocks) {
      // Check if this deterministic block overlaps with an existing AI group by linked question numbers
      const existingByQuestions = Array.from(groupMap.values()).find((g) => {
        const gNums = g.linkedQuestionNumbers || [];
        return block.linkedQuestionNumbers.some((n) => gNums.includes(n));
      });

      if (existingByQuestions) {
        // Merge cross-page metadata and any missing linked question numbers
        existingByQuestions.sourcePages = Array.from(
          new Set([...(existingByQuestions.sourcePages || []), ...block.sourcePages])
        ).sort((a, b) => a - b);
        existingByQuestions.linkedQuestionNumbers = Array.from(
          new Set([...(existingByQuestions.linkedQuestionNumbers || []), ...block.linkedQuestionNumbers])
        ).sort((a, b) => a - b);
        if (!existingByQuestions.introDirective && block.introDirective) {
          existingByQuestions.introDirective = block.introDirective;
        }
        if (block.tables.length > 0 && (!existingByQuestions.tables || existingByQuestions.tables.length === 0)) {
          existingByQuestions.tables = block.tables;
        }
        if (!existingByQuestions.sourceExcerpt && block.sourceExcerpt) {
          existingByQuestions.sourceExcerpt = block.sourceExcerpt;
        }
      } else {
        registerGroup({
          tempGroupId: block.tempGroupId,
          title: block.title,
          introDirective: block.introDirective,
          content: block.content,
          tables: block.tables,
          linkedQuestionNumbers: block.linkedQuestionNumbers,
          sourcePages: block.sourcePages,
          sourceExcerpt: block.sourceExcerpt,
          confidenceScore: block.confidenceScore,
          needsReview: block.needsReview,
          reviewReason: block.reviewReason,
          detectionSource: block.detectionSource,
        });
      }
    }
  }

  // Step 3: Link questions by group.linkedQuestionNumbers if question wasn't linked yet
  for (const group of groupMap.values()) {
    for (const qNum of group.linkedQuestionNumbers || []) {
      const matchedId = numToQuestionId.get(qNum);
      if (!matchedId) continue;
      const targetQ = workingQuestions.find((q, idx) => getQId(q, idx) === matchedId);
      if (targetQ && !targetQ.stimulusGroupId) {
        targetQ.stimulusGroupId = group.id;
      }
    }
  }

  // Step 4: Final bidirectional sync so every group & question has exact, consistent pointers
  return syncQuestionsAndStimulusGroups(Array.from(groupMap.values()), workingQuestions);
}

// ============================================================================
// 6. DATA INTEGRITY & TEACHER GROUP MANAGEMENT OPERATIONS
// ============================================================================

/**
 * Enforces bidirectional consistency between SharedStimulusGroup[] and Question[]/Draft[].
 * Guarantees:
 * - Every question explicitly records `hasSharedStimulus` (true/false) and `hasIndividualMedia` (true/false).
 * - `group.linkedQuestionIds` reflects the exact ordered questions pointing to that group.
 * - Individual question content, options, correct answers, points, and IDs are never overwritten.
 */
export function syncQuestionsAndStimulusGroups<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[]
): {
  stimulusGroups: SharedStimulusGroup[];
  questions: T[];
} {
  const validGroupIds = new Set(groups.map((g) => g.id));
  const linkedMap = new Map<string, string[]>();
  groups.forEach((g) => linkedMap.set(g.id, []));

  const syncedQuestions = questions.map((q, idx) => {
    const qId = q.tempId || q.id || `q_${idx + 1}`;
    const validGid = q.stimulusGroupId && validGroupIds.has(q.stimulusGroupId) ? q.stimulusGroupId : undefined;
    const hasIndividualMedia =
      (Array.isArray(q.diagrams) && q.diagrams.length > 0) ||
      (Array.isArray(q.images) && q.images.length > 0);

    if (validGid) {
      const list = linkedMap.get(validGid)!;
      list.push(qId);
      return {
        ...q,
        stimulusGroupId: validGid,
        hasSharedStimulus: true,
        stimulusQuestionIndex: list.length,
        hasIndividualMedia,
      };
    }

    const copy = {
      ...q,
      hasSharedStimulus: false,
      hasIndividualMedia,
    };
    delete copy.stimulusGroupId;
    delete copy.stimulusQuestionIndex;
    return copy;
  });

  const syncedGroups: SharedStimulusGroup[] = groups.map((g) => ({
    ...g,
    linkedQuestionIds: linkedMap.get(g.id) || [],
  }));

  return {
    stimulusGroups: syncedGroups,
    questions: syncedQuestions,
  };
}

/**
 * Updates shared stimulus content/title/diagrams/tables for all linked questions
 * without modifying any individual question fields.
 */
export function updateStimulusGroup(
  groups: SharedStimulusGroup[],
  groupId: string,
  patch: Partial<Omit<SharedStimulusGroup, 'id' | 'linkedQuestionIds'>>
): SharedStimulusGroup[] {
  const now = new Date().toISOString();
  return groups.map((g) =>
    g.id === groupId
      ? {
          ...g,
          ...patch,
          id: g.id,
          linkedQuestionIds: g.linkedQuestionIds,
          updatedAt: now,
        }
      : g
  );
}

/**
 * Links (or moves) a question into a target shared stimulus group.
 */
export function linkQuestionToGroup<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  questionId: string,
  targetGroupId: string
): { stimulusGroups: SharedStimulusGroup[]; questions: T[] } {
  const updatedQuestions = questions.map((q, idx) => {
    const qId = q.tempId || q.id || `q_${idx + 1}`;
    if (qId !== questionId) return q;
    return {
      ...q,
      stimulusGroupId: targetGroupId,
      hasSharedStimulus: true,
    };
  });
  return syncQuestionsAndStimulusGroups(groups, updatedQuestions);
}

/**
 * Detaches a question from its shared stimulus group, making it an independent question.
 */
export function unlinkQuestionFromGroup<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  questionId: string
): { stimulusGroups: SharedStimulusGroup[]; questions: T[] } {
  const updatedQuestions = questions.map((q, idx) => {
    const qId = q.tempId || q.id || `q_${idx + 1}`;
    if (qId !== questionId) return q;
    const copy = { ...q, hasSharedStimulus: false };
    delete copy.stimulusGroupId;
    delete copy.stimulusQuestionIndex;
    return copy;
  });
  return syncQuestionsAndStimulusGroups(groups, updatedQuestions);
}

/**
 * Creates a new shared stimulus group and optionally links initial question IDs to it.
 */
export function createManualStimulusGroup<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  initial?: {
    title?: string;
    introDirective?: string;
    content?: string;
    diagrams?: QuestionDiagram[];
    images?: string[];
    tables?: SharedStimulusTable[];
    questionIdsToLink?: string[];
  }
): {
  createdGroupId: string;
  stimulusGroups: SharedStimulusGroup[];
  questions: T[];
} {
  const now = new Date().toISOString();
  const createdGroupId = `stim_manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const newGroup: SharedStimulusGroup = {
    id: createdGroupId,
    title:
      initial?.title?.trim() ||
      `Nhóm dữ kiện chung ${String(groups.length + 1).padStart(2, '0')}`,
    ...(initial?.introDirective ? { introDirective: initial.introDirective.trim() } : {}),
    content: initial?.content || '',
    ...(initial?.diagrams?.length ? { diagrams: initial.diagrams } : {}),
    ...(initial?.images?.length ? { images: initial.images } : {}),
    ...(initial?.tables?.length ? { tables: initial.tables } : {}),
    linkedQuestionIds: [],
    confidenceScore: 1,
    needsReview: false,
    detectionSource: 'manual',
    createdAt: now,
    updatedAt: now,
  };

  const linkSet = new Set(initial?.questionIdsToLink || []);
  const nextQuestions = questions.map((q, idx) => {
    const qId = q.tempId || q.id || `q_${idx + 1}`;
    if (!linkSet.has(qId)) return q;
    return {
      ...q,
      stimulusGroupId: createdGroupId,
      hasSharedStimulus: true,
    };
  });

  const synced = syncQuestionsAndStimulusGroups([...groups, newGroup], nextQuestions);
  return {
    createdGroupId,
    ...synced,
  };
}

/**
 * Merges `sourceGroupId` into `targetGroupId`, preserving all content, images, tables,
 * and linked questions without losing any data.
 */
export function mergeStimulusGroups<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  sourceGroupId: string,
  targetGroupId: string
): { stimulusGroups: SharedStimulusGroup[]; questions: T[] } {
  if (sourceGroupId === targetGroupId) {
    return syncQuestionsAndStimulusGroups(groups, questions);
  }
  const source = groups.find((g) => g.id === sourceGroupId);
  const target = groups.find((g) => g.id === targetGroupId);
  if (!source || !target) {
    return syncQuestionsAndStimulusGroups(groups, questions);
  }

  const mergedContent = [target.content, source.content]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join('\n\n');

  const mergedGroup: SharedStimulusGroup = {
    ...target,
    content: mergedContent,
    diagrams: [...(target.diagrams || []), ...(source.diagrams || [])],
    images: Array.from(new Set([...(target.images || []), ...(source.images || [])])),
    tables: [...(target.tables || []), ...(source.tables || [])],
    sourcePages: Array.from(
      new Set([...(target.sourcePages || []), ...(source.sourcePages || [])])
    ).sort((a, b) => a - b),
    needsReview: Boolean(target.needsReview || source.needsReview),
    updatedAt: new Date().toISOString(),
  };

  const nextGroups = groups
    .filter((g) => g.id !== sourceGroupId)
    .map((g) => (g.id === targetGroupId ? mergedGroup : g));

  const nextQuestions = questions.map((q) =>
    q.stimulusGroupId === sourceGroupId
      ? { ...q, stimulusGroupId: targetGroupId, hasSharedStimulus: true }
      : q
  );

  return syncQuestionsAndStimulusGroups(nextGroups, nextQuestions);
}

/**
 * Splits an incorrectly merged shared stimulus group into two groups starting at `splitFromQuestionId`.
 * Questions from `splitFromQuestionId` onward move into the new group while keeping the original group intact.
 */
export function splitStimulusGroup<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  groupId: string,
  splitFromQuestionId: string
): {
  newGroupId: string | null;
  stimulusGroups: SharedStimulusGroup[];
  questions: T[];
} {
  const source = groups.find((g) => g.id === groupId);
  if (!source) {
    return { newGroupId: null, ...syncQuestionsAndStimulusGroups(groups, questions) };
  }

  const linkedIds = source.linkedQuestionIds || [];
  const splitIdx = linkedIds.indexOf(splitFromQuestionId);
  if (splitIdx <= 0) {
    return { newGroupId: null, ...syncQuestionsAndStimulusGroups(groups, questions) };
  }

  const movedIds = new Set(linkedIds.slice(splitIdx));
  const now = new Date().toISOString();
  const newGroupId = `stim_split_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const splitGroup: SharedStimulusGroup = {
    id: newGroupId,
    title: `${source.title} (Phần tách)`,
    content: source.content,
    ...(source.diagrams?.length ? { diagrams: JSON.parse(JSON.stringify(source.diagrams)) } : {}),
    ...(source.images?.length ? { images: [...source.images] } : {}),
    ...(source.tables?.length ? { tables: JSON.parse(JSON.stringify(source.tables)) } : {}),
    linkedQuestionIds: [],
    sourcePages: source.sourcePages ? [...source.sourcePages] : undefined,
    confidenceScore: 1,
    needsReview: false,
    detectionSource: 'manual',
    createdAt: now,
    updatedAt: now,
  };

  const nextGroups: SharedStimulusGroup[] = [];
  for (const g of groups) {
    nextGroups.push(g);
    if (g.id === groupId) nextGroups.push(splitGroup);
  }

  const nextQuestions = questions.map((q, idx) => {
    const qId = q.tempId || q.id || `q_${idx + 1}`;
    if (!movedIds.has(qId)) return q;
    return {
      ...q,
      stimulusGroupId: newGroupId,
      hasSharedStimulus: true,
    };
  });

  return {
    newGroupId,
    ...syncQuestionsAndStimulusGroups(nextGroups, nextQuestions),
  };
}

/**
 * Safely deletes a shared stimulus group while preserving all its questions as independent questions.
 * Never deletes any question.
 */
export function deleteStimulusGroupKeepQuestions<T extends StimulusLinkableQuestion>(
  groups: SharedStimulusGroup[],
  questions: T[],
  groupId: string
): { stimulusGroups: SharedStimulusGroup[]; questions: T[] } {
  const remainingGroups = groups.filter((g) => g.id !== groupId);
  const detachedQuestions = questions.map((q) => {
    if (q.stimulusGroupId !== groupId) return q;
    const copy = { ...q, hasSharedStimulus: false };
    delete copy.stimulusGroupId;
    delete copy.stimulusQuestionIndex;
    return copy;
  });
  return syncQuestionsAndStimulusGroups(remainingGroups, detachedQuestions);
}

// ============================================================================
// 7. GROUP-PRESERVING RANDOMIZATION FOR STUDENT EXAMINATIONS
// ============================================================================

/**
 * Builds a question order that preserves shared-stimulus groups as contiguous blocks
 * (maintaining logical question sequence inside each shared group) even when `shuffleQuestions` is true.
 */
export function buildGroupAwareQuestionOrder(
  questions: Question[],
  stimulusGroups: SharedStimulusGroup[] | undefined,
  shuffleQuestions: boolean,
  rng: () => number = Math.random
): Question[] {
  if (!Array.isArray(questions) || questions.length === 0) return [];

  const validGroupIds = new Set((stimulusGroups || []).map((g) => g.id));

  // Build atomic units: either a single independent question OR a contiguous block of questions sharing a stimulusGroupId
  type Unit = { key: string; items: Question[] };
  const units: Unit[] = [];
  const groupUnitMap = new Map<string, Unit>();

  for (const q of questions) {
    const gid = q.stimulusGroupId && (validGroupIds.size === 0 || validGroupIds.has(q.stimulusGroupId))
      ? q.stimulusGroupId
      : undefined;

    if (gid) {
      let unit = groupUnitMap.get(gid);
      if (!unit) {
        unit = { key: `group_${gid}`, items: [] };
        groupUnitMap.set(gid, unit);
        units.push(unit);
      }
      unit.items.push(q);
    } else {
      units.push({ key: `ind_${q.id}`, items: [q] });
    }
  }

  if (!shuffleQuestions) {
    return units.flatMap((u) => u.items);
  }

  // Fisher-Yates shuffle on top-level atomic units ONLY (never breaking apart questions inside a shared group!)
  const shuffledUnits = [...units];
  for (let i = shuffledUnits.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffledUnits[i];
    shuffledUnits[i] = shuffledUnits[j];
    shuffledUnits[j] = tmp;
  }

  return shuffledUnits.flatMap((u) => u.items);
}

/**
 * Ensures any saved `randomizedQuestionIds` array still keeps questions from the same
 * shared stimulus group contiguous (self-healing safeguard for legacy/saved attempts).
 */
export function resolveOrderedExamQuestions(
  rawQuestions: Question[],
  stimulusGroups: SharedStimulusGroup[] | undefined,
  randomizedQuestionIds?: string[]
): Question[] {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) return [];

  let ordered: Question[];
  if (Array.isArray(randomizedQuestionIds) && randomizedQuestionIds.length > 0) {
    const qMap = new Map(rawQuestions.map((q) => [q.id, q]));
    const mapped = randomizedQuestionIds
      .map((id) => qMap.get(id))
      .filter((q): q is Question => q !== undefined);
    ordered = mapped.length === rawQuestions.length ? mapped : rawQuestions;
  } else {
    ordered = rawQuestions;
  }

  // Guarantee contiguous blocks for every shared stimulus group in first-appearance order
  return buildGroupAwareQuestionOrder(ordered, stimulusGroups, false);
}
