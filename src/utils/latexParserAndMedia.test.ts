/**
 * Targeted Regression Test Suite for LaTeX Parser, TikZ/PGFPlots Renderer,
 * MathRenderer Tokenization/Sanitization, Shared Stimulus Edge Cases, and Clipboard SVG Validation.
 */

import assert from 'node:assert/strict';
import {
  parseLatexDeterministic,
  SAMPLE_STANDARD_LATEX_SOURCE,
  validateLatexSnippet,
} from './latexParser.js';
import {
  evaluateMathExpression,
  renderTikzOrPgfplotsToSvg,
  sanitizeSvgContent,
  svgToDataUrl,
} from './tikzRenderer.js';
import {
  analyzeDocumentForSharedStimuli,
  extractTablesFromText,
  parseQuestionNumbersFromDirective,
  reconcileExtractedStimuli,
  splitDocumentIntoPages,
} from './sharedStimulus.js';
import {
  extractClipboardImageFiles,
  isSafeImageUrl,
  validateImageFile,
} from './clipboardImage.js';
import {
  normalizeMathExpression,
  renderMathToHtml,
  tokenizeMathSegments,
} from '../components/common/MathRenderer';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

async function runTests() {
  // 1. LaTeX Parser tests
  await test('latexParser: uppercase A) B) C) D) stays MCQ instead of being stolen by True/False', () => {
    const src = `
Câu 1. Giá trị của $1 + 1$ bằng
A) 1
B) 2
C) 3
D) 4
Đáp án: B
`;
    const res = parseLatexDeterministic(src);
    assert.equal(res.questions.length, 1);
    const q = res.questions[0];
    assert.equal(q.questionType, 'single_choice');
    assert.equal(q.sectionId, 'part_1_mcq');
    assert.equal(q.options?.length, 4);
    assert.equal(q.correctAnswer, 'B');
    assert.equal(q.options?.[1].isCorrect, true);
  });

  await test('latexParser: lowercase a) b) c) d) still parses as Part II True/False', () => {
    const src = `
Câu 1. Xét hàm số $f(x) = x^2$:
a) $f(0) = 0$ (Đúng)
b) $f(1) = 2$ (Sai)
c) $f(-1) = 1$ (Đúng)
d) $f(2) = 3$ (Sai)
`;
    const res = parseLatexDeterministic(src);
    assert.equal(res.questions.length, 1);
    const q = res.questions[0];
    assert.equal(q.questionType, 'true_false');
    assert.equal(q.sectionId, 'part_2_tf');
    assert.deepEqual(q.statementAnswers, { a: true, b: false, c: true, d: false });
  });

  await test('latexParser: MCQ options with \\underline{B}., *B., and \\textbf{A.} parse cleanly without dropping options', () => {
    const src1 = `
Câu 1. Tổng $2 + 3$ bằng
A. $4$
\\underline{B}. $5$
C. $6$
D. $7$
`;
    const res1 = parseLatexDeterministic(src1);
    assert.equal(res1.questions.length, 1);
    assert.equal(res1.questions[0].options?.length, 4);
    assert.equal(res1.questions[0].correctAnswer, 'B');
    assert.equal(res1.questions[0].options?.[0].text, '$4$');
    assert.equal(res1.questions[0].options?.[1].text, '$5$');

    const src2 = `
\\textbf{Câu 2.} Tích $2 \\times 4$ bằng
\\textbf{A.} $6$
*B. $8$
\\textbf{C.} $10$
\\textbf{D.} $12$
\\end{document}
`;
    const res2 = parseLatexDeterministic(src2);
    assert.equal(res2.questions.length, 1);
    assert.equal(res2.questions[0].options?.length, 4);
    assert.equal(res2.questions[0].correctAnswer, 'B');
    assert.equal(res2.questions[0].options?.[3].text, '$12$');
    assert.ok(!res2.questions[0].options?.[3].text?.includes('\\end{document}'));
  });

  await test('latexParser: parseGlobalAnswerTable ignores mid-sentence "đáp án" and Vietnamese prose initials', () => {
    const src = `
Câu 1. Chọn đáp án đúng cho phương trình $x^2 - 1 = 0$:
A. $x = 0$
B. $x = 1$
C. $x = 2$
D. $x = 3$

Câu 2. Biến đổi biểu thức $2 - 1$:
A. $0$
B. $1$
C. $2$
D. $3$

HƯỚNG DẪN GIẢI
Câu 1. Cho $x = 1$ thì $1^2 - 1 = 0$.
Câu 2. Biến đổi $2 - 1 = 1$.
`;
    const res = parseLatexDeterministic(src);
    assert.equal(res.questions.length, 2);
    // Neither question should falsely get C (from "Cho") or B (from "Biến") as global answer key
    assert.equal(res.questions[0].correctAnswer, undefined);
    assert.equal(res.questions[1].correctAnswer, undefined);

    // Per-question "Hướng dẫn giải:" must NOT truncate subsequent questions
    const perQuestionExpl = `
Câu 1. Tính $1 + 1$.
A. 1
B. 2
C. 3
D. 4
Hướng dẫn giải:
Ta có $1 + 1 = 2$.

Câu 2. Tính $2 + 2$.
A. 2
B. 4
C. 6
D. 8
`;
    const resPerQ = parseLatexDeterministic(perQuestionExpl);
    assert.equal(resPerQ.questions.length, 2);
    assert.ok(resPerQ.questions[0].explanation?.includes('1 + 1 = 2'));
  });

  await test('latexParser: validateLatexSnippet handles \\\\{, \\\\$, unclosed $$, and mismatched environments', () => {
    // Valid LaTeX with \\ followed by { and $
    assert.deepEqual(
      validateLatexSnippet('\\begin{cases} x = 1 \\\\ {y = 2} \\end{cases} \\\\$z = 3$'),
      []
    );
    // Unclosed $$ must warn
    const unclosedDisplay = validateLatexSnippet('Tính $$x^2 + 1');
    assert.ok(unclosedDisplay.some((w) => w.includes('$$')));

    // Mismatched \begin{align} ... \end{cases} must warn
    const mismatchedEnv = validateLatexSnippet('\\begin{align} x = 1 \\end{cases}');
    assert.ok(mismatchedEnv.length > 0);
  });

  await test('latexParser: SAMPLE_STANDARD_LATEX_SOURCE renders all diagrams and extracts shared stimulus group', () => {
    const res = parseLatexDeterministic(SAMPLE_STANDARD_LATEX_SOURCE);
    assert.equal(res.questions.length, 6);
    assert.equal(res.stimulusGroups.length, 1);

    const q1Svg = res.questions[0].diagrams?.[0]?.svgContent || '';
    assert.ok(q1Svg.includes('A(0;2)'), 'PGFPlots diagram must include A(0;2) label from \\fill ... node');
    assert.ok(q1Svg.includes('B(2;-2)'), 'PGFPlots diagram must include B(2;-2) label from \\fill ... node');

    const q2Svg = res.questions[1].diagrams?.[0]?.svgContent || '';
    assert.ok(q2Svg.includes('>A<'), 'TikZ diagram must include vertex label A from \\fill (A) circle (2pt) node');
    assert.ok(q2Svg.includes('>B<'), 'TikZ diagram must include vertex label B');
    assert.ok(q2Svg.includes('>C<'), 'TikZ diagram must include vertex label C');

    // Verify shared stimulus group for Q5 & Q6 (K-Ar radioactive dating)
    const stim = res.stimulusGroups[0];
    assert.equal(stim.title, 'Nội dung câu 5 và 6');
    assert.ok(stim.content.includes('Kali--Argon'));
    assert.equal(stim.linkedQuestionIds.length, 2);
    assert.deepEqual(stim.linkedQuestionNumbers, [5, 6]);

    const q5 = res.questions[4];
    const q6 = res.questions[5];
    assert.equal(q5.stimulusGroupId, stim.id);
    assert.equal(q5.hasSharedStimulus, true);
    assert.equal(q5.stimulusQuestionIndex, 1);
    assert.equal(q5.correctAnswer, '1,98');
    assert.equal(q6.stimulusGroupId, stim.id);
    assert.equal(q6.hasSharedStimulus, true);
    assert.equal(q6.stimulusQuestionIndex, 2);
    assert.equal(q6.correctAnswer, '0,13');
    // Independent questions must not be attached to the stimulus group
    assert.equal(res.questions[3].hasSharedStimulus, false);
  });

  await test('latexParser: auto-detects single-line "Nội dung câu 5 và 6: ..." mid-exam and splits Câu 5 & Câu 6', () => {
    const src = `PHẦN III. Trả lời ngắn
Câu 4: Tính $2 + 2$.
Đáp án: 4

Nội dung câu 5 và 6: Trong kĩ thuật định tuổi địa chất bằng phương pháp Kali–Argon (K–Ar), đồng vị phóng xạ $^{40}_{19}\\text{K}$ có chu kì bán rã là $T = 1,25\\cdot 10^9$ năm. Khi phân rã, mỗi hạt nhân $^{40}_{19}\\text{K}$ có hai nhánh phân rã độc lập: xác suất $89,3\\%$ biến đổi thành hạt nhân $^{40}_{20}\\text{Ca}$ và xác suất $10,7\\%$ biến đổi thành hạt nhân khí hiếm $^{40}_{18}\\text{Ar}$. Hiện nay, tỉ số nguyên tử là $\\frac{N_{\\text{Ar}}}{N_{\\text{K}}} = 0,214$.
Câu 5: Tính tuổi $t$ của mẫu đá cổ trên theo đơn vị tỉ năm ($10^9$ năm).
Đáp án: 1,98
Câu 6: Biết hiện nay $m_{\\text{K}} = 1,00\\text{ mg}$. Tính thể tích khí $^{40}_{18}\\text{Ar}$ theo đơn vị $\\text{cm}^3$.
Đáp án: 0,13
`;
    const res = parseLatexDeterministic(src);
    assert.equal(res.questions.length, 3);
    assert.equal(res.stimulusGroups.length, 1);

    // Câu 4 must remain independent and NOT swallow the shared passage
    const q4 = res.questions[0];
    assert.equal(q4.sourceQuestionNumber, 4);
    assert.equal(q4.hasSharedStimulus, false);
    assert.ok(!(q4.content || '').includes('Kali–Argon'), 'Câu 4 must not swallow shared stimulus passage');

    // Stimulus group must contain full passage without the directive prefix
    const stim = res.stimulusGroups[0];
    assert.ok(stim.content.startsWith('Trong kĩ thuật định tuổi địa chất'));
    assert.equal(stim.linkedQuestionIds.length, 2);
    assert.deepEqual(stim.linkedQuestionNumbers, [5, 6]);

    // Câu 5 & Câu 6 must be cleanly split and linked
    assert.equal(res.questions[1].sourceQuestionNumber, 5);
    assert.equal(res.questions[1].stimulusGroupId, stim.id);
    assert.equal(res.questions[1].stimulusQuestionIndex, 1);
    assert.equal(res.questions[1].correctAnswer, '1,98');

    assert.equal(res.questions[2].sourceQuestionNumber, 6);
    assert.equal(res.questions[2].stimulusGroupId, stim.id);
    assert.equal(res.questions[2].stimulusQuestionIndex, 2);
    assert.equal(res.questions[2].correctAnswer, '0,13');
  });

  await test('latexParser: supports \\textbf{Nội dung câu 5 và 6:} before unnumbered \\begin{ex} blocks and TikZ inside \\begin{stimulus}', () => {
    const src = `
\\textbf{Nội dung câu 5 và 6:} Một vật dao động điều hòa với phương trình $x = 4\\cos(2\\pi t)$ (cm).

\\begin{ex}
Biên độ dao động của vật bằng bao nhiêu cm?
\\shortans{4}
\\end{ex}

\\begin{ex}
Chu kì dao động của vật bằng bao nhiêu giây?
\\shortans{1}
\\end{ex}

\\begin{stimulus}[Dữ kiện câu 7 và 8]
Cho tam giác vuông $ABC$ có hình vẽ sau:
\\begin{tikzpicture}
\\draw (0,0) -- (3,0) -- (0,4) -- cycle;
\\end{tikzpicture}
\\begin{ex}
Độ dài cạnh huyền $BC$ bằng bao nhiêu?
\\shortans{5}
\\end{ex}
\\begin{ex}
Diện tích tam giác $ABC$ bằng bao nhiêu?
\\shortans{6}
\\end{ex}
\\end{stimulus}
`;
    const res = parseLatexDeterministic(src);
    assert.equal(res.questions.length, 4);
    assert.equal(res.stimulusGroups.length, 2);

    // First group linked to first 2 unnumbered \begin{ex} blocks
    assert.equal(res.stimulusGroups[0].linkedQuestionIds.length, 2);
    assert.equal(res.questions[0].stimulusGroupId, res.stimulusGroups[0].id);
    assert.equal(res.questions[1].stimulusGroupId, res.stimulusGroups[0].id);

    // Second group renders its TikZ diagram and links Q3 & Q4
    const g2 = res.stimulusGroups[1];
    assert.equal(g2.title, 'Dữ kiện câu 7 và 8');
    assert.equal(g2.diagrams?.length, 1);
    assert.equal(g2.diagrams?.[0]?.status, 'rendered');
    assert.equal(g2.linkedQuestionIds.length, 2);
    assert.equal(res.questions[2].stimulusGroupId, g2.id);
    assert.equal(res.questions[3].stimulusGroupId, g2.id);
  });

  // 2. TikZ & PGFPlots Renderer tests
  await test('tikzRenderer: evaluateMathExpression handles -x^2, (-x)^2, e^x, 2sin(x), and rejects code injection', () => {
    assert.equal(evaluateMathExpression('-x^2 + 4*x - 1', 2), 3);
    assert.equal(evaluateMathExpression('-x^2', 3), -9);
    assert.equal(evaluateMathExpression('(-x)^2', 3), 9);
    assert.equal(evaluateMathExpression('2^3^2', 0), 512);
    assert.ok(Math.abs(evaluateMathExpression('e^x', 1) - Math.E) < 1e-9);
    assert.ok(Math.abs(evaluateMathExpression('2sin(pi/2)', 0) - 2) < 1e-9);
    assert.ok(Number.isNaN(evaluateMathExpression('process.exit(1)', 1)));
    assert.ok(Number.isNaN(evaluateMathExpression('alert(1)', 1)));
  });

  await test('tikzRenderer: semicolons inside Vietnamese coordinates and escaped \\% are preserved', () => {
    const tikz = `\\begin{tikzpicture}
\\coordinate (A) at (0,2);
\\fill (A) circle (2pt) node[above right]{$A(0;2)$};
\\node at (2,1) {$75\\%$};
\\draw (0,0) -- (2,0) node[right]{$\\frac{1}{2}$};
\\end{tikzpicture}`;
    const res = renderTikzOrPgfplotsToSvg(tikz);
    assert.equal(res.success, true);
    assert.ok(res.svgContent?.includes('A(0;2)'));
    assert.ok(res.svgContent?.includes('75\\%') || res.svgContent?.includes('75%'));
    assert.ok(res.svgContent?.includes('1/2'));
  });

  await test('tikzRenderer: \\tkzTabInit / \\tkzTabVar handles nested braces like \\frac{1}{2} and unique SVG IDs', () => {
    const tab1 = `\\begin{tikzpicture}
\\tkzTabInit[lgt=1.2,espcl=2]{$x$/0.6, $f'(x)$/0.6, $f(x)$/2}{$-\\infty$, $\\frac{1}{2}$, $+\\infty$}
\\tkzTabLine{,+,z,-,}
\\tkzTabVar{-/$-\\infty$, +/$\\frac{3}{2}$, -/$-\\infty$}
\\end{tikzpicture}`;
    const tab2 = `\\begin{tikzpicture}
\\tkzTabInit[lgt=1.2,espcl=2]{$x$/0.6, $g'(x)$/0.6, $g(x)$/2}{$-\\infty$, $1$, $+\\infty$}
\\tkzTabLine{,-,z,+,}
\\tkzTabVar{+/$+\\infty$, -/$0$, +/$+\\infty$}
\\end{tikzpicture}`;
    const r1 = renderTikzOrPgfplotsToSvg(tab1);
    const r2 = renderTikzOrPgfplotsToSvg(tab2);
    assert.equal(r1.success, true);
    assert.ok(r1.svgContent?.includes('1/2'));
    assert.ok(r1.svgContent?.includes('3/2'));
    assert.ok(r1.svgContent?.includes('+∞') === false || r1.svgContent?.includes('∞'));
    const id1 = r1.svgContent?.match(/id="(tikz-arrow-[^"]+)"/)?.[1];
    const id2 = r2.svgContent?.match(/id="(tikz-arrow-[^"]+)"/)?.[1];
    assert.ok(id1 && id2 && id1 !== id2, 'Distinct diagrams must get distinct SVG marker IDs');
  });

  await test('tikzRenderer: sanitizeSvgContent strips <style> bodies, self-closing <script/>, and data:text/html href', () => {
    const evil = '<svg><style>body{display:none}</style><script src="x"/><a href="javascript:alert(1)">ok</a><circle cx="5" cy="5" r="3"/></svg>';
    const clean = sanitizeSvgContent(evil);
    assert.ok(!clean.includes('<style'));
    assert.ok(!clean.includes('display:none'));
    assert.ok(!clean.includes('<script'));
    assert.ok(!clean.includes('javascript:'));
    assert.ok(clean.includes('<circle'));
  });

  // 3. ClipboardImage & svgToDataUrl interoperability tests
  await test('clipboardImage: isSafeImageUrl accepts sanitized svgToDataUrl() output and rejects XSS SVG data URLs', async () => {
    const tikz = renderTikzOrPgfplotsToSvg('\\begin{tikzpicture}\\draw (0,0) -- (2,2);\\end{tikzpicture}');
    const dataUrl = svgToDataUrl(tikz.svgContent || '');
    assert.ok(dataUrl.startsWith('data:image/svg+xml;utf8,'));
    assert.equal(isSafeImageUrl(dataUrl), true);

    assert.equal(
      isSafeImageUrl('data:image/svg+xml;utf8,%3Csvg%20onload%3Dalert(1)%3E%3C/svg%3E'),
      false
    );
    assert.equal(
      isSafeImageUrl(
        `data:image/svg+xml;base64,${Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64')}`
      ),
      false
    );

    // Payload hidden past 64KB in SVG file must still be rejected by validateImageFile
    const paddedEvilSvg = `<svg xmlns="http://www.w3.org/2000/svg">${' '.repeat(70000)}<script>alert(1)</script></svg>`;
    const evilFile = new File([paddedEvilSvg], 'padded.svg', { type: 'image/svg+xml' });
    const check = await validateImageFile(evilFile, { allowSvg: true });
    assert.equal(check.valid, false);
  });

  await test('clipboardImage: extractClipboardImageFiles does not duplicate rejected errors across items and files', () => {
    const tiff = new File([new Uint8Array(16)], 'scan.tiff', { type: 'image/tiff' });
    const fakeData = {
      items: Object.assign(
        [
          {
            kind: 'file',
            type: 'image/tiff',
            getAsFile: () => tiff,
          },
        ],
        { item: () => null }
      ) as unknown as DataTransferItemList,
      files: Object.assign([tiff], { item: () => tiff }) as unknown as FileList,
      getData: () => '',
    };
    const extracted = extractClipboardImageFiles(fakeData);
    assert.equal(extracted.imageFiles.length, 0);
    assert.equal(extracted.rejectedErrors.length, 1);
  });

  // 4. Shared Stimulus edge cases
  await test('sharedStimulus: extractTablesFromText preserves consecutive absolute-value math lines and $|q|$ table cells', () => {
    const physicsPassage = [
      'Cho hai điện tích điểm $|q_1| = 2\\times 10^{-6}\\text{ C}$ và $|q_2| = 4\\times 10^{-6}\\text{ C}$.',
      'Lực tương tác tĩnh điện giữa chúng có độ lớn $|F| = k\\frac{|q_1 q_2|}{r^2}$.',
    ].join('\n');
    const noTable = extractTablesFromText(physicsPassage);
    assert.equal(noTable.tables.length, 0, 'Consecutive lines with $|q|$ must NOT be turned into a fake table');
    assert.ok(noTable.textWithoutTables.includes('$|q_1|$') || noTable.textWithoutTables.includes('$|q_1| = 2'));
    assert.ok(noTable.textWithoutTables.includes('$|F| = k'));

    const realTable = [
      'Bảng 1. Dữ liệu điện tích',
      '| Đại lượng | $|q|$ (C) | $|F|$ (N) |',
      '|---|---|---|',
      '| Lần 1 | $10^{-6}$ | $0,9$ |',
    ].join('\n');
    const parsedTable = extractTablesFromText(realTable);
    assert.equal(parsedTable.tables.length, 1);
    assert.deepEqual(parsedTable.tables[0].headers, ['Đại lượng', '$|q|$ (C)', '$|F|$ (N)']);
    assert.deepEqual(parsedTable.tables[0].rows[0], ['Lần 1', '$10^{-6}$', '$0,9$']);
  });

  await test('sharedStimulus: parseQuestionNumbersFromDirective ignores temperature/table ranges like 20-30°C', () => {
    assert.deepEqual(
      parseQuestionNumbersFromDirective('Dùng thông tin thí nghiệm ở nhiệt độ 20-30°C cho câu 5 và câu 6:'),
      [5, 6]
    );
    assert.deepEqual(
      parseQuestionNumbersFromDirective('Dựa vào bảng 1-2 sau để trả lời các câu từ 7 đến 9:'),
      [7, 8, 9]
    );
    assert.deepEqual(
      parseQuestionNumbersFromDirective('Dựa vào số liệu giai đoạn 2020-2025 cho các câu hỏi dưới đây:'),
      []
    );
  });

  await test('sharedStimulus: splitDocumentIntoPages honors leading === PAGE 3 === marker without leaving marker text', () => {
    const doc = [
      '=== PAGE 3 ===',
      'Một nguồn điện có $E = 12\\text{ V}$.',
      'Câu 1. Tính dòng điện.',
      '=== PAGE 4 ===',
      'Câu 2. Tiếp tục thí nghiệm trên.',
    ].join('\n');
    const pages = splitDocumentIntoPages(doc);
    assert.equal(pages.length, 2);
    assert.equal(pages[0].pageNumber, 3);
    assert.equal(pages[1].pageNumber, 4);
    assert.ok(!pages[0].text.includes('=== PAGE 3 ==='));

    const analysis = analyzeDocumentForSharedStimuli(doc);
    assert.deepEqual(analysis.questionPageMap[1], [3]);
    assert.deepEqual(analysis.questionPageMap[2], [4]);
  });

  await test('sharedStimulus: reconcileExtractedStimuli links stripped-prefix drafts via number and deduplicates merged diagrams', () => {
    const res = reconcileExtractedStimuli({
      questions: [
        { tempId: 'q1', number: 1, questionText: 'Tính thời gian nóng chảy.' } as any,
        { tempId: 'q2', number: 2, questionText: 'Tính khối lượng hóa hơi.' } as any,
      ],
      aiStimulusGroups: [
        {
          tempGroupId: 'sg1',
          content: 'Một nhiệt lượng kế có nhiệt dung $C = 180\\text{ J/K}$ chứa $0,25\\text{ kg}$ nước đá.',
          diagrams: [{ id: 'd1', sourceType: 'uploaded_image', imageUrl: '/uploads/a.png', status: 'rendered' }],
          linkedQuestionNumbers: [1],
        },
        {
          tempGroupId: 'sg1_chunk2',
          content: 'Một nhiệt lượng kế có nhiệt dung $C = 180\\text{ J/K}$ chứa $0,25\\text{ kg}$ nước đá.',
          diagrams: [{ id: 'd1', sourceType: 'uploaded_image', imageUrl: '/uploads/a.png', status: 'rendered' }],
          linkedQuestionNumbers: [2],
        },
      ],
      idSeed: 'dedup_test',
    });
    assert.equal(res.stimulusGroups.length, 1);
    assert.equal(res.stimulusGroups[0].diagrams?.length, 1);
    assert.deepEqual(res.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2']);
  });

  // 5. MathRenderer tests
  await test('MathRenderer: handles currency $50 / $40 mixed with math, short prose "Cho x_{1} = 2", and HTML escaping', () => {
    const segsCurrency = tokenizeMathSegments('Giá $50 giảm còn $40, tìm $x = 50 - 40$.');
    assert.equal(
      segsCurrency.filter((s) => s.type === 'inline-math').map((s) => s.value).join('|'),
      'x = 50 - 40'
    );
    assert.equal(segsCurrency[0].type, 'text');
    assert.ok(segsCurrency[0].value.includes('$50 giảm còn $40'));

    // Short prose without diacritics must NOT become one collapsed math block
    const segsProse = tokenizeMathSegments('Cho x_{1} = 2');
    assert.equal(segsProse[0].type, 'text');
    assert.equal(segsProse[0].value, 'Cho ');
    assert.equal(segsProse[1].type, 'inline-math');
    assert.equal(segsProse[1].value, 'x_{1}');

    // Unicode minus in unbraced exponent and nested braces in \mathrm
    assert.equal(normalizeMathExpression('10^\u22123'), '10^{-3}');
    assert.equal(normalizeMathExpression('\\mathrm{cmH_{2}O}'), '\\mathrm{cmH_{2}O}');

    // renderMathToHtml must HTML-escape both plain text and KaTeX fallback
    const html = renderMathToHtml('Nếu a < b và <script>alert(1)</script> và $\\invalidcmd{<img src=x>}$');
    assert.ok(!html.includes('<script>'));
    assert.ok(!html.includes('<img '));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  console.log(`\nAll ${passed} LaTeX/TikZ/MathRenderer/Media regression tests passed!`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
