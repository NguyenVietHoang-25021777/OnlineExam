/**
 * Shared clipboard image extraction, binary magic-byte verification,
 * safe filename generation, URL safety checks, and duplicate-paste suppression.
 *
 * Compatible with both browser (React UI) and Node.js (Express / Vercel API).
 */

export const SUPPORTED_CLIPBOARD_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const SUPPORTED_QUESTION_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export type SupportedClipboardImageMime =
  (typeof SUPPORTED_CLIPBOARD_IMAGE_MIME_TYPES)[number];

export type SupportedQuestionImageMime =
  (typeof SUPPORTED_QUESTION_IMAGE_MIME_TYPES)[number];

export const MAX_QUESTION_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface DetectedImageSignature {
  mimeType: SupportedQuestionImageMime;
  ext: 'png' | 'jpg' | 'webp' | 'gif';
}

export interface ImageValidationResult {
  valid: boolean;
  detectedMimeType?: SupportedQuestionImageMime | 'image/svg+xml';
  detectedExt?: 'png' | 'jpg' | 'webp' | 'gif' | 'svg';
  error?: string;
}

export interface ClipboardExtractionResult {
  imageFiles: File[];
  hasPlainText: boolean;
  plainText: string;
  rejectedErrors: string[];
  /**
   * True when the paste event contains only image data (no plain text),
   * so default input insertion should be prevented.
   * When both text and image are present, returns false so normal text pasting is preserved.
   */
  shouldPreventDefault: boolean;
}

const MIME_TO_EXT: Record<string, 'png' | 'jpg' | 'webp' | 'gif' | 'svg'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

export function normalizeImageMimeType(rawMime?: string): string {
  const cleaned = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (cleaned === 'image/jpg' || cleaned === 'image/pjpeg') return 'image/jpeg';
  if (cleaned === 'image/x-png') return 'image/png';
  return cleaned;
}

/**
 * Inspects binary header magic bytes to determine the true raster image format.
 * Never trusts file extensions or client-supplied Content-Type headers alone.
 */
export function detectImageMagicBytes(
  bytes: Uint8Array
): DetectedImageSignature | null {
  if (!bytes || bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: 'gif' };
  }

  return null;
}

/**
 * Validates raw binary image bytes against size limits, magic-byte signatures,
 * and optional declared MIME type. Shared between frontend and backend routes.
 */
export function validateImageBuffer(
  bytes: Uint8Array,
  declaredMimeType?: string,
  options?: {
    allowGif?: boolean;
    maxBytes?: number;
  }
): ImageValidationResult {
  const maxBytes = options?.maxBytes ?? MAX_QUESTION_IMAGE_BYTES;
  const allowGif = options?.allowGif ?? true;

  if (!bytes || bytes.length === 0) {
    return {
      valid: false,
      error: 'Tệp hình ảnh rỗng hoặc không đọc được dữ liệu.',
    };
  }

  if (bytes.length > maxBytes) {
    const sizeMb = (bytes.length / (1024 * 1024)).toFixed(1);
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `Dung lượng ảnh (${sizeMb}MB) vượt quá giới hạn tối đa ${maxMb}MB.`,
    };
  }

  const detected = detectImageMagicBytes(bytes);
  if (!detected) {
    return {
      valid: false,
      error:
        'Nội dung tệp không phải hình ảnh hợp lệ (hỗ trợ PNG, JPEG, WebP).',
    };
  }

  if (detected.mimeType === 'image/gif' && !allowGif) {
    return {
      valid: false,
      error: 'Định dạng GIF không được hỗ trợ cho thao tác này. Vui lòng dùng PNG, JPEG hoặc WebP.',
    };
  }

  const normalizedDeclared = normalizeImageMimeType(declaredMimeType);
  if (
    normalizedDeclared &&
    normalizedDeclared !== 'application/octet-stream' &&
    normalizedDeclared !== detected.mimeType
  ) {
    return {
      valid: false,
      error: `Định dạng khai báo (${normalizedDeclared}) không khớp với dữ liệu ảnh thực tế (${detected.mimeType}).`,
    };
  }

  return {
    valid: true,
    detectedMimeType: detected.mimeType,
    detectedExt: detected.ext,
  };
}

/**
 * Generates a safe, sanitized ASCII filename for clipboard or uploaded images.
 */
