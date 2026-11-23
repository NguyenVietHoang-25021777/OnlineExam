/**
 * Automated Verification Suite for Shared Stimulus & Multi-Question Context Recognition
 *
 * Covers all 14 required test cases + the Vietnamese high-school thermodynamics
 * cross-page regression test (calorimeter 180 J/K, 0.250 kg ice at -20.0 °C,
 * 0.50 kW heater, 75% efficiency, Q1 melt completely, Q2 +480 s evaporated water).
 *
 * Run with: npx tsx src/utils/sharedStimulus.test.ts
 */

import assert from 'node:assert/strict';
import {
  analyzeDocumentForSharedStimuli,
  buildGroupAwareQuestionOrder,
  createManualStimulusGroup,
  deleteStimulusGroupKeepQuestions,
  linkQuestionToGroup,
  mergeStimulusGroups,
  parseSharedStimulusDirective,
  reconcileExtractedStimuli,
  resolveOrderedExamQuestions,
  splitStimulusGroup,
  StimulusLinkableQuestion,
  syncQuestionsAndStimulusGroups,
  unlinkQuestionFromGroup,
  updateStimulusGroup,
} from './sharedStimulus';
import { stripAnswerKeysFromExamination } from './examStandard';
import { Examination, Question, SharedStimulusGroup } from '../types';

