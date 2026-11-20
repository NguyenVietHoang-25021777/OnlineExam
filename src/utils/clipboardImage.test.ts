import assert from 'node:assert/strict';
import {
  createPasteDeduplicator,
  detectImageMagicBytes,
  extractClipboardImageFiles,
  generateSafeClipboardImageName,
  isSafeImageUrl,
  MAX_QUESTION_IMAGE_BYTES,
  normalizeClipboardImageFile,
  normalizeImageMimeType,
  validateImageBuffer,
  validateImageFile,
} from './clipboardImage';
import {
  ensureFourStatements,
  validateExaminationForPublish,
} from './examStandard';
import { Examination, Question, QuestionDiagram } from '../types';

// Minimal valid binary headers (16 bytes each)
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
]);

const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

const GIF_BYTES = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
  0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff,
]);

const SPOOFED_HTML_BYTES = new TextEncoder().encode(
  '<!DOCTYPE html><script>alert("xss")</script>'
);

function makeFakeClipboardItem(file: File | null, type: string, kind: 'file' | 'string' = 'file') {
  return {
    kind,
    type,
    getAsFile: () => file,
    getAsString: () => {},
    webkitGetAsEntry: () => null,
  } as unknown as DataTransferItem;
}

function makeFakeClipboardData(opts: {
  items?: DataTransferItem[];
  files?: File[];
  plainText?: string;
}) {
  const items = opts.items ?? [];
  const files = opts.files ?? [];
  const itemList = Object.assign([...items], {
    item: (idx: number) => items[idx] ?? null,
  }) as unknown as DataTransferItemList;
  const fileList = Object.assign([...files], {
    item: (idx: number) => files[idx] ?? null,
  }) as unknown as FileList;

  return {
    items: itemList,
    files: fileList,
    getData: (format: string) => (format === 'text/plain' ? opts.plainText ?? '' : ''),
  };
}

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  await test('detectImageMagicBytes recognizes PNG, JPEG, WebP, GIF and rejects spoofed HTML', () => {
    assert.deepEqual(detectImageMagicBytes(PNG_BYTES), { mimeType: 'image/png', ext: 'png' });
    assert.deepEqual(detectImageMagicBytes(JPEG_BYTES), { mimeType: 'image/jpeg', ext: 'jpg' });
    assert.deepEqual(detectImageMagicBytes(WEBP_BYTES), { mimeType: 'image/webp', ext: 'webp' });
    assert.deepEqual(detectImageMagicBytes(GIF_BYTES), { mimeType: 'image/gif', ext: 'gif' });
    assert.equal(detectImageMagicBytes(SPOOFED_HTML_BYTES), null);
    assert.equal(detectImageMagicBytes(new Uint8Array([0x01, 0x02])), null);
  });

  await test('normalizeImageMimeType normalizes legacy aliases and strips charset params', () => {
    assert.equal(normalizeImageMimeType('image/jpg'), 'image/jpeg');
    assert.equal(normalizeImageMimeType('image/pjpeg'), 'image/jpeg');
    assert.equal(normalizeImageMimeType('image/x-png; charset=binary'), 'image/png');
    assert.equal(normalizeImageMimeType('IMAGE/WEBP'), 'image/webp');
  });

  await test('validateImageBuffer enforces magic bytes, MIME consistency, and 10MB cap', () => {
    assert.equal(validateImageBuffer(PNG_BYTES, 'image/png').valid, true);
    assert.equal(validateImageBuffer(JPEG_BYTES, 'image/jpeg').valid, true);
    assert.equal(validateImageBuffer(WEBP_BYTES, 'image/webp').valid, true);

    // Spoofed HTML claiming to be PNG
    const spoofed = validateImageBuffer(SPOOFED_HTML_BYTES, 'image/png');
    assert.equal(spoofed.valid, false);

    // MIME mismatch: PNG bytes claiming to be JPEG
    const mismatch = validateImageBuffer(PNG_BYTES, 'image/jpeg');
    assert.equal(mismatch.valid, false);

    // Oversized image (> 10 MB)
    const oversized = validateImageBuffer(PNG_BYTES, 'image/png', { maxBytes: 8 });
    assert.equal(oversized.valid, false);
    assert.equal(MAX_QUESTION_IMAGE_BYTES, 10 * 1024 * 1024);
  });

  await test('validateImageFile checks File blobs including safe vs unsafe SVG rejection', async () => {
    const validPngFile = new File([PNG_BYTES], 'screenshot.png', { type: 'image/png' });
    const resPng = await validateImageFile(validPngFile);
    assert.equal(resPng.valid, true);
    assert.equal(resPng.detectedExt, 'png');

    const fakePngFile = new File([SPOOFED_HTML_BYTES], 'diagram.png', { type: 'image/png' });
    const resFake = await validateImageFile(fakePngFile);
    assert.equal(resFake.valid, false);

    // Safe SVG accepted only when allowSvg: true
    const safeSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>'],
      'vector.svg',
      { type: 'image/svg+xml' }
    );
    assert.equal((await validateImageFile(safeSvg, { allowSvg: false })).valid, false);
    assert.equal((await validateImageFile(safeSvg, { allowSvg: true })).valid, true);

    // Unsafe SVGs with <script>, onload=, javascript:, or <foreignObject> rejected
    const xssSvgs = [
      '<svg><script>alert(1)</script></svg>',
      '<svg onload="alert(1)"></svg>',
      '<svg><a href="javascript:alert(1)">x</a></svg>',
      '<svg><foreignObject><div>x</div></foreignObject></svg>',
    ];
    for (const payload of xssSvgs) {
      const f = new File([payload], 'evil.svg', { type: 'image/svg+xml' });
      assert.equal((await validateImageFile(f, { allowSvg: true })).valid, false);
    }
  });

  await test('generateSafeClipboardImageName and normalizeClipboardImageFile produce safe ASCII filenames', () => {
    const name = generateSafeClipboardImageName('png');
    assert.match(name, /^clipboard-image-\d+-[a-z0-9-]+\.png$/i);

    const generic = new File([PNG_BYTES], 'image.png', { type: 'image/png' });
    const normalizedGeneric = normalizeClipboardImageFile(generic, 'image/png', 'png');
    assert.notEqual(normalizedGeneric.name, 'image.png');
    assert.match(normalizedGeneric.name, /^clipboard-image-.*\.png$/);

    const traversal = new File([JPEG_BYTES], '../../../etc/passwd.jpg', { type: 'image/jpeg' });
    const normalizedTraversal = normalizeClipboardImageFile(traversal, 'image/jpeg', 'jpg');
    assert.equal(normalizedTraversal.name.includes('..'), false);
    assert.equal(normalizedTraversal.name.includes('/'), false);
  });

  await test('extractClipboardImageFiles handles screenshot-only paste (PNG/JPEG/WebP)', () => {
    const pngFile = new File([PNG_BYTES], 'image.png', { type: 'image/png' });
    const webpFile = new File([WEBP_BYTES], 'graph.webp', { type: 'image/webp' });
    const data = makeFakeClipboardData({
      items: [
        makeFakeClipboardItem(pngFile, 'image/png'),
        makeFakeClipboardItem(webpFile, 'image/webp'),
      ],
      plainText: '',
    });

    const extracted = extractClipboardImageFiles(data);
    assert.equal(extracted.imageFiles.length, 2);
    assert.equal(extracted.hasPlainText, false);
    assert.equal(extracted.shouldPreventDefault, true);
    assert.equal(extracted.rejectedErrors.length, 0);
  });

  await test('extractClipboardImageFiles never intercepts plain-text-only paste', () => {
    const data = makeFakeClipboardData({
      items: [makeFakeClipboardItem(null, 'text/plain', 'string')],
      plainText: 'Cho hàm số $y = x^2 - 2x + 1$',
    });

    const extracted = extractClipboardImageFiles(data);
    assert.equal(extracted.imageFiles.length, 0);
    assert.equal(extracted.hasPlainText, true);
    assert.equal(extracted.shouldPreventDefault, false);
  });

  await test('extractClipboardImageFiles preserves text paste on mixed text + image clipboard', () => {
    const jpegFile = new File([JPEG_BYTES], 'circuit.jpg', { type: 'image/jpeg' });
    const data = makeFakeClipboardData({
      items: [
        makeFakeClipboardItem(null, 'text/plain', 'string'),
        makeFakeClipboardItem(jpegFile, 'image/jpeg', 'file'),
      ],
      plainText: 'Mạch điện như hình vẽ:',
    });

    const extracted = extractClipboardImageFiles(data);
    assert.equal(extracted.imageFiles.length, 1);
    assert.equal(extracted.hasPlainText, true);
    assert.equal(extracted.shouldPreventDefault, false);
  });

  await test('extractClipboardImageFiles falls back to clipboardData.files and rejects unsupported image MIME', () => {
    const pngFile = new File([PNG_BYTES], 'fallback.png', { type: 'image/png' });
    const tiffFile = new File([new Uint8Array(16)], 'scan.tiff', { type: 'image/tiff' });
    const data = makeFakeClipboardData({
      items: [],
      files: [pngFile, tiffFile],
    });

    const extracted = extractClipboardImageFiles(data);
    assert.equal(extracted.imageFiles.length, 1);
    assert.equal(extracted.rejectedErrors.length, 1);
  });

  await test('createPasteDeduplicator suppresses rapid duplicate paste and allows distinct pastes', () => {
    const dedup = createPasteDeduplicator(1000);
    const f1 = { size: 12345, type: 'image/png' };
    const f2 = { size: 54321, type: 'image/jpeg' };

    assert.equal(dedup.isDuplicate([f1]), false);
    assert.equal(dedup.isDuplicate([f1]), true);
    assert.equal(dedup.isDuplicate([f2]), false);
    dedup.reset();
    assert.equal(dedup.isDuplicate([f2]), false);
  });

  await test('isSafeImageUrl blocks XSS and traversal URLs while permitting storage & data image URLs', () => {
    assert.equal(isSafeImageUrl('/api/storage/download/qimg_1?path=question-images%2Fu1%2Fqimg_1.png'), true);
    assert.equal(isSafeImageUrl('/uploads/question-images/qimg_1.png'), true);
    assert.equal(isSafeImageUrl('https://example.supabase.co/storage/v1/object/sign/bucket/a.png'), true);
    assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
    assert.equal(isSafeImageUrl('blob:https://smartexam.edu/1234'), true);

    assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
    assert.equal(isSafeImageUrl('/uploads/../etc/passwd'), false);
    assert.equal(isSafeImageUrl(''), false);
  });

  await test('ensureFourStatements preserves diagrams on True/False statements and exam validation permits image-only questions/options', () => {
    const optDiag: QuestionDiagram = {
      id: 'diag_opt_a',
      sourceType: 'uploaded_image',
      imageUrl: '/api/storage/download/qimg_opt?path=question-images%2Ft1%2Fqimg_opt.png',
      storagePath: 'question-images/t1/qimg_opt.png',
      status: 'rendered',
      displaySize: 'md',
    };

    const tfOpts = ensureFourStatements(
      [
        { id: 'a', label: 'a', text: '', content: '', isCorrect: true, diagrams: [optDiag] },
        { id: 'b', label: 'b', text: 'Mệnh đề b', content: 'Mệnh đề b', isCorrect: false },
        { id: 'c', label: 'c', text: 'Mệnh đề c', content: 'Mệnh đề c', isCorrect: true },
        { id: 'd', label: 'd', text: 'Mệnh đề d', content: 'Mệnh đề d', isCorrect: false },
      ],
      { a: true, b: false, c: true, d: false }
    );

    assert.equal(tfOpts[0].diagrams?.length, 1);
    assert.equal(tfOpts[0].diagrams?.[0].storagePath, 'question-images/t1/qimg_opt.png');

    // Multiple images on question stem + option image on MCQ + image-only TF statement
    const stemDiag1: QuestionDiagram = {
      id: 'diag_stem_1',
      sourceType: 'uploaded_image',
      imageUrl: '/uploads/question-images/qimg_1.png',
      status: 'rendered',
      displaySize: 'lg',
    };
    const stemDiag2: QuestionDiagram = {
      id: 'diag_stem_2',
      sourceType: 'uploaded_image',
      imageUrl: '/uploads/question-images/qimg_2.png',
      status: 'rendered',
      displaySize: 'sm',
    };

    const mcqWithImages: Question = {
      id: 'q1',
      questionText: '', // image-only screenshot stem
      subjectId: 'phy',
      subjectName: 'Vật lý',
      questionType: 'single_choice',
      sectionId: 'part_1_mcq',
      difficulty: 'medium',
      points: 0.25,
      diagrams: [stemDiag1, stemDiag2],
      images: [stemDiag1.imageUrl!, stemDiag2.imageUrl!],
      options: [
        { id: 'A', label: 'A', text: '', isCorrect: true, diagrams: [optDiag] },
        { id: 'B', label: 'B', text: 'Đáp án B', isCorrect: false },
        { id: 'C', label: 'C', text: 'Đáp án C', isCorrect: false },
        { id: 'D', label: 'D', text: 'Đáp án D', isCorrect: false },
      ],
      correctAnswer: 'A',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const exam: Partial<Examination> = {
      examTemplateType: 'custom',
      questions: [mcqWithImages],
    };

    const validation = validateExaminationForPublish(exam);
    assert.equal(validation.valid, true, `Expected valid exam, got issues: ${JSON.stringify(validation.issues)}`);

    // Verify empty question with neither text nor image is still rejected
    const emptyExamValidation = validateExaminationForPublish({
      examTemplateType: 'custom',
      questions: [{ ...mcqWithImages, id: 'q_empty', questionText: '', diagrams: [], images: [] }],
    });
    assert.equal(emptyExamValidation.valid, false);
  });

  console.log(`\nAll ${passed} clipboard image & persistence tests passed!`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