export function generateSafeClipboardImageName(
  ext: string = 'png',
  prefix: string = 'clipboard-image'
): string {
  const safeExt = (ext || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'clipboard-image';
  const stamp = Date.now();
  const rand =
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${safePrefix}-${stamp}-${rand}.${safeExt}`;
}

function hasUnsafeSvgMarkup(svgText: string): boolean {
  return (
    /<script[\s>/]/i.test(svgText) ||
    /<foreignObject[\s>/]/i.test(svgText) ||
    /<(?:iframe|object|embed)[\s>/]/i.test(svgText) ||
    /\bon[a-z]+\s*=/i.test(svgText) ||
    /(?:javascript|vbscript):/i.test(svgText) ||
    /data\s*:\s*text\/html/i.test(svgText)
  );
}

function decodeBase64Utf8(b64: string): string | null {
  try {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(b64, 'base64').toString('utf8');
    }
    if (typeof atob === 'function') {
      return atob(b64);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates a browser File/Blob image using both MIME type and binary magic bytes.
 */
export async function validateImageFile(
  file: File | Blob,
  options?: {
    allowSvg?: boolean;
    allowGif?: boolean;
    maxBytes?: number;
  }
): Promise<ImageValidationResult> {
  const maxBytes = options?.maxBytes ?? MAX_QUESTION_IMAGE_BYTES;
  const allowSvg = options?.allowSvg ?? false;
  const allowGif = options?.allowGif ?? true;

  if (!file || file.size === 0) {
    return {
      valid: false,
      error: 'Tệp hình ảnh rỗng hoặc không hợp lệ.',
    };
  }

  if (file.size > maxBytes) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `Dung lượng ảnh (${sizeMb}MB) vượt quá giới hạn tối đa ${maxMb}MB.`,
    };
  }

  const normalizedMime = normalizeImageMimeType(file.type);
  const fileName = 'name' in file && typeof file.name === 'string' ? file.name : '';
  const extFromName = (fileName.split('.').pop() || '').toLowerCase();

  // Explicit SVG support ONLY when opted in (e.g. file picker for vector diagrams, never clipboard raster paste)
  if (allowSvg && (normalizedMime === 'image/svg+xml' || extFromName === 'svg')) {
    const fullSvgText = await file.text();
    if (!/<svg[\s>]/i.test(fullSvgText) || hasUnsafeSvgMarkup(fullSvgText)) {
      return {
        valid: false,
        error: 'Tệp SVG không hợp lệ hoặc chứa mã không an toàn.',
      };
    }
    return {
      valid: true,
      detectedMimeType: 'image/svg+xml',
      detectedExt: 'svg',
    };
  }

  // Read first 16 bytes for magic-byte inspection
  const headerSlice = file.slice(0, 16);
  const buffer = await headerSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  return validateImageBuffer(bytes, normalizedMime || undefined, {
    allowGif,
    maxBytes,
  });
}

/**
 * Normalizes a clipboard Blob/File into a clean File instance with a safe filename and MIME type.
 */
export function normalizeClipboardImageFile(
  rawFile: File | Blob,
  detectedMime?: string,
  detectedExt?: string
): File {
  const mime = normalizeImageMimeType(detectedMime || rawFile.type) || 'image/png';
  const ext = detectedExt || MIME_TO_EXT[mime] || 'png';
  const rawName = 'name' in rawFile && typeof rawFile.name === 'string' ? rawFile.name.trim() : '';

  // Many browsers name clipboard screenshots generically ("image.png") or leave name empty.
  const isGenericOrUnsafe =
    !rawName ||
    /^image\.(png|jpe?g|webp)$/i.test(rawName) ||
    /[^a-zA-Z0-9._-]/.test(rawName);

  const safeName = isGenericOrUnsafe
    ? generateSafeClipboardImageName(ext)
    : rawName.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (typeof File !== 'undefined') {
    return new File([rawFile], safeName, {
      type: mime,
      lastModified: Date.now(),
    });
  }

  // Fallback for non-DOM test runtimes where File constructor might not exist
  const fallback = rawFile as File;
  Object.defineProperty(fallback, 'name', { value: safeName, configurable: true });
  return fallback;
}

/**
 * Extracts supported image files from a paste event's ClipboardData.
 * - Uses `clipboardData.items` first (standard browser clipboard image API)
 * - Falls back to `clipboardData.files` when `items` yields no image files
 * - Never treats plain text as an image
 * - Detects mixed text + image so normal text paste is preserved
 */
export function extractClipboardImageFiles(
  clipboardData:
    | Pick<DataTransfer, 'items' | 'files' | 'getData'>
    | null
    | undefined
): ClipboardExtractionResult {
  if (!clipboardData) {
    return {
      imageFiles: [],
      hasPlainText: false,
      plainText: '',
      rejectedErrors: [],
      shouldPreventDefault: false,
    };
  }

  let plainText = '';
  try {
    plainText = clipboardData.getData('text/plain') || '';
  } catch {
    plainText = '';
  }
  const hasPlainText = plainText.trim().length > 0;

  const imageFiles: File[] = [];
  const rejectedErrors: string[] = [];

  const items = clipboardData.items;
  if (items && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || item.kind !== 'file') continue;

      const mime = normalizeImageMimeType(item.type);
      if (!mime.startsWith('image/')) continue;

      if (
        !(SUPPORTED_CLIPBOARD_IMAGE_MIME_TYPES as readonly string[]).includes(mime)
      ) {
        rejectedErrors.push(
          `Định dạng ảnh từ clipboard (${mime}) chưa được hỗ trợ. Vui lòng dùng ảnh PNG, JPEG hoặc WebP.`
        );
        continue;
      }

      const file = item.getAsFile();
      if (file) {
        imageFiles.push(normalizeClipboardImageFile(file, mime, MIME_TO_EXT[mime]));
      }
    }
  }

  // Fallback to clipboardData.files only if items yielded neither images nor image rejections
  if (
    imageFiles.length === 0 &&
    rejectedErrors.length === 0 &&
    clipboardData.files &&
    clipboardData.files.length > 0
  ) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (!file) continue;
      const mime = normalizeImageMimeType(file.type);
      if (!mime.startsWith('image/')) continue;

      if (
        !(SUPPORTED_CLIPBOARD_IMAGE_MIME_TYPES as readonly string[]).includes(mime)
      ) {
        rejectedErrors.push(
          `Định dạng ảnh từ clipboard (${mime}) chưa được hỗ trợ. Vui lòng dùng ảnh PNG, JPEG hoặc WebP.`
        );
        continue;
      }

      imageFiles.push(normalizeClipboardImageFile(file, mime, MIME_TO_EXT[mime]));
    }
  }

  return {
    imageFiles,
    hasPlainText,
    plainText,
    rejectedErrors,
    shouldPreventDefault: imageFiles.length > 0 && !hasPlainText,
  };
}

/**
 * Validates that an image URL is safe to render in an <img> tag.
 * Blocks javascript:, data:text/html, and other dangerous schemes.
 */
export function isSafeImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('/api/storage/') || trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..');
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  if (trimmed.startsWith('blob:')) {
    return true;
  }

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return true;
  }

  if (/^data:image\/svg\+xml;base64,/i.test(trimmed)) {
    const commaIdx = trimmed.indexOf(',');
    const decoded = decodeBase64Utf8(trimmed.slice(commaIdx + 1));
    if (!decoded) return false;
    return /<svg[\s>]/i.test(decoded) && !hasUnsafeSvgMarkup(decoded);
  }

  if (/^data:image\/svg\+xml;(?:utf8|charset=utf-8),/i.test(trimmed)) {
    const commaIdx = trimmed.indexOf(',');
    try {
      const decoded = decodeURIComponent(trimmed.slice(commaIdx + 1));
      return /<svg[\s>]/i.test(decoded) && !hasUnsafeSvgMarkup(decoded);
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Short-window paste deduplicator to prevent duplicate image uploads
 * if a browser fires a paste event twice or an event bubbles across containers.
 */
export function createPasteDeduplicator(windowMs: number = 900) {
  let lastFingerprint = '';
  let lastTimestamp = 0;

  return {
    isDuplicate(files: Array<Pick<File, 'size' | 'type'>>): boolean {
      const now = Date.now();
      const fingerprint = files.map((f) => `${f.type}:${f.size}`).join('|');
      if (fingerprint && fingerprint === lastFingerprint && now - lastTimestamp < windowMs) {
        return true;
      }
      lastFingerprint = fingerprint;
      lastTimestamp = now;
      return false;
    },
    reset() {
      lastFingerprint = '';
      lastTimestamp = 0;
    },
  };
}