type DraftLike = StimulusLinkableQuestion & { tempId: string; questionText: string };

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err?.message || err}`);
    failed++;
  }
}

function makeQuestion(id: string, text: string, extra?: Partial<Question>): Question {
  return {
    id,
    teacherId: 'teacher_1',
    questionText: text,
    subjectId: 'sub_physics',
    subjectName: 'Vật lí',
    questionType: 'single_choice',
    difficulty: 'medium',
    options: [
      { id: 'A', text: 'Option A' },
      { id: 'B', text: 'Option B' },
      { id: 'C', text: 'Option C' },
      { id: 'D', text: 'Option D' },
    ],
    correctAnswer: 'A',
    points: 0.25,
    tags: [],
    usageCount: 0,
    status: 'approved',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

console.log('\nRunning Shared Stimulus & Multi-Question Context Recognition Tests...\n');

// ---------------------------------------------------------------------------
// REGRESSION TEST: Thermodynamics cross-page calorimeter problem (Page 3 -> Page 4)
// ---------------------------------------------------------------------------
test('REGRESSION: Thermodynamics cross-page shared stimulus (Page 3 -> Page 4) preserves all parameters & links Q1 and Q2', () => {
  const docText = [
    '=== PAGE 1 ===',
    'SỞ GIÁO DỤC VÀ ĐÀO TẠO HÀ NỘI',
    'Mã đề 201',
    'Trang 1/4',
    '=== PAGE 3 ===',
    'SỞ GIÁO DỤC VÀ ĐÀO TẠO HÀ NỘI',
    'Mã đề 201',
    'Dùng thông tin sau cho câu 1 và câu 2.',
    'Một nhiệt lượng kế có nhiệt dung $C = 180\\text{ J/K}$ chứa $m = 0,250\\text{ kg}$ nước đá ở nhiệt độ $-20,0^\\circ\\text{C}$.',
    'Người ta cung cấp nhiệt lượng cho hệ bằng một dây đốt có công suất điện $P = 0,50\\text{ kW}$ với hiệu suất truyền nhiệt $H = 75\\%$.',
    'Biết nhiệt dung riêng của nước đá $c_1 = 2100\\text{ J/(kg.K)}$, nhiệt dung riêng của nước $c_2 = 4200\\text{ J/(kg.K)}$, nhiệt nóng chảy riêng của nước đá $\\lambda = 3,34\\times 10^5\\text{ J/kg}$ và nhiệt hóa hơi riêng của nước ở $100^\\circ\\text{C}$ là $L = 2,26\\times 10^6\\text{ J/kg}$.',
    'Câu 1. Tính thời gian cần thiết để nước đá nóng chảy hoàn toàn thành nước ở $0,0^\\circ\\text{C}$.',
    'A. 240 s  B. 260 s  C. 280 s  D. 300 s',
    'Trang 3/4',
    '=== PAGE 4 ===',
    'SỞ GIÁO DỤC VÀ ĐÀO TẠO HÀ NỘI',
    'Mã đề 201',
    'Câu 2. Tiếp tục cung cấp điện năng trong 480 giây kể từ lúc nước đá vừa tan hết. Tính khối lượng nước đã hóa hơi.',
    'A. 0,020 kg  B. 0,025 kg  C. 0,030 kg  D. 0,035 kg',
    'Trang 4/4',
  ].join('\n');

  const analysis = analyzeDocumentForSharedStimuli(docText);
  assert.equal(analysis.stimulusBlocks.length, 1, 'Must detect exactly one shared stimulus group');

  const block = analysis.stimulusBlocks[0];
  assert.deepEqual(block.linkedQuestionNumbers, [1, 2], 'Must link both Q1 (Page 3) and Q2 (Page 4)');
  assert.equal(block.needsReview, false, 'Explicit clear cue with both Q1 & Q2 found should have high confidence');

  // Verify ALL exact numbers & units are preserved verbatim without rounding or loss
  for (const exactValue of ['180', '0,250', '-20,0', '0,50', '75\\%', '2100', '4200', '3,34', '2,26']) {
    assert.ok(
      block.content.includes(exactValue),
      `Shared stimulus must preserve exact numerical value "${exactValue}"`
    );
  }

  // Verify repeated running headers & page footers were cleaned out
  assert.ok(!block.content.includes('Trang 3/4'), 'Page footer must be stripped');
  assert.ok(!block.content.includes('Mã đề 201'), 'Running exam code header must be stripped');

  // Verify reconciliation links extracted Q1 and Q2 cleanly without duplicating stimulus into questions
  const thermoDrafts: DraftLike[] = [
    {
      tempId: 'q_1',
      questionText: 'Câu 1. Tính thời gian cần thiết để nước đá nóng chảy hoàn toàn thành nước ở $0,0^\\circ\\text{C}$.',
    },
    {
      tempId: 'q_2',
      questionText: 'Câu 2. Tiếp tục cung cấp điện năng trong 480 giây kể từ lúc nước đá vừa tan hết. Tính khối lượng nước đã hóa hơi.',
    },
  ];
  const reconciled = reconcileExtractedStimuli({
    questions: thermoDrafts,
    rawDocumentText: docText,
    idSeed: 'thermo',
  });

  assert.equal(reconciled.stimulusGroups.length, 1);
  assert.deepEqual(reconciled.stimulusGroups[0].linkedQuestionIds, ['q_1', 'q_2']);
  assert.equal(reconciled.questions[0].stimulusGroupId, reconciled.stimulusGroups[0].id);
  assert.equal(reconciled.questions[1].stimulusGroupId, reconciled.stimulusGroups[0].id);
  assert.equal(reconciled.questions[0].hasSharedStimulus, true);
  assert.equal(reconciled.questions[1].hasSharedStimulus, true);
  assert.deepEqual(reconciled.questions[0].sourcePages, [3]);
  assert.deepEqual(reconciled.questions[1].sourcePages, [4]);
});

// ---------------------------------------------------------------------------
// Test 1: Two questions sharing one text stimulus on the same page
// ---------------------------------------------------------------------------
test('TC1: Two questions sharing one text stimulus on the same page', () => {
  const doc = [
    'Sử dụng thông tin sau cho câu 1 và câu 2:',
    'Một vật dao động điều hòa với biên độ $A = 4\\text{ cm}$ và tần số góc $\\omega = 2\\pi\\text{ rad/s}$.',
    'Câu 1. Chu kỳ dao động của vật là bao nhiêu?',
    'Câu 2. Tốc độ cực đại của vật đạt giá trị nào?',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [1, 2]);
  assert.ok(res.stimulusBlocks[0].content.includes('A = 4'));
});

// ---------------------------------------------------------------------------
// Test 2: Three or more questions sharing one stimulus
// ---------------------------------------------------------------------------
test('TC2: Three or more questions sharing one stimulus ("từ câu 5 đến câu 8")', () => {
  const doc = [
    'Dựa vào thông tin sau để trả lời các câu từ 5 đến 8:',
    'Một mạch điện xoay chiều RLC nối tiếp có $R = 50\\,\\Omega$, $L = \\frac{1}{\\pi}\\text{ H}$, $C = \\frac{10^{-4}}{\\pi}\\text{ F}$.',
    'Câu 5. Tính cảm kháng của cuộn dây.',
    'Câu 6. Tính dung kháng của tụ điện.',
    'Câu 7. Tính tổng trở của toàn mạch.',
    'Câu 8. Tính hệ số công suất của mạch.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [5, 6, 7, 8]);
});

// ---------------------------------------------------------------------------
// Test 3: Shared image/diagram stimulus linked to multiple questions
// ---------------------------------------------------------------------------
test('TC3: Shared image/diagram stimulus linked to multiple questions', () => {
  const imgDrafts: DraftLike[] = [
    { tempId: 'q1', questionText: 'Câu 1. Từ đồ thị Hình 1, xác định vận tốc lúc $t = 2\\text{ s}$.' },
    { tempId: 'q2', questionText: 'Câu 2. Từ đồ thị Hình 1, tính quãng đường đi được trong 4 giây đầu.' },
  ];
  const reconciled = reconcileExtractedStimuli({
    questions: imgDrafts,
    aiStimulusGroups: [
      {
        tempGroupId: 'SG_1',
        title: 'Đồ thị vận tốc - thời gian (Hình 1)',
        introDirective: 'Quan sát đồ thị Hình 1 và trả lời câu 1 và câu 2.',
        content: 'Hình 1 biểu diễn sự phụ thuộc của vận tốc $v(t)$ theo thời gian $t$ của một chất điểm.',
        diagrams: [
          {
            id: 'diag_1',
            sourceType: 'uploaded_image',
            imageUrl: 'https://cdn.example.com/fig1.png',
            caption: 'Hình 1',
            status: 'rendered',
          },
        ],
        images: ['https://cdn.example.com/fig1.png'],
        linkedQuestionNumbers: [1, 2],
      },
    ],
    idSeed: 'img_test',
  });

  assert.equal(reconciled.stimulusGroups.length, 1);
  assert.equal(reconciled.stimulusGroups[0].diagrams?.length, 1);
  assert.deepEqual(reconciled.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2']);
  assert.equal(reconciled.questions[0].hasIndividualMedia, false);
  assert.equal(reconciled.questions[1].hasIndividualMedia, false);
});

// ---------------------------------------------------------------------------
// Test 4: Shared data table stimulus linked to multiple questions
// ---------------------------------------------------------------------------
test('TC4: Shared data table stimulus extracted into structured table and linked to multiple questions', () => {
  const doc = [
    'Dựa vào bảng số liệu sau để trả lời câu 3 và câu 4:',
    'Bảng 1. Kết quả đo cường độ dòng điện theo hiệu điện thế',
    '| $U$ (V) | 1,5 | 3,0 | 4,5 | 6,0 |',
    '|---|---|---|---|---|',
    '| $I$ (A) | 0,15 | 0,30 | 0,45 | 0,60 |',
    'Câu 3. Tính điện trở trung bình của dây dẫn.',
    'Câu 4. Dự đoán cường độ dòng điện khi $U = 9,0\\text{ V}$.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [3, 4]);
  assert.equal(res.stimulusBlocks[0].tables.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].tables[0].headers, ['$U$ (V)', '1,5', '3,0', '4,5', '6,0']);
  assert.deepEqual(res.stimulusBlocks[0].tables[0].rows[0], ['$I$ (A)', '0,15', '0,30', '0,45', '0,60']);
});

// ---------------------------------------------------------------------------
// Test 5: Shared stimulus containing equations and scientific notation
// ---------------------------------------------------------------------------
test('TC5: Shared stimulus preserves equations, LaTeX, and scientific notation verbatim', () => {
  const doc = [
    'Use the following information for Questions 10 and 11:',
    'An electron ($m_e = 9.11 \\times 10^{-31}\\text{ kg}$, $q = -1.60 \\times 10^{-19}\\text{ C}$) enters a uniform field $E = 2.5 \\times 10^4\\text{ V/m}$ governed by $\\vec{F} = q\\vec{E}$.',
    'Question 10. Calculate the magnitude of the electrostatic force.',
    'Question 11. Calculate the acceleration of the electron.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [10, 11]);
  assert.ok(res.stimulusBlocks[0].content.includes('9.11 \\times 10^{-31}'));
  assert.ok(res.stimulusBlocks[0].content.includes('\\vec{F} = q\\vec{E}'));
});

// ---------------------------------------------------------------------------
// Test 6: Shared stimulus on Page 1 with questions on Page 2
// ---------------------------------------------------------------------------
test('TC6: Shared stimulus on Page 1 with both linked questions on Page 2', () => {
  const doc = [
    '=== PAGE 1 ===',
    'Dùng thông tin sau cho câu 1 và câu 2:',
    'Một bình kín thể tích $V = 2,0\\text{ L}$ chứa khí lí tưởng ở áp suất $1,0\\times 10^5\\text{ Pa}$ và nhiệt độ $27^\\circ\\text{C}$.',
    'Trang 1/2',
    '=== PAGE 2 ===',
    'Câu 1. Tính số mol khí có trong bình.',
    'Câu 2. Đun nóng đẳng tích bình khí đến $127^\\circ\\text{C}$. Tính áp suất mới.',
    'Trang 2/2',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].sourcePages, [1]);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [1, 2]);
  assert.deepEqual(res.questionPageMap[1], [2]);
  assert.deepEqual(res.questionPageMap[2], [2]);
});

// ---------------------------------------------------------------------------
// Test 7: Shared stimulus + Q1 on Page 3 and Q2 on Page 4 (already covered, explicit structural check)
// ---------------------------------------------------------------------------
test('TC7: Implicit/structural continuation across Page 3 -> Page 4 without explicit range', () => {
  const doc = [
    '=== PAGE 3 ===',
    'Một nguồn điện có suất điện động $E = 12\\text{ V}$, điện trở trong $r = 1\\,\\Omega$ nối với mạch ngoài gồm $R_1 = 3\\,\\Omega$ nối tiếp $R_2 = 2\\,\\Omega$.',
    'Câu 1. Tính cường độ dòng điện chạy trong mạch chính.',
    '=== PAGE 4 ===',
    'Câu 2. Tiếp tục giữ nguyên nguồn điện trên, mắc thêm $R_3 = 6\\,\\Omega$ song song với $R_2$. Tính công suất mạch ngoài.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [1, 2]);
  assert.equal(res.stimulusBlocks[0].needsReview, true, 'Implicit structural group should be flagged for teacher confirmation');
});

// ---------------------------------------------------------------------------
// Test 8: Two independent shared stimulus groups in the same document
// ---------------------------------------------------------------------------
test('TC8: Two independent shared stimulus groups in the same document do not collide', () => {
  const doc = [
    'Dùng thông tin sau cho câu 1 và câu 2.',
    'Thí nghiệm A: Con lắc đơn chiều dài $\\ell = 1,0\\text{ m}$ tại nơi có $g = 9,8\\text{ m/s}^2$.',
    'Câu 1. Tính chu kỳ con lắc đơn.',
    'Câu 2. Tính tần số dao động.',
    'Dùng thông tin sau cho câu 3 và câu 4.',
    'Thí nghiệm B: Sóng cơ truyền trên dây với tốc độ $v = 40\\text{ cm/s}$ và tần số $f = 10\\text{ Hz}$.',
    'Câu 3. Tính bước sóng.',
    'Câu 4. Tính khoảng cách giữa hai nút sóng liên tiếp.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 2);
  assert.deepEqual(res.stimulusBlocks[0].linkedQuestionNumbers, [1, 2]);
  assert.deepEqual(res.stimulusBlocks[1].linkedQuestionNumbers, [3, 4]);
  assert.ok(res.stimulusBlocks[0].content.includes('Con lắc đơn'));
  assert.ok(res.stimulusBlocks[1].content.includes('Sóng cơ'));
});

// ---------------------------------------------------------------------------
// Test 9: Independent question between two shared stimulus groups
// ---------------------------------------------------------------------------
test('TC9: Independent question between two shared stimulus groups stays independent', () => {
  const doc = [
    'Dùng thông tin sau cho câu 1 và câu 2.',
    'Dữ kiện nhóm 1: Mạch dao động LC lí tưởng.',
    'Câu 1. Tính chu kỳ riêng.',
    'Câu 2. Tính năng lượng điện từ.',
    'Câu 3. Đơn vị của từ thông trong hệ SI là gì?',
    'A. Tesla  B. Weber  C. Henry  D. Farad',
    'Dùng thông tin sau cho câu 4 và câu 5.',
    'Dữ kiện nhóm 2: Hạt nhân phóng xạ Poloni.',
    'Câu 4. Viết phương trình phân rã alpha.',
    'Câu 5. Tính số hạt nhân còn lại sau 2 chu kỳ bán rã.',
  ].join('\n');

  const sepDrafts: DraftLike[] = [
    { tempId: 'q1', questionText: 'Câu 1. Tính chu kỳ riêng.' },
    { tempId: 'q2', questionText: 'Câu 2. Tính năng lượng điện từ.' },
    { tempId: 'q3', questionText: 'Câu 3. Đơn vị của từ thông trong hệ SI là gì?' },
    { tempId: 'q4', questionText: 'Câu 4. Viết phương trình phân rã alpha.' },
    { tempId: 'q5', questionText: 'Câu 5. Tính số hạt nhân còn lại sau 2 chu kỳ bán rã.' },
  ];
  const reconciled = reconcileExtractedStimuli({
    questions: sepDrafts,
    rawDocumentText: doc,
    idSeed: 'sep',
  });

  assert.equal(reconciled.stimulusGroups.length, 2);
  assert.equal(reconciled.questions[2].hasSharedStimulus, false);
  assert.equal(reconciled.questions[2].stimulusGroupId, undefined);
  assert.deepEqual(reconciled.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2']);
  assert.deepEqual(reconciled.stimulusGroups[1].linkedQuestionIds, ['q4', 'q5']);
});

// ---------------------------------------------------------------------------
// Test 10: Question with its own individual image unrelated to shared stimulus
// ---------------------------------------------------------------------------
test('TC10: Question with its own individual image keeps individual media distinct from shared stimulus', () => {
  const group: SharedStimulusGroup = {
    id: 'sg_1',
    title: 'Dữ kiện nhóm 1',
    content: 'Đoạn dữ kiện chung cho câu 1 và câu 2.',
    images: ['https://cdn.example.com/shared_diagram.png'],
    linkedQuestionIds: ['q1', 'q2'],
  };

  const q1 = makeQuestion('q1', 'Câu 1. Câu hỏi không có hình riêng.', { stimulusGroupId: 'sg_1' });
  const q2 = makeQuestion('q2', 'Câu 2. Câu hỏi có hình mạch riêng.', {
    stimulusGroupId: 'sg_1',
    diagrams: [
      {
        id: 'indiv_1',
        sourceType: 'uploaded_image',
        imageUrl: 'https://cdn.example.com/q2_circuit.png',
        status: 'rendered',
      },
    ],
    images: ['https://cdn.example.com/q2_circuit.png'],
  });
  const q3 = makeQuestion('q3', 'Câu 3. Câu hỏi độc lập có hình riêng.', {
    diagrams: [
      {
        id: 'indiv_2',
        sourceType: 'uploaded_image',
        imageUrl: 'https://cdn.example.com/q3_graph.png',
        status: 'rendered',
      },
    ],
  });

  const synced = syncQuestionsAndStimulusGroups([group], [q1, q2, q3]);
  assert.equal(synced.questions[0].hasSharedStimulus, true);
  assert.equal(synced.questions[0].hasIndividualMedia, false);
  assert.equal(synced.questions[1].hasSharedStimulus, true);
  assert.equal(synced.questions[1].hasIndividualMedia, true);
  assert.equal(synced.questions[2].hasSharedStimulus, false);
  assert.equal(synced.questions[2].hasIndividualMedia, true);
  // Shared group images untouched by individual question diagrams
  assert.deepEqual(synced.stimulusGroups[0].images, ['https://cdn.example.com/shared_diagram.png']);
});

// ---------------------------------------------------------------------------
// Test 11: Cross-page explicit reference such as "Từ đồ thị ở Hình 2..."
// ---------------------------------------------------------------------------
test('TC11: Cross-page explicit figure reference ("Từ đồ thị ở Hình 2...") links figure to later-page question', () => {
  const doc = [
    '=== PAGE 1 ===',
    'Hình 2. Đồ thị biểu diễn mối liên hệ giữa áp suất p và thể tích V của một khối khí lí tưởng.',
    'Khối khí biến đổi qua chu trình khép kín ABCDA gồm hai quá trình đẳng nhiệt và hai quá trình đẳng tích.',
    'Câu 1. Xác định nhiệt độ tại trạng thái A.',
    'A. 300 K  B. 400 K  C. 500 K  D. 600 K',
    '=== PAGE 2 ===',
    'Câu 2. Từ đồ thị ở Hình 2, tính công mà khí thực hiện trong cả chu trình.',
    'A. 100 J  B. 200 J  C. 300 J  D. 400 J',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.ok(res.stimulusBlocks[0].linkedQuestionNumbers.includes(2));
  assert.equal(res.questionFigureRefs[2]?.toLowerCase(), 'hình 2');
});

// ---------------------------------------------------------------------------
// Test 12: Missing or ambiguous reference flagged for teacher review
// ---------------------------------------------------------------------------
test('TC12: Ambiguous directive without explicit question numbers is flagged for teacher review', () => {
  const dir = parseSharedStimulusDirective('Sử dụng dữ kiện sau cho các câu hỏi dưới đây:');
  assert.equal(dir.matched, true);
  assert.equal(dir.isAmbiguous, true);
  assert.deepEqual(dir.questionNumbers, []);

  const doc = [
    'Sử dụng dữ kiện sau cho các câu hỏi dưới đây:',
    'Một chất điểm chuyển động thẳng biến đổi đều với gia tốc $a = 2\\text{ m/s}^2$.',
    'Câu 1. Tính vận tốc sau 5 giây.',
    'Câu 2. Tiếp tục chuyển động thêm 3 giây, tính quãng đường tổng cộng.',
    'Câu 3. Kể tên 3 loại lực cơ học cơ bản.',
  ].join('\n');

  const res = analyzeDocumentForSharedStimuli(doc);
  assert.equal(res.stimulusBlocks.length, 1);
  assert.equal(res.stimulusBlocks[0].needsReview, true, 'Ambiguous cue must be flagged for review');
  assert.ok(Boolean(res.stimulusBlocks[0].reviewReason), 'Must explain why teacher review is needed');
  assert.ok(Boolean(res.stimulusBlocks[0].sourceExcerpt), 'Must include source excerpt for teacher inspection');
  assert.ok(
    !res.stimulusBlocks[0].linkedQuestionNumbers.includes(3),
    'Unrelated Question 3 must NOT be blindly attached'
  );
});

// ---------------------------------------------------------------------------
// Test 13: Randomized question order preserves shared stimulus groups
// ---------------------------------------------------------------------------
test('TC13: Randomized question order keeps shared stimulus groups contiguous & preserves internal sequence', () => {
  const g1: SharedStimulusGroup = {
    id: 'sg_1',
    title: 'Nhóm 1',
    content: 'Dữ kiện 1',
    linkedQuestionIds: ['q1', 'q2', 'q3'],
  };
  const g2: SharedStimulusGroup = {
    id: 'sg_2',
    title: 'Nhóm 2',
    content: 'Dữ kiện 2',
    linkedQuestionIds: ['q5', 'q6'],
  };
  const questions = [
    makeQuestion('q1', 'Câu 1', { stimulusGroupId: 'sg_1' }),
    makeQuestion('q2', 'Câu 2', { stimulusGroupId: 'sg_1' }),
    makeQuestion('q3', 'Câu 3', { stimulusGroupId: 'sg_1' }),
    makeQuestion('q4', 'Câu 4 (độc lập)'),
    makeQuestion('q5', 'Câu 5', { stimulusGroupId: 'sg_2' }),
    makeQuestion('q6', 'Câu 6', { stimulusGroupId: 'sg_2' }),
    makeQuestion('q7', 'Câu 7 (độc lập)'),
  ];

  // Deterministic seeded PRNG tested across 30 shuffle permutations
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let trial = 0; trial < 30; trial++) {
    const shuffled = buildGroupAwareQuestionOrder(questions, [g1, g2], true, rng);
    assert.equal(shuffled.length, questions.length);
    const ids = shuffled.map(q => q.id);

    const i1 = ids.indexOf('q1');
    const i2 = ids.indexOf('q2');
    const i3 = ids.indexOf('q3');
    assert.equal(i2, i1 + 1, 'q2 must stay immediately after q1');
    assert.equal(i3, i2 + 1, 'q3 must stay immediately after q2');

    const i5 = ids.indexOf('q5');
    const i6 = ids.indexOf('q6');
    assert.equal(i6, i5 + 1, 'q6 must stay immediately after q5');
  }

  // Also test self-healing resolveOrderedExamQuestions on a legacy broken random order
  const healed = resolveOrderedExamQuestions(questions, [g1, g2], ['q4', 'q1', 'q7', 'q2', 'q5', 'q3', 'q6']);
  const healedIds = healed.map(q => q.id);
  assert.equal(healedIds.indexOf('q2'), healedIds.indexOf('q1') + 1);
  assert.equal(healedIds.indexOf('q3'), healedIds.indexOf('q2') + 1);
  assert.equal(healedIds.indexOf('q6'), healedIds.indexOf('q5') + 1);
});

// ---------------------------------------------------------------------------
// Test 14: Editing, splitting, merging, safe deletion, and save/reopen/republish lifecycle
// ---------------------------------------------------------------------------
test('TC14: Edit, create, link/unlink, merge, split, safe delete, and save/reopen/republish preserve data integrity', () => {
  const initialQs = [
    makeQuestion('q1', 'Câu 1 gốc', { correctAnswer: 'B', points: 0.5 }),
    makeQuestion('q2', 'Câu 2 gốc', { correctAnswer: 'C', points: 0.5 }),
    makeQuestion('q3', 'Câu 3 gốc', { correctAnswer: 'D', points: 0.5 }),
    makeQuestion('q4', 'Câu 4 gốc', { correctAnswer: 'A', points: 0.5 }),
  ];

  // 1. Create manual group linking q1, q2, q3
  const step1 = createManualStimulusGroup([], initialQs, {
    title: 'Nhóm Nhiệt học',
    content: 'Nội dung ban đầu',
    questionIdsToLink: ['q1', 'q2', 'q3'],
  });
  assert.equal(step1.stimulusGroups.length, 1);
  assert.deepEqual(step1.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2', 'q3']);

  // 2. Edit shared stimulus content — individual question text, options, correctAnswer, points MUST remain untouched
  const editedGroups = updateStimulusGroup(step1.stimulusGroups, step1.createdGroupId, {
    content: 'Nội dung đã cập nhật: $C = 180\\text{ J/K}$',
  });
  assert.equal(editedGroups[0].content, 'Nội dung đã cập nhật: $C = 180\\text{ J/K}$');
  assert.equal(step1.questions[0].questionText, 'Câu 1 gốc');
  assert.equal(step1.questions[0].correctAnswer, 'B');
  assert.equal(step1.questions[0].points, 0.5);

  // 3. Split group starting at q3 -> [q1, q2] and [q3]
  const stepSplit = splitStimulusGroup(editedGroups, step1.questions, step1.createdGroupId, 'q3');
  assert.equal(stepSplit.stimulusGroups.length, 2);
  assert.deepEqual(stepSplit.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2']);
  assert.deepEqual(stepSplit.stimulusGroups[1].linkedQuestionIds, ['q3']);

  // 4. Link q4 into split group -> [q3, q4]
  const stepLink = linkQuestionToGroup(
    stepSplit.stimulusGroups,
    stepSplit.questions,
    'q4',
    stepSplit.newGroupId!
  );
  assert.deepEqual(stepLink.stimulusGroups[1].linkedQuestionIds, ['q3', 'q4']);

  // 5. Merge split group back into first group -> [q1, q2, q3, q4]
  const stepMerge = mergeStimulusGroups(
    stepLink.stimulusGroups,
    stepLink.questions,
    stepSplit.newGroupId!,
    step1.createdGroupId
  );
  assert.equal(stepMerge.stimulusGroups.length, 1);
  assert.deepEqual(stepMerge.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2', 'q3', 'q4']);

  // 6. Unlink q4 -> independent again
  const stepUnlink = unlinkQuestionFromGroup(stepMerge.stimulusGroups, stepMerge.questions, 'q4');
  assert.equal(stepUnlink.questions[3].hasSharedStimulus, false);
  assert.equal(stepUnlink.questions[3].stimulusGroupId, undefined);
  assert.deepEqual(stepUnlink.stimulusGroups[0].linkedQuestionIds, ['q1', 'q2', 'q3']);

  // 7. Save -> Strip Answer Keys for student snapshot -> Reopen -> Republish preserves stimulusGroups!
  const savedExam: Examination = {
    id: 'exm_test_1',
    teacherId: 'teacher_1',
    title: 'Đề kiểm tra Vật lí',
    subjectId: 'sub_physics',
    subjectName: 'Vật lí',
    classIds: ['cls_1'],
    durationMinutes: 45,
    totalQuestions: stepUnlink.questions.length,
    totalPoints: 2,
    status: 'active',
    shuffleQuestions: true,
    shuffleOptions: true,
    allowNavigation: true,
    questions: stepUnlink.questions,
    stimulusGroups: stepUnlink.stimulusGroups,
    submissionsCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const studentSnapshot = stripAnswerKeysFromExamination(savedExam);
  const reopenedExam: Examination = JSON.parse(JSON.stringify(studentSnapshot));
  assert.equal(reopenedExam.stimulusGroups?.length, 1);
  assert.deepEqual(reopenedExam.stimulusGroups?.[0].linkedQuestionIds, ['q1', 'q2', 'q3']);
  assert.equal(reopenedExam.questions[0].stimulusGroupId, step1.createdGroupId);
  assert.equal(reopenedExam.questions[0].correctAnswer, undefined, 'Answer keys stripped for student view');

  // 8. Safe Delete Group: deletes group ONLY, keeps ALL 4 questions intact as independent!
  const stepSafeDel = deleteStimulusGroupKeepQuestions(
    stepUnlink.stimulusGroups,
    stepUnlink.questions,
    step1.createdGroupId
  );
  assert.equal(stepSafeDel.stimulusGroups.length, 0);
  assert.equal(stepSafeDel.questions.length, 4, 'Safe deletion MUST NEVER delete any questions');
  assert.ok(stepSafeDel.questions.every(q => q.hasSharedStimulus === false && !q.stimulusGroupId));
});

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
