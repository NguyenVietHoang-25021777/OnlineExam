#!/usr/bin/env node
/**
 * SmartExam — Independent Read-Only Firestore Post-Migration Reconciliation Tool (Phase 5.5B + 5.5C)
 *
 * Directly compares LIVE Firestore source and LIVE Firestore destination against the verified
 * migration snapshot baseline via Firestore REST API v1 using Google Application Default Credentials (ADC).
 *
 * STRICT READ-ONLY & SAFETY INVARIANTS:
 * - Source and destination project/database IDs are hard-locked and non-overridable.
 * - Uses ONLY Google ADC (`gcloud auth application-default print-access-token --quiet`).
 *   - Windows: invokes `gcloud.cmd` via `ComSpec` (fallback `cmd.exe`) with fixed args, `shell` disabled.
 *   - Linux/macOS: invokes `gcloud` directly with fixed args.
 * - Never prints, logs, or writes access tokens or credentials anywhere.
 * - Never performs PATCH, PUT, DELETE, :commit, :batchWrite, :write, or any write RPC.
 *   Only allows GET on locked document collection URLs and read-only POST on `:listCollectionIds`.
 * - Never trusts migration checkpoints or manifests as proof of destination correctness.
 * - Validates snapshot baseline (SHA-256, manifest, source identity, document schema, duplicate keys,
 *   and exact 25-collection / 565-document expected inventory) BEFORE calling Firestore.
 * - Fails closed (`verdict: FAIL`, `readStatus: INCOMPLETE`): any 401/403, timeout, pagination failure,
 *   exhausted retry, duplicate ID, or partial read never yields `PASS` and never treats unread collections as empty.
 * - Report scope & privacy limit: writes only collection names, document IDs, mismatch categories, and
 *   differing field paths (never document contents, old/new field values, or access tokens). Document IDs
 *   may still contain UIDs or identifying strings, so reports are NOT claimed to be 100% PII-free and must
 *   remain local outside Git.
 */

import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// ============================================================================
// HARD-LOCKED MIGRATION IDENTITIES (IMMUTABLE)
// ============================================================================

export const LOCKED_SOURCE_PROJECT = 'noted-coast-bv4kj';
export const LOCKED_SOURCE_DATABASE = 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e';
export const LOCKED_DEST_PROJECT = 'smart-exam-84736';
export const LOCKED_DEST_DATABASE = '(default)';
export const EXPECTED_SNAPSHOT_SHA256 =
  '9F68CE9F6696EC7AA0E721462BDD11C1DC1071ABEE1C4C73DDC461F3069586EF';

export const EXPECTED_COLLECTION_COUNTS = Object.freeze({
  admins: 1,
  answer_keys: 64,
  assignments: 5,
  class_enrollments: 10,
  class_join_requests: 9,
  classes: 5,
  documents: 4,
  exam_answer_keys: 3,
  exam_attempts: 14,
  examinations: 8,
  homework_submissions: 1,
  monitoring_logs: 101,
  practice_sets: 2,
  questions: 64,
  skills: 16,
  student_topic_stats: 8,
  student_weaknesses: 2,
  students: 113,
  subjects: 8,
  teacher_applications: 5,
  teachers: 7,
  topics: 12,
  uploaded_files: 48,
  uploadedFiles: 42,
  users: 13,
});

export const EXPECTED_TOTAL_COLLECTIONS = Object.keys(EXPECTED_COLLECTION_COUNTS).length; // 25
export const EXPECTED_TOTAL_DOCUMENTS = Object.values(EXPECTED_COLLECTION_COUNTS).reduce(
  (sum, n) => sum + n,
  0
); // 565

export const DEFAULT_AUDIT_DIR = path.join(
  process.platform === 'win32' && process.env.USERPROFILE
    ? process.env.USERPROFILE
    : os.homedir(),
  'smartexam-firestore-audit'
);

export const DEFAULT_SNAPSHOT_PATH = path.join(
  DEFAULT_AUDIT_DIR,
  'firestore-source-snapshot-v1.json'
);
export const DEFAULT_MANIFEST_PATH = path.join(
  DEFAULT_AUDIT_DIR,
  'firestore-source-manifest-v1.json'
);
export const DEFAULT_REPORT_JSON_PATH = path.join(
  DEFAULT_AUDIT_DIR,
  'firestore-reconciliation-v1.json'
);
export const DEFAULT_REPORT_MD_PATH = path.join(
  DEFAULT_AUDIT_DIR,
  'firestore-reconciliation-v1.md'
);

export const ADC_TOKEN_TIMEOUT_MS = 15_000;
export const ADC_TOKEN_CACHE_TTL_MS = 40 * 60 * 1000;
export const ADC_GCLOUD_ARGS = Object.freeze([
  'auth',
  'application-default',
  'print-access-token',
  '--quiet',
]);
export const ADC_WINDOWS_CMD_ARGS = Object.freeze([
  '/d',
  '/s',
  '/c',
  'gcloud.cmd',
  ...ADC_GCLOUD_ARGS,
]);

export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RETRIES = 5;
export const DEFAULT_BACKOFF_BASE_MS = 1_000;
export const DEFAULT_BACKOFF_MAX_MS = 30_000;
export const DEFAULT_COLLECTION_PAGE_SIZE = 100;
export const DEFAULT_DOCUMENT_PAGE_SIZE = 200;
export const DEFAULT_CONCURRENCY = 4;
export const MAX_ALLOWED_CONCURRENCY = 8;
export const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
export const AUTH_ERROR_HTTP_STATUSES = new Set([401, 403]);

export const CONSISTENCY_LIMITATION_NOTE =
  'Firestore REST API v1 collection and document pagination reads live state without cross-collection snapshot isolation. If source or destination documents are modified while verification is running, point-in-time drift may appear as discrepancies.';

export const READ_ONLY_API_NOTE =
  'Firestore REST API v1 requires HTTP POST solely for the read-only AIP-136 RPC endpoint `documents:listCollectionIds`. All document reads use HTTP GET. All write methods (PATCH, PUT, DELETE) and all write endpoints (:commit, :batchWrite, :write, or any non-listCollectionIds POST) are strictly blocked before fetch.';

export const PRIVACY_SECURITY_NOTE =
  'Reports record only collection names, document IDs, mismatch types, and differing field paths—never document contents, old/new field values, question/answer text, or access tokens. However, this report is NOT guaranteed to be completely free of PII because Firestore document IDs themselves (for example in users, teachers, admins, students, or teacher_applications) may contain Firebase Auth UIDs or identifying strings; keep reports strictly local outside Git.';

export class VerificationError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {{ httpStatus?: number | null, category?: string }} [meta]
   */
  constructor(code, message, meta = {}) {
    super(`[${code}] ${message}`);
    this.name = 'VerificationError';
    this.code = code;
    this.httpStatus = meta.httpStatus ?? null;
    this.category = meta.category ?? 'VERIFICATION_ERROR';
  }
}

// ============================================================================
// UTILITY HELPERS
// ============================================================================

export function compareStableStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function sha256HexUpper(data) {
  return crypto.createHash('sha256').update(data).digest('hex').toUpperCase();
}

export function buildDocumentsPrefix(projectId, databaseId) {
  return `projects/${projectId}/databases/${databaseId}/documents/`;
}

export function buildDatabaseBaseUrl(projectId, databaseId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

export const LOCKED_SOURCE_PREFIX = buildDocumentsPrefix(
  LOCKED_SOURCE_PROJECT,
  LOCKED_SOURCE_DATABASE
);
export const LOCKED_DEST_PREFIX = buildDocumentsPrefix(
  LOCKED_DEST_PROJECT,
  LOCKED_DEST_DATABASE
);

const ALLOWED_DATABASE_BASE_URLS = new Set([
  buildDatabaseBaseUrl(LOCKED_SOURCE_PROJECT, LOCKED_SOURCE_DATABASE),
  buildDatabaseBaseUrl(LOCKED_DEST_PROJECT, LOCKED_DEST_DATABASE),
]);

/**
 * Ensures report output path is outside the Git repository root so audit reports
 * cannot accidentally pollute version-controlled files.
 */
export function assertPathOutsideRepo(targetPath, repoRoot, allowInsideRepo = false) {
  if (allowInsideRepo) return;
  const resolvedTarget = path.resolve(targetPath);
  const resolvedRepo = path.resolve(repoRoot);
  const rel = path.relative(resolvedRepo, resolvedTarget);
  const isInside = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  if (isInside) {
    throw new VerificationError(
      'REPORT_PATH_INSIDE_REPO',
      `Report path "${resolvedTarget}" must be outside the repository root "${resolvedRepo}".`
    );
  }
}

/**
 * Atomically writes UTF-8 text to disk (`.tmp` + rename).
 */
export function writeFileAtomic(targetPath, content) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`;
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

// ============================================================================
// STRICT READ-ONLY HTTP TRANSPORT GUARD
// ============================================================================

/**
 * Hard-blocks ANY HTTP write request, non-Firestore host, or unlocked project/database
 * BEFORE `fetchImpl` is ever invoked.
 *
 * Allowed strictly:
 * 1. GET https://firestore.googleapis.com/v1/projects/{lockedProject}/databases/{lockedDb}/documents/{collectionId}[?pageSize=...&pageToken=...]
 * 2. POST https://firestore.googleapis.com/v1/projects/{lockedProject}/databases/{lockedDb}/documents:listCollectionIds
 *    (Firestore REST v1 read-only RPC; body may contain ONLY pageSize / pageToken)
 */
export function assertReadOnlyRequest(urlString, init = {}) {
  const method = String(init?.method || 'GET').trim().toUpperCase();

  if (method !== 'GET' && method !== 'POST') {
    throw new VerificationError(
      'WRITE_REQUEST_FORBIDDEN',
      `Forbidden HTTP method "${method}". Verification tool is strictly read-only.`,
      { category: 'SECURITY_GUARD' }
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    throw new VerificationError(
      'INVALID_REQUEST_URL',
      'Invalid Firestore request URL.',
      { category: 'SECURITY_GUARD' }
    );
  }

  if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'firestore.googleapis.com') {
    throw new VerificationError(
      'UNTRUSTED_HOST_FORBIDDEN',
      `Refusing request to untrusted origin "${parsedUrl.origin}". Only https://firestore.googleapis.com is allowed.`,
      { category: 'SECURITY_GUARD' }
    );
  }

  const originAndPath = `${parsedUrl.origin}${parsedUrl.pathname}`;

  // Explicitly block any known Firestore write / transaction / mutation RPC suffixes
  const forbiddenRpcPattern = /:(commit|batchWrite|write|rollback|beginTransaction|partitionQuery|runQuery|runAggregationQuery|batchGet)$/i;
  if (forbiddenRpcPattern.test(parsedUrl.pathname)) {
    throw new VerificationError(
      'WRITE_REQUEST_FORBIDDEN',
      `Forbidden Firestore RPC path "${parsedUrl.pathname}".`,
      { category: 'SECURITY_GUARD' }
    );
  }

  if (method === 'POST') {
    let matchedAllowedListRpc = false;
    for (const base of ALLOWED_DATABASE_BASE_URLS) {
      if (originAndPath === `${base}:listCollectionIds`) {
        matchedAllowedListRpc = true;
        break;
      }
    }
    if (!matchedAllowedListRpc) {
      throw new VerificationError(
        'WRITE_REQUEST_FORBIDDEN',
        `HTTP POST is strictly forbidden except for locked read-only ":listCollectionIds" endpoints. Blocked: "${parsedUrl.pathname}".`,
        { category: 'SECURITY_GUARD' }
      );
    }

    // Validate POST body contains ONLY read-only pagination keys
    if (init?.body !== undefined && init?.body !== null && init?.body !== '') {
      let parsedBody;
      try {
        parsedBody = JSON.parse(String(init.body));
      } catch {
        throw new VerificationError(
          'INVALID_READ_BODY',
          'listCollectionIds request body must be valid JSON.',
          { category: 'SECURITY_GUARD' }
        );
      }
      if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
        throw new VerificationError(
          'INVALID_READ_BODY',
          'listCollectionIds request body must be a JSON object.',
          { category: 'SECURITY_GUARD' }
        );
      }
      const allowedKeys = new Set(['pageSize', 'pageToken']);
      for (const k of Object.keys(parsedBody)) {
        if (!allowedKeys.has(k)) {
          throw new VerificationError(
            'WRITE_REQUEST_FORBIDDEN',
            `Unexpected key "${k}" in listCollectionIds request body.`,
            { category: 'SECURITY_GUARD' }
          );
        }
      }
    }
    return;
  }

  // method === 'GET'
  let matchedAllowedDocCollection = false;
  for (const base of ALLOWED_DATABASE_BASE_URLS) {
    if (originAndPath.startsWith(`${base}/`) && originAndPath.length > base.length + 1) {
      const remainder = originAndPath.slice(base.length + 1);
      // Single collection segment (no write suffixes, no nested traversal)
      if (remainder && !remainder.includes('/') && !remainder.includes(':')) {
        matchedAllowedDocCollection = true;
        break;
      }
    }
  }

  if (!matchedAllowedDocCollection) {
    throw new VerificationError(
      'UNLOCKED_TARGET_FORBIDDEN',
      `Blocked GET request outside locked source/destination root collections: "${parsedUrl.pathname}".`,
      { category: 'SECURITY_GUARD' }
    );
  }
}

// ============================================================================
// GOOGLE ADC TOKEN PROVIDER (WINDOWS + LINUX/MACOS, ZERO TOKEN LEAKS)
// ============================================================================

export function createAdcTokenProvider(options = {}) {
  const {
    platform = process.platform,
    env = process.env,
    execFileImpl = execFileAsync,
    nowImpl = () => Date.now(),
    timeoutMs = ADC_TOKEN_TIMEOUT_MS,
    cacheTtlMs = ADC_TOKEN_CACHE_TTL_MS,
  } = options;

  let cachedToken = null;
  let cachedExpiresAtMs = 0;

  return async function getAccessToken() {
    const now = nowImpl();
    if (cachedToken && now < cachedExpiresAtMs) {
      return cachedToken;
    }

    const isWindows = platform === 'win32';
    const comSpec =
      (typeof env?.ComSpec === 'string' && env.ComSpec.trim()) ||
      (typeof env?.COMSPEC === 'string' && env.COMSPEC.trim()) ||
      '';
    const executable = isWindows ? comSpec || 'cmd.exe' : 'gcloud';
    const args = isWindows ? [...ADC_WINDOWS_CMD_ARGS] : [...ADC_GCLOUD_ARGS];

    let stdout;
    try {
      const result = await execFileImpl(executable, args, {
        timeout: timeoutMs,
        windowsHide: true,
      });
      stdout = result?.stdout;
    } catch (err) {
      let reason = 'execution failed';
      if (
        err &&
        typeof err === 'object' &&
        (err.killed === true || err.signal === 'SIGTERM' || err.code === 'ETIMEDOUT')
      ) {
        reason = `command timed out after ${timeoutMs}ms`;
      } else if (err && typeof err === 'object' && err.code === 'ENOENT') {
        reason = `executable "${executable}" not found (ENOENT)`;
      } else if (err && typeof err === 'object' && typeof err.code === 'number') {
        reason = `exit code ${err.code}`;
      } else if (err && typeof err === 'object' && typeof err.code === 'string') {
        reason = `error code ${err.code}`;
      }

      throw new VerificationError(
        'ADC_TOKEN_ACQUISITION_FAILED',
        `Failed to acquire Google ADC access token via gcloud (${reason}). Run "gcloud auth application-default login" first.`,
        { category: 'AUTH_ERROR' }
      );
    }

    const token = String(stdout ?? '').trim();
    if (!token || /\s/.test(token) || /[^\x21-\x7E]/.test(token)) {
      throw new VerificationError(
        'ADC_TOKEN_ACQUISITION_FAILED',
        'Google ADC returned an empty or malformed access token. Run "gcloud auth application-default login" first.',
        { category: 'AUTH_ERROR' }
      );
    }

    cachedToken = token;
    cachedExpiresAtMs = nowImpl() + cacheTtlMs;
    return cachedToken;
  };
}

// ============================================================================
// FIRESTORE REST TYPED VALUE CANONICALIZATION & FIELD-PATH DIFF ENGINE
// ============================================================================

const FIRESTORE_VALUE_KEYS = Object.freeze([
  'nullValue',
  'booleanValue',
  'integerValue',
  'doubleValue',
  'timestampValue',
  'stringValue',
  'bytesValue',
  'referenceValue',
  'geoPointValue',
  'arrayValue',
  'mapValue',
]);

/**
 * Normalizes an RFC 3339 timestamp string to canonical UTC with nanosecond precision.
 * Equivalent instants with different timezone offsets or trailing fractional zeros
 * produce the exact same canonical UTC string.
 *
 * @param {string} raw
 * @returns {string}
 */
export function canonicalizeTimestamp(raw) {
  if (typeof raw !== 'string') {
    throw new VerificationError('INVALID_TIMESTAMP_VALUE', 'timestampValue must be a string.');
  }
  const trimmed = raw.trim();
  const match =
    /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?([Zz]|([+-])(\d{2}):(\d{2}))$/.exec(
      trimmed
    );
  if (!match) {
    throw new VerificationError(
      'INVALID_TIMESTAMP_VALUE',
      `Malformed RFC 3339 timestampValue: "${trimmed}".`
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const fracRaw = match[7] || '';
  const tzRaw = match[8];
  const tzSign = match[9];
  const tzHour = match[10] ? Number(match[10]) : 0;
  const tzMin = match[11] ? Number(match[11]) : 0;

  // Validate calendar ranges explicitly
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    throw new VerificationError(
      'INVALID_TIMESTAMP_VALUE',
      `Out-of-range timestampValue components: "${trimmed}".`
    );
  }
  if (tzHour > 23 || tzMin > 59) {
    throw new VerificationError(
      'INVALID_TIMESTAMP_VALUE',
      `Out-of-range timestampValue timezone offset: "${trimmed}".`
    );
  }

  const probeDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    Number.isNaN(probeDate.getTime()) ||
    probeDate.getUTCFullYear() !== year ||
    probeDate.getUTCMonth() !== month - 1 ||
    probeDate.getUTCDate() !== day
  ) {
    throw new VerificationError(
      'INVALID_TIMESTAMP_VALUE',
      `Invalid calendar date in timestampValue: "${trimmed}".`
    );
  }

  let offsetMs = 0;
  if (tzRaw !== 'Z' && tzRaw !== 'z') {
    offsetMs = (tzHour * 60 + tzMin) * 60 * 1000;
    if (tzSign === '-') {
      offsetMs = -offsetMs;
    }
  }

  // Convert local time with offset into UTC instant (seconds precision via Date, nanos kept separately)
  const utcDate = new Date(probeDate.getTime() - offsetMs);
  const pad2 = (n) => String(n).padStart(2, '0');
  const pad4 = (n) => String(n).padStart(4, '0');

  const baseUtc =
    `${pad4(utcDate.getUTCFullYear())}-${pad2(utcDate.getUTCMonth() + 1)}-${pad2(utcDate.getUTCDate())}` +
    `T${pad2(utcDate.getUTCHours())}:${pad2(utcDate.getUTCMinutes())}:${pad2(utcDate.getUTCSeconds())}`;

  // Preserve full nanosecond precision while trimming insignificant trailing zeros
  const nanosPadded = fracRaw.padEnd(9, '0');
  const nanosTrimmed = nanosPadded.replace(/0+$/, '');

  return nanosTrimmed.length > 0 ? `${baseUtc}.${nanosTrimmed}Z` : `${baseUtc}Z`;
}

/**
 * Normalizes a Firestore integerValue to an exact canonical base-10 string via BigInt.
 * Never truncates integers larger than Number.MAX_SAFE_INTEGER.
 */
export function canonicalizeInteger(raw) {
  if (typeof raw === 'bigint') {
    return raw.toString(10);
  }
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) {
      throw new VerificationError('INVALID_INTEGER_VALUE', 'Numeric integerValue must be an integer.');
    }
    return BigInt(raw).toString(10);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) {
      throw new VerificationError(
        'INVALID_INTEGER_VALUE',
        `Malformed integerValue string: "${trimmed}".`
      );
    }
    return BigInt(trimmed).toString(10);
  }
  throw new VerificationError('INVALID_INTEGER_VALUE', 'Unsupported integerValue type.');
}

/**
 * Normalizes a Firestore doubleValue preserving NaN, Infinity, -Infinity, and numeric equality
 * (-0 normalized to 0).
 */
export function canonicalizeDouble(raw) {
  if (raw === 'NaN' || (typeof raw === 'number' && Number.isNaN(raw))) {
    return 'NaN';
  }
  if (raw === 'Infinity' || raw === '+Infinity' || raw === Infinity) {
    return 'Infinity';
  }
  if (raw === '-Infinity' || raw === -Infinity) {
    return '-Infinity';
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw === 0 ? 0 : raw;
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    const num = Number(raw.trim());
    if (Number.isNaN(num)) {
      throw new VerificationError('INVALID_DOUBLE_VALUE', `Malformed doubleValue: "${raw}".`);
    }
    if (num === Infinity) return 'Infinity';
    if (num === -Infinity) return '-Infinity';
    return num === 0 ? 0 : num;
  }
  throw new VerificationError('INVALID_DOUBLE_VALUE', 'Unsupported doubleValue type.');
}

/**
 * Normalizes a Firestore bytesValue (Base64 / Base64URL) into exact lowercase hex bytes
 * so byte-for-byte content equality is enforced regardless of padding or URL-safe alphabet.
 */
export function canonicalizeBytes(raw) {
  if (typeof raw !== 'string') {
    throw new VerificationError('INVALID_BYTES_VALUE', 'bytesValue must be a base64 string.');
  }
  const trimmed = raw.trim();
  if (trimmed === '') {
    return '';
  }
  // Convert base64url to standard base64 if needed
  let std = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(std)) {
    throw new VerificationError('INVALID_BYTES_VALUE', 'bytesValue contains invalid base64 characters.');
  }
  const mod = std.length % 4;
  if (mod === 1) {
    throw new VerificationError('INVALID_BYTES_VALUE', 'bytesValue has invalid base64 length.');
  }
  if (mod > 0) {
    std = std + '='.repeat(4 - mod);
  }
  const buf = Buffer.from(std, 'base64');
  return buf.toString('hex');
}

/**
 * Recursively canonicalizes a Firestore REST API v1 Value object while strictly preserving
 * all 11 Firestore types, falsy values, empty maps, empty arrays, array order, and sorted map keys.
 */
export function canonicalizeFirestoreValue(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw new VerificationError(
      'INVALID_FIRESTORE_VALUE',
      'Firestore REST Value must be a non-null plain object.'
    );
  }

  const presentTypes = FIRESTORE_VALUE_KEYS.filter((k) =>
    Object.prototype.hasOwnProperty.call(val, k)
  );
  if (presentTypes.length !== 1) {
    throw new VerificationError(
      'INVALID_FIRESTORE_VALUE',
      `Firestore REST Value must have exactly 1 typed value key; found ${presentTypes.length} (${presentTypes.join(', ')}).`
    );
  }

  const typeKey = presentTypes[0];
  const raw = val[typeKey];

  switch (typeKey) {
    case 'nullValue':
      return { $t: 'null' };

    case 'booleanValue':
      if (typeof raw !== 'boolean') {
        throw new VerificationError('INVALID_BOOLEAN_VALUE', 'booleanValue must be a boolean.');
      }
      return { $t: 'boolean', v: raw };

    case 'integerValue':
      return { $t: 'integer', v: canonicalizeInteger(raw) };

    case 'doubleValue':
      return { $t: 'double', v: canonicalizeDouble(raw) };

    case 'timestampValue':
      return { $t: 'timestamp', v: canonicalizeTimestamp(raw) };

    case 'stringValue':
      if (typeof raw !== 'string') {
        throw new VerificationError('INVALID_STRING_VALUE', 'stringValue must be a string.');
      }
      return { $t: 'string', v: raw };

    case 'bytesValue':
      return { $t: 'bytes', v: canonicalizeBytes(raw) };

    case 'referenceValue':
      if (typeof raw !== 'string') {
        throw new VerificationError('INVALID_REFERENCE_VALUE', 'referenceValue must be a string.');
      }
      return { $t: 'reference', v: raw };

    case 'geoPointValue': {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new VerificationError('INVALID_GEOPOINT_VALUE', 'geoPointValue must be an object.');
      }
      // Protobuf JSON omits default 0 fields in LatLng
      const lat = canonicalizeDouble(raw.latitude === undefined ? 0 : raw.latitude);
      const lng = canonicalizeDouble(raw.longitude === undefined ? 0 : raw.longitude);
      return { $t: 'geoPoint', lat, lng };
    }

    case 'arrayValue': {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new VerificationError('INVALID_ARRAY_VALUE', 'arrayValue must be an object.');
      }
      const elements = raw.values === undefined ? [] : raw.values;
      if (!Array.isArray(elements)) {
        throw new VerificationError('INVALID_ARRAY_VALUE', 'arrayValue.values must be an array.');
      }
      return {
        $t: 'array',
        v: elements.map((el) => canonicalizeFirestoreValue(el)),
      };
    }

    case 'mapValue': {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new VerificationError('INVALID_MAP_VALUE', 'mapValue must be an object.');
      }
      const fields = raw.fields === undefined ? {} : raw.fields;
      return canonicalizeFieldsMap(fields);
    }

    default:
      throw new VerificationError(
        'UNSUPPORTED_FIRESTORE_VALUE',
        `Unsupported Firestore value key: ${typeKey}`
      );
  }
}

/**
 * Canonicalizes a Firestore `fields` map (top-level document fields or `mapValue.fields`).
 * Keys are deterministically sorted; empty maps are preserved as `{ $t: 'map', v: [] }`.
 */
export function canonicalizeFieldsMap(fields) {
  if (fields === undefined || fields === null) {
    return { $t: 'map', v: [] };
  }
  if (typeof fields !== 'object' || Array.isArray(fields)) {
    throw new VerificationError('INVALID_FIELDS_MAP', 'Firestore fields must be a plain object.');
  }
  const sortedKeys = Object.keys(fields).sort(compareStableStrings);
  return {
    $t: 'map',
    v: sortedKeys.map((k) => [k, canonicalizeFirestoreValue(fields[k])]),
  };
}

/**
 * Computes deterministic SHA-256 hash over a canonical Firestore document `fields` map.
 */
export function hashCanonicalFields(canonicalFieldsMap) {
  return sha256HexUpper(Buffer.from(JSON.stringify(canonicalFieldsMap), 'utf-8'));
}

function formatFieldSegment(parentPath, key) {
  const safeIdent = /^[A-Za-z0-9_$-]+$/.test(key);
  if (!parentPath) {
    return safeIdent ? key : `["${key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
  }
  return safeIdent
    ? `${parentPath}.${key}`
    : `${parentPath}["${key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
}

/**
 * Deeply compares two canonical Firestore values and collects ONLY differing field paths
 * (never leaking values, PII, or credentials).
 */
export function diffCanonicalValues(srcVal, dstVal, currentPath, outPaths) {
  if (srcVal.$t !== dstVal.$t) {
    outPaths.push(currentPath || '<root>');
    return;
  }

  switch (srcVal.$t) {
    case 'null':
      return;

    case 'boolean':
    case 'integer':
    case 'double':
    case 'timestamp':
    case 'string':
    case 'bytes':
    case 'reference':
      if (srcVal.v !== dstVal.v) {
        outPaths.push(currentPath || '<root>');
      }
      return;

    case 'geoPoint':
      if (srcVal.lat !== dstVal.lat || srcVal.lng !== dstVal.lng) {
        outPaths.push(currentPath || '<root>');
      }
      return;

    case 'array': {
      const maxLen = Math.max(srcVal.v.length, dstVal.v.length);
      for (let i = 0; i < maxLen; i++) {
        const elPath = `${currentPath}[${i}]`;
        if (i >= srcVal.v.length || i >= dstVal.v.length) {
          outPaths.push(elPath);
        } else {
          diffCanonicalValues(srcVal.v[i], dstVal.v[i], elPath, outPaths);
        }
      }
      return;
    }

    case 'map': {
      const srcMap = new Map(srcVal.v);
      const dstMap = new Map(dstVal.v);
      const allKeys = Array.from(new Set([...srcMap.keys(), ...dstMap.keys()])).sort(
        compareStableStrings
      );
      for (const k of allKeys) {
        const nextPath = formatFieldSegment(currentPath, k);
        const inSrc = srcMap.has(k);
        const inDst = dstMap.has(k);
        if (!inSrc || !inDst) {
          outPaths.push(nextPath);
        } else {
          diffCanonicalValues(srcMap.get(k), dstMap.get(k), nextPath, outPaths);
        }
      }
      return;
    }

    default:
      outPaths.push(currentPath || '<root>');
  }
}

/**
 * Compares two raw Firestore document `fields` maps and returns canonical equality + differing paths.
 */
export function compareDocumentFields(sourceFields, destFields) {
  const srcCanon = canonicalizeFieldsMap(sourceFields);
  const dstCanon = canonicalizeFieldsMap(destFields);
  const srcHash = hashCanonicalFields(srcCanon);
  const dstHash = hashCanonicalFields(dstCanon);

  if (srcHash === dstHash) {
    return { equal: true, differingFieldPaths: [], srcHash, dstHash };
  }

  /** @type {string[]} */
  const paths = [];
  diffCanonicalValues(srcCanon, dstCanon, '', paths);
  paths.sort(compareStableStrings);

  return {
    equal: false,
    differingFieldPaths: Array.from(new Set(paths)),
    srcHash,
    dstHash,
  };
}

/**
 * Recursively scans a Firestore `fields` map for any `referenceValue` pointing to the
 * source project (`projects/noted-coast-bv4kj/...`). Returns ONLY field paths (no values).
 */
export function findSourceReferencePaths(
  fields,
  sourceProjectId = LOCKED_SOURCE_PROJECT,
  sourceDatabaseId = LOCKED_SOURCE_DATABASE
) {
  const exactSourcePrefix = buildDocumentsPrefix(sourceProjectId, sourceDatabaseId);
  const projectPrefix = `projects/${sourceProjectId}/`;
  /** @type {string[]} */
  const foundPaths = [];

  function walkValue(val, currentPath) {
    if (!val || typeof val !== 'object') return;
    if (typeof val.referenceValue === 'string') {
      if (
        val.referenceValue.startsWith(exactSourcePrefix) ||
        val.referenceValue.startsWith(projectPrefix)
      ) {
        foundPaths.push(currentPath);
      }
      return;
    }
    if (val.arrayValue && Array.isArray(val.arrayValue.values)) {
      val.arrayValue.values.forEach((el, idx) => walkValue(el, `${currentPath}[${idx}]`));
      return;
    }
    if (val.mapValue && val.mapValue.fields && typeof val.mapValue.fields === 'object') {
      const keys = Object.keys(val.mapValue.fields).sort(compareStableStrings);
      for (const k of keys) {
        walkValue(val.mapValue.fields[k], formatFieldSegment(currentPath, k));
      }
    }
  }

  if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
    const keys = Object.keys(fields).sort(compareStableStrings);
    for (const k of keys) {
      walkValue(fields[k], formatFieldSegment('', k));
    }
  }

  return foundPaths;
}

// ============================================================================
// RETRY, BACKOFF & READ-ONLY FIRESTORE REST CLIENT
// ============================================================================

export function computeBackoffMs(
  attemptIndex,
  baseMs = DEFAULT_BACKOFF_BASE_MS,
  maxMs = DEFAULT_BACKOFF_MAX_MS,
  jitterFactor = 0.25,
  retryAfterSec = null
) {
  if (typeof retryAfterSec === 'number' && Number.isFinite(retryAfterSec) && retryAfterSec > 0) {
    return Math.min(maxMs, Math.ceil(retryAfterSec * 1000));
  }
  const exp = Math.min(maxMs, baseMs * Math.pow(2, attemptIndex));
  const jitter = Math.floor(exp * jitterFactor * Math.random());
  return Math.min(maxMs, exp + jitter);
}

export function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterHeader(headers) {
  if (!headers || typeof headers.get !== 'function') return null;
  const raw = headers.get('retry-after');
  if (!raw) return null;
  const sec = Number(String(raw).trim());
  if (Number.isFinite(sec) && sec > 0) return sec;
  const asDate = Date.parse(raw);
  if (!Number.isNaN(asDate)) {
    const deltaSec = Math.ceil((asDate - Date.now()) / 1000);
    return deltaSec > 0 ? deltaSec : null;
  }
  return null;
}

/**
 * Executes a single strictly read-only Firestore REST request with AbortController timeout,
 * bounded exponential backoff retries on 429/5xx/transient network errors, and immediate
 * fail-closed error handling on 401/403 or non-retryable 4xx.
 */
export async function executeReadOnlyRequest({
  url,
  method = 'GET',
  body = undefined,
  getAccessToken,
  quotaProject = '',
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = DEFAULT_MAX_RETRIES,
  backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
  backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
}) {
  const serializedBody = body === undefined ? undefined : JSON.stringify(body);
  // Enforce strict read-only guard BEFORE acquiring token or making any HTTP call
  assertReadOnlyRequest(url, { method, body: serializedBody });

  let attempt = 0;

  while (true) {
    const token = await getAccessToken();
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };
    if (serializedBody !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (quotaProject) {
      headers['x-goog-user-project'] = quotaProject;
    }

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)),
      timeoutMs
    );

    let response;
    try {
      const fetchInit = {
        method,
        headers,
        signal: controller.signal,
      };
      if (serializedBody !== undefined) {
        fetchInit.body = serializedBody;
      }
      // Defense-in-depth re-assertion right before fetchImpl
      assertReadOnlyRequest(url, fetchInit);
      response = await fetchImpl(url, fetchInit);
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof VerificationError) {
        throw err;
      }
      const isTimeout =
        controller.signal.aborted ||
        err?.name === 'AbortError' ||
        err?.name === 'TimeoutError' ||
        /timed out/i.test(String(err?.message || ''));

      if (attempt < maxRetries) {
        const delayMs = computeBackoffMs(attempt, backoffBaseMs, backoffMaxMs);
        attempt += 1;
        await sleepImpl(delayMs);
        continue;
      }

      throw new VerificationError(
        isTimeout ? 'API_TIMEOUT' : 'API_NETWORK_ERROR',
        isTimeout
          ? `Firestore read request timed out after ${maxRetries + 1} attempt(s).`
          : `Firestore read network failure after ${maxRetries + 1} attempt(s).`,
        { category: 'API_ERROR' }
      );
    } finally {
      clearTimeout(timer);
    }

    const status = response.status;

    // Fail-closed immediately on 401/403 (NO retries, distinct AUTH_ERROR category)
    if (AUTH_ERROR_HTTP_STATUSES.has(status)) {
      throw new VerificationError(
        `HTTP_${status}_AUTH_DENIED`,
        `Firestore read denied with HTTP ${status} (authentication/permission error).`,
        { httpStatus: status, category: 'AUTH_ERROR' }
      );
    }

    // Retryable 429 or 5xx
    if (RETRYABLE_HTTP_STATUSES.has(status)) {
      if (attempt < maxRetries) {
        const retryAfterSec = status === 429 ? parseRetryAfterHeader(response.headers) : null;
        const delayMs = computeBackoffMs(
          attempt,
          backoffBaseMs,
          backoffMaxMs,
          0.25,
          retryAfterSec
        );
        attempt += 1;
        await sleepImpl(delayMs);
        continue;
      }
      throw new VerificationError(
        `HTTP_${status}_RETRIES_EXHAUSTED`,
        `Firestore read failed with HTTP ${status} after ${maxRetries + 1} attempt(s).`,
        { httpStatus: status, category: 'API_ERROR' }
      );
    }

    if (status < 200 || status >= 300) {
      throw new VerificationError(
        `HTTP_${status}_READ_ERROR`,
        `Firestore read failed with non-retryable HTTP ${status}.`,
        { httpStatus: status, category: 'API_ERROR' }
      );
    }

    let rawText = '';
    try {
      rawText = await response.text();
      return rawText.trim() ? JSON.parse(rawText) : {};
    } catch {
      throw new VerificationError(
        'API_INVALID_JSON',
        'Firestore read endpoint returned malformed JSON.',
        { httpStatus: status, category: 'API_ERROR' }
      );
    }
  }
}

/**
 * Lists ALL root collection IDs from a locked Firestore database via paginated `:listCollectionIds`.
 */
export async function listAllCollectionIds({
  projectId,
  databaseId,
  pageSize = DEFAULT_COLLECTION_PAGE_SIZE,
  getAccessToken,
  quotaProject = '',
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = DEFAULT_MAX_RETRIES,
  backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
  backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
}) {
  const baseUrl = buildDatabaseBaseUrl(projectId, databaseId);
  const url = `${baseUrl}:listCollectionIds`;
  const seenCollectionIds = new Set();
  const duplicateCollectionIds = [];
  const seenPageTokens = new Set();

  let pageToken = '';
  let pagesRead = 0;

  while (true) {
    const body = pageToken ? { pageSize, pageToken } : { pageSize };
    const data = await executeReadOnlyRequest({
      url,
      method: 'POST',
      body,
      getAccessToken,
      quotaProject,
      fetchImpl,
      sleepImpl,
      timeoutMs,
      maxRetries,
      backoffBaseMs,
      backoffMaxMs,
    });
    pagesRead += 1;

    const batchIds = Array.isArray(data?.collectionIds) ? data.collectionIds : [];
    for (const rawId of batchIds) {
      const colId = String(rawId || '').trim();
      if (!colId) {
        throw new VerificationError(
          'INVALID_COLLECTION_ID',
          `Encountered empty collection ID while listing ${projectId}/${databaseId}.`
        );
      }
      if (seenCollectionIds.has(colId)) {
        duplicateCollectionIds.push(colId);
      } else {
        seenCollectionIds.add(colId);
      }
    }

    const nextToken = typeof data?.nextPageToken === 'string' ? data.nextPageToken.trim() : '';
    if (!nextToken) {
      break;
    }
    if (seenPageTokens.has(nextToken)) {
      throw new VerificationError(
        'PAGINATION_TOKEN_LOOP',
        `Detected repeated nextPageToken while listing collections in ${projectId}/${databaseId}.`
      );
    }
    seenPageTokens.add(nextToken);
    pageToken = nextToken;
  }

  if (duplicateCollectionIds.length > 0) {
    throw new VerificationError(
      'DUPLICATE_COLLECTION_ID',
      `Duplicate collection ID(s) returned by API in ${projectId}/${databaseId}: ${duplicateCollectionIds.join(', ')}.`
    );
  }

  return {
    collectionIds: Array.from(seenCollectionIds).sort(compareStableStrings),
    pagesRead,
  };
}

/**
 * Reads ALL documents in a root collection via paginated HTTP GET until `nextPageToken` is absent.
 * Detects duplicate document IDs and validates full resource path prefixes.
 */
export async function listAllDocumentsInCollection({
  projectId,
  databaseId,
  collectionId,
  pageSize = DEFAULT_DOCUMENT_PAGE_SIZE,
  getAccessToken,
  quotaProject = '',
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = DEFAULT_MAX_RETRIES,
  backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
  backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
}) {
  const baseUrl = buildDatabaseBaseUrl(projectId, databaseId);
  const expectedPrefix = `${buildDocumentsPrefix(projectId, databaseId)}${collectionId}/`;

  /** @type {Map<string, { docId: string, fields: Record<string, any> }>} */
  const docsById = new Map();
  const duplicateDocIds = [];
  const seenPageTokens = new Set();

  let pageToken = '';
  let pagesRead = 0;

  while (true) {
    const qs = new URLSearchParams();
    qs.set('pageSize', String(pageSize));
    if (pageToken) {
      qs.set('pageToken', pageToken);
    }
    const url = `${baseUrl}/${encodeURIComponent(collectionId)}?${qs.toString()}`;

    const data = await executeReadOnlyRequest({
      url,
      method: 'GET',
      getAccessToken,
      quotaProject,
      fetchImpl,
      sleepImpl,
      timeoutMs,
      maxRetries,
      backoffBaseMs,
      backoffMaxMs,
    });
    pagesRead += 1;

    const pageDocs = Array.isArray(data?.documents) ? data.documents : [];
    for (const rawDoc of pageDocs) {
      if (!rawDoc || typeof rawDoc !== 'object' || typeof rawDoc.name !== 'string') {
        throw new VerificationError(
          'INVALID_API_DOCUMENT',
          `Collection "${collectionId}" in ${projectId}/${databaseId} returned a document without valid name.`
        );
      }
      if (!rawDoc.name.startsWith(expectedPrefix)) {
        throw new VerificationError(
          'UNEXPECTED_DOCUMENT_PREFIX',
          `Document "${rawDoc.name}" does not match expected prefix "${expectedPrefix}".`
        );
      }
      const docId = rawDoc.name.slice(expectedPrefix.length);
      if (!docId || docId.includes('/')) {
        throw new VerificationError(
          'INVALID_DOCUMENT_ID',
          `Expected root document ID in "${collectionId}", got "${docId}".`
        );
      }
      if (docsById.has(docId)) {
        duplicateDocIds.push(docId);
      } else {
        docsById.set(docId, {
          docId,
          fields: rawDoc.fields === undefined ? {} : rawDoc.fields,
        });
      }
    }

    const nextToken = typeof data?.nextPageToken === 'string' ? data.nextPageToken.trim() : '';
    if (!nextToken) {
      break;
    }
    if (seenPageTokens.has(nextToken)) {
      throw new VerificationError(
        'PAGINATION_TOKEN_LOOP',
        `Detected repeated nextPageToken while reading "${collectionId}" in ${projectId}/${databaseId}.`
      );
    }
    seenPageTokens.add(nextToken);
    pageToken = nextToken;
  }

  return {
    docsById,
    duplicateDocIds,
    pagesRead,
  };
}

/**
 * Runs async tasks with bounded concurrency to protect Spark/REST quotas.
 */
async function mapWithConcurrency(items, concurrency, workerFn) {
  const limit = Math.max(1, Math.min(MAX_ALLOWED_CONCURRENCY, concurrency));
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= items.length) return;
      results[idx] = await workerFn(items[idx], idx);
    }
  }

  const workers = [];
  for (let i = 0; i < Math.min(limit, items.length); i++) {
    workers.push(worker());
  }
  await Promise.all(workers);
  return results;
}

// ============================================================================
// SNAPSHOT BASELINE LOADING, INTEGRITY & EXPECTED INVENTORY VALIDATION
// ============================================================================

/**
 * Reads and strictly validates the local migration snapshot + manifest against the
 * confirmed expected inventory BEFORE any Firestore API call is allowed.
 *
 * Never mutates the snapshot or manifest on disk.
 */
export function loadAndValidateSnapshotBaseline({
  snapshotPath = DEFAULT_SNAPSHOT_PATH,
  manifestPath = DEFAULT_MANIFEST_PATH,
  expectedSnapshotSha256 = EXPECTED_SNAPSHOT_SHA256,
  expectedCollectionCounts = EXPECTED_COLLECTION_COUNTS,
} = {}) {
  const normalizedExpectedCounts = { ...expectedCollectionCounts };
  const expectedCollectionNames = Object.keys(normalizedExpectedCounts).sort(compareStableStrings);
  const expectedTotalCollections = expectedCollectionNames.length;
  const expectedTotalDocuments = Object.values(normalizedExpectedCounts).reduce((s, n) => s + n, 0);

  const snapshotIntegrity = {
    ok: false,
    snapshotExists: false,
    manifestExists: false,
    snapshotSha256: null,
    expectedSnapshotSha256: String(expectedSnapshotSha256 || '').trim().toUpperCase(),
    snapshotShaMatchesExpected: false,
    manifestShaMatchesSnapshot: false,
    sourceIdentityMatchesLocked: false,
    manifestIdentitiesMatchLocked: false,
    documentsStructureValid: false,
    duplicateDocumentKeys: [],
    invalidDocumentEntries: 0,
    errors: [],
  };

  const expectedInventory = {
    ok: false,
    expectedCollectionCount: expectedTotalCollections,
    actualCollectionCount: 0,
    expectedDocumentCount: expectedTotalDocuments,
    actualDocumentCount: 0,
    missingCollections: [],
    unexpectedCollections: [],
    countMismatches: [],
    errors: [],
  };

  const failReturn = () => ({
    ok: false,
    snapshotIntegrity,
    expectedInventory,
    baseline: null,
    errors: [...snapshotIntegrity.errors, ...expectedInventory.errors],
  });

  if (!fs.existsSync(snapshotPath)) {
    snapshotIntegrity.errors.push(`Snapshot file not found: ${snapshotPath}`);
    return failReturn();
  }
  snapshotIntegrity.snapshotExists = true;

  if (!fs.existsSync(manifestPath)) {
    snapshotIntegrity.errors.push(`Manifest file not found: ${manifestPath}`);
    return failReturn();
  }
  snapshotIntegrity.manifestExists = true;

  let snapshotBuf;
  try {
    snapshotBuf = fs.readFileSync(snapshotPath);
    snapshotIntegrity.snapshotSha256 = sha256HexUpper(snapshotBuf);
  } catch (err) {
    snapshotIntegrity.errors.push(
      `Failed reading snapshot file: ${err instanceof Error ? err.message : 'read error'}`
    );
    return failReturn();
  }

  if (snapshotIntegrity.expectedSnapshotSha256) {
    snapshotIntegrity.snapshotShaMatchesExpected =
      snapshotIntegrity.snapshotSha256 === snapshotIntegrity.expectedSnapshotSha256;
    if (!snapshotIntegrity.snapshotShaMatchesExpected) {
      snapshotIntegrity.errors.push(
        `Snapshot SHA-256 mismatch: expected ${snapshotIntegrity.expectedSnapshotSha256}, got ${snapshotIntegrity.snapshotSha256}.`
      );
    }
  } else {
    snapshotIntegrity.snapshotShaMatchesExpected = true;
  }

  let snapshotJson;
  let manifestJson;
  try {
    snapshotJson = JSON.parse(snapshotBuf.toString('utf-8'));
  } catch {
    snapshotIntegrity.errors.push('Snapshot JSON is invalid.');
    return failReturn();
  }
  if (!snapshotJson || typeof snapshotJson !== 'object' || Array.isArray(snapshotJson)) {
    snapshotIntegrity.errors.push('Snapshot root JSON must be a plain object.');
    return failReturn();
  }

  try {
    manifestJson = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch {
    snapshotIntegrity.errors.push('Manifest JSON is invalid.');
    return failReturn();
  }
  if (!manifestJson || typeof manifestJson !== 'object' || Array.isArray(manifestJson)) {
    snapshotIntegrity.errors.push('Manifest root JSON must be a plain object.');
    return failReturn();
  }

  // Verify manifest SHA-256 matches actual snapshot SHA-256
  const manifestShaCandidates = [
    manifestJson?.snapshotSha256,
    manifestJson?.sha256,
    manifestJson?.snapshot?.sha256,
    manifestJson?.snapshot?.sha256Hex,
    manifestJson?.checksums?.snapshotSha256,
    manifestJson?.files?.snapshot?.sha256,
  ].filter((v) => typeof v === 'string' && v.trim().length > 0);

  if (manifestShaCandidates.length === 0) {
    snapshotIntegrity.errors.push('Manifest does not record a snapshot SHA-256 checksum.');
  } else {
    const allMatch = manifestShaCandidates.every(
      (s) => s.trim().toUpperCase() === snapshotIntegrity.snapshotSha256
    );
    snapshotIntegrity.manifestShaMatchesSnapshot = allMatch;
    if (!allMatch) {
      snapshotIntegrity.errors.push(
        'Manifest SHA-256 does not match actual snapshot file SHA-256.'
      );
    }
  }

  // Verify snapshot source project & database identities (REQUIRED in snapshot)
  const snapSourceProject =
    snapshotJson?.sourceProjectId ?? snapshotJson?.source?.projectId ?? snapshotJson?.projectId;
  const snapSourceDatabase =
    snapshotJson?.sourceDatabaseId ?? snapshotJson?.source?.databaseId ?? snapshotJson?.databaseId;

  const sourceIdentityErrors = [];
  if (typeof snapSourceProject !== 'string' || snapSourceProject.trim() !== LOCKED_SOURCE_PROJECT) {
    sourceIdentityErrors.push(
      `Snapshot sourceProjectId mismatch: expected "${LOCKED_SOURCE_PROJECT}", found "${String(snapSourceProject ?? '')}".`
    );
  }
  if (
    typeof snapSourceDatabase !== 'string' ||
    snapSourceDatabase.trim() !== LOCKED_SOURCE_DATABASE
  ) {
    sourceIdentityErrors.push(
      `Snapshot sourceDatabaseId mismatch: expected "${LOCKED_SOURCE_DATABASE}", found "${String(snapSourceDatabase ?? '')}".`
    );
  }
  if (sourceIdentityErrors.length === 0) {
    snapshotIntegrity.sourceIdentityMatchesLocked = true;
  } else {
    snapshotIntegrity.errors.push(...sourceIdentityErrors);
  }

  // Verify manifest identities if present
  const manifestIdentityErrors = [];
  const checkOptionalField = (label, actual, expected) => {
    if (actual !== undefined && actual !== null && String(actual).trim() !== '') {
      if (String(actual).trim() !== expected) {
        manifestIdentityErrors.push(
          `${label} mismatch: expected "${expected}", found "${String(actual).trim()}".`
        );
      }
    }
  };
  checkOptionalField(
    'manifest.source.projectId',
    manifestJson?.source?.projectId ?? manifestJson?.sourceProjectId ?? manifestJson?.projectId,
    LOCKED_SOURCE_PROJECT
  );
  checkOptionalField(
    'manifest.source.databaseId',
    manifestJson?.source?.databaseId ??
      manifestJson?.sourceDatabaseId ??
      manifestJson?.databaseId,
    LOCKED_SOURCE_DATABASE
  );
  checkOptionalField(
    'manifest.destination.projectId',
    manifestJson?.destination?.projectId ?? manifestJson?.destProjectId,
    LOCKED_DEST_PROJECT
  );
  checkOptionalField(
    'manifest.destination.databaseId',
    manifestJson?.destination?.databaseId ?? manifestJson?.destDatabaseId,
    LOCKED_DEST_DATABASE
  );
  if (manifestIdentityErrors.length === 0) {
    snapshotIntegrity.manifestIdentitiesMatchLocked = true;
  } else {
    snapshotIntegrity.errors.push(...manifestIdentityErrors);
  }

  // Extract raw document entries — primary schema: `documents` array; also supports `collections` map/array
  /** @type {Array<{ containerCollection: string, rawDoc: any, index: number }>} */
  const rawEntries = [];
  let structureValid = true;

  if (Object.prototype.hasOwnProperty.call(snapshotJson, 'documents')) {
    if (!Array.isArray(snapshotJson.documents)) {
      structureValid = false;
      snapshotIntegrity.errors.push('Snapshot `documents` property must be a valid array.');
    } else {
      snapshotJson.documents.forEach((rawDoc, idx) => {
        rawEntries.push({ containerCollection: '', rawDoc, index: idx });
      });
    }
  } else if (
    snapshotJson?.collections &&
    typeof snapshotJson.collections === 'object' &&
    !Array.isArray(snapshotJson.collections)
  ) {
    let idx = 0;
    for (const [colName, colVal] of Object.entries(snapshotJson.collections)) {
      const docsArr = Array.isArray(colVal)
        ? colVal
        : Array.isArray(colVal?.documents)
        ? colVal.documents
        : null;
      if (!docsArr) {
        structureValid = false;
        snapshotIntegrity.errors.push(
          `Snapshot collection "${colName}" must be an array or { documents: [...] }.`
        );
        continue;
      }
      for (const rawDoc of docsArr) {
        rawEntries.push({ containerCollection: colName, rawDoc, index: idx++ });
      }
    }
  } else if (Array.isArray(snapshotJson?.collections)) {
    let idx = 0;
    for (const colEntry of snapshotJson.collections) {
      const colName = String(
        colEntry?.collection ?? colEntry?.collectionId ?? colEntry?.name ?? colEntry?.id ?? ''
      ).trim();
      const docsArr = Array.isArray(colEntry?.documents) ? colEntry.documents : null;
      if (!colName || !docsArr) {
        structureValid = false;
        snapshotIntegrity.errors.push(
          'Snapshot `collections` array contains an entry without valid collection name or documents array.'
        );
        continue;
      }
      for (const rawDoc of docsArr) {
        rawEntries.push({ containerCollection: colName, rawDoc, index: idx++ });
      }
    }
  } else {
    structureValid = false;
    snapshotIntegrity.errors.push(
      'Snapshot JSON must contain a valid `documents` array (or `collections` map/array).'
    );
  }

  /** @type {Map<string, Map<string, { docId: string, fields: Record<string, any>, canonical: any, canonicalSha256: string }>>} */
  const docsByCollection = new Map();
  const seenKeys = new Set();
  const duplicateKeys = new Set();
  let invalidDocCount = 0;

  if (structureValid) {
    for (const { containerCollection, rawDoc, index } of rawEntries) {
      if (!rawDoc || typeof rawDoc !== 'object' || Array.isArray(rawDoc)) {
        invalidDocCount += 1;
        snapshotIntegrity.errors.push(`Snapshot document at index ${index} is not a valid object.`);
        continue;
      }

      const explicitCol =
        typeof rawDoc.collection === 'string'
          ? rawDoc.collection.trim()
          : typeof rawDoc.collectionId === 'string'
          ? rawDoc.collectionId.trim()
          : containerCollection.trim();

      const explicitDocId =
        typeof rawDoc.docId === 'string'
          ? rawDoc.docId.trim()
          : typeof rawDoc.documentId === 'string'
          ? rawDoc.documentId.trim()
          : typeof rawDoc.id === 'string'
          ? rawDoc.id.trim()
          : '';

      let resolvedCol = explicitCol;
      let resolvedDocId = explicitDocId;

      if (typeof rawDoc.name === 'string' && rawDoc.name.trim()) {
        const trimmedName = rawDoc.name.trim();
        if (!trimmedName.startsWith(LOCKED_SOURCE_PREFIX)) {
          invalidDocCount += 1;
          snapshotIntegrity.errors.push(
            `Snapshot document at index ${index} has name outside locked source prefix.`
          );
          continue;
        }
        const rel = trimmedName.slice(LOCKED_SOURCE_PREFIX.length);
        const parts = rel.split('/');
        if (parts.length !== 2 || !parts[0] || !parts[1]) {
          invalidDocCount += 1;
          snapshotIntegrity.errors.push(
            `Snapshot document at index ${index} is not a valid root collection/doc path.`
          );
          continue;
        }
        if (resolvedCol && resolvedCol !== parts[0]) {
          invalidDocCount += 1;
          snapshotIntegrity.errors.push(
            `Snapshot document at index ${index} collection "${resolvedCol}" disagrees with name collection "${parts[0]}".`
          );
          continue;
        }
        if (resolvedDocId && resolvedDocId !== parts[1]) {
          invalidDocCount += 1;
          snapshotIntegrity.errors.push(
            `Snapshot document at index ${index} docId "${resolvedDocId}" disagrees with name docId "${parts[1]}".`
          );
          continue;
        }
        resolvedCol = parts[0];
        resolvedDocId = parts[1];
      }

      if (
        !resolvedCol ||
        !resolvedDocId ||
        resolvedCol.includes('/') ||
        resolvedDocId.includes('/')
      ) {
        invalidDocCount += 1;
        snapshotIntegrity.errors.push(
          `Snapshot document at index ${index} is missing valid collection or docId.`
        );
        continue;
      }

      if (
        rawDoc.fields !== undefined &&
        (rawDoc.fields === null || typeof rawDoc.fields !== 'object' || Array.isArray(rawDoc.fields))
      ) {
        invalidDocCount += 1;
        snapshotIntegrity.errors.push(
          `Snapshot document "${resolvedCol}/${resolvedDocId}" has invalid fields property.`
        );
        continue;
      }

      const docKey = `${resolvedCol}/${resolvedDocId}`;
      if (seenKeys.has(docKey)) {
        duplicateKeys.add(docKey);
        continue;
      }
      seenKeys.add(docKey);

      const fieldsObj = rawDoc.fields === undefined ? {} : rawDoc.fields;
      let canonical;
      let canonicalSha256;
      try {
        canonical = canonicalizeFieldsMap(fieldsObj);
        canonicalSha256 = hashCanonicalFields(canonical);
      } catch (err) {
        invalidDocCount += 1;
        snapshotIntegrity.errors.push(
          `Snapshot document "${docKey}" failed Firestore typed-value canonicalization: ${err instanceof Error ? err.message : 'invalid value'}`
        );
        continue;
      }

      if (!docsByCollection.has(resolvedCol)) {
        docsByCollection.set(resolvedCol, new Map());
      }
      docsByCollection.get(resolvedCol).set(resolvedDocId, {
        docId: resolvedDocId,
        fields: fieldsObj,
        canonical,
        canonicalSha256,
      });
    }
  }

  snapshotIntegrity.duplicateDocumentKeys = Array.from(duplicateKeys).sort(compareStableStrings);
  snapshotIntegrity.invalidDocumentEntries = invalidDocCount;
  if (snapshotIntegrity.duplicateDocumentKeys.length > 0) {
    snapshotIntegrity.errors.push(
      `Snapshot contains ${snapshotIntegrity.duplicateDocumentKeys.length} duplicate document key(s): ${snapshotIntegrity.duplicateDocumentKeys.slice(0, 10).join(', ')}.`
    );
  }
  snapshotIntegrity.documentsStructureValid =
    structureValid &&
    invalidDocCount === 0 &&
    snapshotIntegrity.duplicateDocumentKeys.length === 0;

  snapshotIntegrity.ok =
    snapshotIntegrity.snapshotExists &&
    snapshotIntegrity.manifestExists &&
    snapshotIntegrity.snapshotShaMatchesExpected &&
    snapshotIntegrity.manifestShaMatchesSnapshot &&
    snapshotIntegrity.sourceIdentityMatchesLocked &&
    snapshotIntegrity.manifestIdentitiesMatchLocked &&
    snapshotIntegrity.documentsStructureValid &&
    snapshotIntegrity.errors.length === 0;

  // Validate snapshot document counts against expected inventory (case-sensitive: uploaded_files != uploadedFiles)
  const actualCollectionNames = Array.from(docsByCollection.keys()).sort(compareStableStrings);
  const actualCollectionSet = new Set(actualCollectionNames);
  const expectedCollectionSet = new Set(expectedCollectionNames);

  const actualTotalDocuments = Array.from(docsByCollection.values()).reduce(
    (sum, docMap) => sum + docMap.size,
    0
  );

  expectedInventory.actualCollectionCount = actualCollectionNames.length;
  expectedInventory.actualDocumentCount = actualTotalDocuments;

  for (const expectedCol of expectedCollectionNames) {
    const expCount = normalizedExpectedCounts[expectedCol];
    if (!actualCollectionSet.has(expectedCol)) {
      if (expCount > 0) {
        expectedInventory.missingCollections.push(expectedCol);
        expectedInventory.countMismatches.push({
          collection: expectedCol,
          expectedCount: expCount,
          actualCount: 0,
        });
      }
    } else {
      const actCount = docsByCollection.get(expectedCol).size;
      if (actCount !== expCount) {
        expectedInventory.countMismatches.push({
          collection: expectedCol,
          expectedCount: expCount,
          actualCount: actCount,
        });
      }
    }
  }

  for (const actualCol of actualCollectionNames) {
    if (!expectedCollectionSet.has(actualCol)) {
      expectedInventory.unexpectedCollections.push(actualCol);
    }
  }

  if (expectedInventory.missingCollections.length > 0) {
    expectedInventory.errors.push(
      `Snapshot is missing expected collection(s): ${expectedInventory.missingCollections.join(', ')}.`
    );
  }
  if (expectedInventory.unexpectedCollections.length > 0) {
    expectedInventory.errors.push(
      `Snapshot contains unexpected collection(s) outside baseline: ${expectedInventory.unexpectedCollections.join(', ')}.`
    );
  }
  if (expectedInventory.countMismatches.length > 0) {
    expectedInventory.errors.push(
      `Snapshot collection count mismatch(es): ${expectedInventory.countMismatches
        .map((m) => `${m.collection} (expected ${m.expectedCount}, got ${m.actualCount})`)
        .join(', ')}.`
    );
  }
  if (expectedInventory.actualCollectionCount !== expectedInventory.expectedCollectionCount) {
    expectedInventory.errors.push(
      `Snapshot collection total mismatch: expected ${expectedInventory.expectedCollectionCount}, got ${expectedInventory.actualCollectionCount}.`
    );
  }
  if (expectedInventory.actualDocumentCount !== expectedInventory.expectedDocumentCount) {
    expectedInventory.errors.push(
      `Snapshot document total mismatch: expected ${expectedInventory.expectedDocumentCount}, got ${expectedInventory.actualDocumentCount}.`
    );
  }

  // Also check manifest totalDocuments/totalCollections if recorded
  const manifestTotalDocs =
    manifestJson?.totalDocuments ?? manifestJson?.totals?.documents ?? manifestJson?.documentCount;
  if (typeof manifestTotalDocs === 'number' && manifestTotalDocs !== actualTotalDocuments) {
    expectedInventory.errors.push(
      `Manifest totalDocuments (${manifestTotalDocs}) disagrees with snapshot (${actualTotalDocuments}).`
    );
  }
  const manifestTotalCols =
    manifestJson?.totalCollections ??
    manifestJson?.totals?.collections ??
    manifestJson?.collectionCount;
  if (
    typeof manifestTotalCols === 'number' &&
    manifestTotalCols !== actualCollectionNames.length
  ) {
    expectedInventory.errors.push(
      `Manifest totalCollections (${manifestTotalCols}) disagrees with snapshot (${actualCollectionNames.length}).`
    );
  }

  expectedInventory.ok =
    expectedInventory.missingCollections.length === 0 &&
    expectedInventory.unexpectedCollections.length === 0 &&
    expectedInventory.countMismatches.length === 0 &&
    expectedInventory.actualCollectionCount === expectedInventory.expectedCollectionCount &&
    expectedInventory.actualDocumentCount === expectedInventory.expectedDocumentCount &&
    expectedInventory.errors.length === 0;

  const ok = snapshotIntegrity.ok && expectedInventory.ok;

  return {
    ok,
    snapshotIntegrity,
    expectedInventory,
    baseline: ok
      ? {
          snapshotSha256: snapshotIntegrity.snapshotSha256,
          collections: expectedCollectionNames,
          docsByCollection,
          totalCollections: actualCollectionNames.length,
          totalDocuments: actualTotalDocuments,
        }
      : null,
    errors: [...snapshotIntegrity.errors, ...expectedInventory.errors],
  };
}

/**
 * Backwards-compatible wrapper used by preflight and tests.
 */
export function verifyLocalSnapshotAndManifest(options = {}) {
  const res = loadAndValidateSnapshotBaseline(options);
  return {
    ok: res.ok,
    checks: {
      ...res.snapshotIntegrity,
      identitiesMatchLocked:
        res.snapshotIntegrity.sourceIdentityMatchesLocked &&
        res.snapshotIntegrity.manifestIdentitiesMatchLocked,
      expectedInventory: res.expectedInventory,
      errors: res.errors,
    },
    baselineResult: res,
  };
}

// ============================================================================
// PREFLIGHT CHECKS
// ============================================================================

export async function runPreflight(options = {}) {
  const {
    snapshotPath = DEFAULT_SNAPSHOT_PATH,
    manifestPath = DEFAULT_MANIFEST_PATH,
    expectedSnapshotSha256 = EXPECTED_SNAPSHOT_SHA256,
    expectedCollectionCounts = EXPECTED_COLLECTION_COUNTS,
    quotaProject = '',
    fetchImpl = fetch,
    getAccessToken = createAdcTokenProvider(),
    sleepImpl = defaultSleep,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
    backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
    nodeVersion = process.versions.node,
  } = options;

  const majorNode = Number(String(nodeVersion).split('.')[0]);
  const nodeOk = Number.isInteger(majorNode) && majorNode >= 18;

  const result = {
    ok: false,
    checkedAt: new Date().toISOString(),
    identities: {
      source: {
        projectId: LOCKED_SOURCE_PROJECT,
        databaseId: LOCKED_SOURCE_DATABASE,
      },
      destination: {
        projectId: LOCKED_DEST_PROJECT,
        databaseId: LOCKED_DEST_DATABASE,
      },
      locked: true,
    },
    node: {
      version: nodeVersion,
      ok: nodeOk,
    },
    snapshotIntegrity: null,
    snapshotExpectedInventory: null,
    snapshotAndManifest: null,
    adc: {
      ok: false,
      error: null,
    },
    sourceReadAccess: {
      ok: false,
      error: null,
    },
    destinationReadAccess: {
      ok: false,
      error: null,
    },
    errors: [],
  };

  if (!nodeOk) {
    result.errors.push(`Node.js >= 18 is required; detected v${nodeVersion}.`);
  }

  const localCheck = verifyLocalSnapshotAndManifest({
    snapshotPath,
    manifestPath,
    expectedSnapshotSha256,
    expectedCollectionCounts,
  });
  result.snapshotIntegrity = localCheck.baselineResult.snapshotIntegrity;
  result.snapshotExpectedInventory = localCheck.baselineResult.expectedInventory;
  result.snapshotAndManifest = localCheck.checks;
  if (!localCheck.ok) {
    result.errors.push(...localCheck.checks.errors);
  }

  // Verify ADC acquisition without ever printing/storing the token
  try {
    const token = await getAccessToken();
    if (!token || typeof token !== 'string' || /\s/.test(token)) {
      throw new VerificationError('ADC_TOKEN_ACQUISITION_FAILED', 'ADC returned invalid token.');
    }
    result.adc.ok = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ADC acquisition failed.';
    result.adc.error = msg;
    result.errors.push(msg);
  }

  // Test live read access to BOTH source and destination databases (pageSize: 1)
  if (result.adc.ok) {
    try {
      await executeReadOnlyRequest({
        url: `${buildDatabaseBaseUrl(LOCKED_SOURCE_PROJECT, LOCKED_SOURCE_DATABASE)}:listCollectionIds`,
        method: 'POST',
        body: { pageSize: 1 },
        getAccessToken,
        quotaProject,
        fetchImpl,
        sleepImpl,
        timeoutMs,
        maxRetries,
        backoffBaseMs,
        backoffMaxMs,
      });
      result.sourceReadAccess.ok = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Source read access failed.';
      result.sourceReadAccess.error = msg;
      result.errors.push(`Source read probe failed: ${msg}`);
    }

    try {
      await executeReadOnlyRequest({
        url: `${buildDatabaseBaseUrl(LOCKED_DEST_PROJECT, LOCKED_DEST_DATABASE)}:listCollectionIds`,
        method: 'POST',
        body: { pageSize: 1 },
        getAccessToken,
        quotaProject,
        fetchImpl,
        sleepImpl,
        timeoutMs,
        maxRetries,
        backoffBaseMs,
        backoffMaxMs,
      });
      result.destinationReadAccess.ok = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Destination read access failed.';
      result.destinationReadAccess.error = msg;
      result.errors.push(`Destination read probe failed: ${msg}`);
    }
  }

  result.ok =
    result.node.ok &&
    localCheck.ok &&
    result.adc.ok &&
    result.sourceReadAccess.ok &&
    result.destinationReadAccess.ok &&
    result.errors.length === 0;

  return result;
}

// ============================================================================
// BASELINE COMPARISON ENGINE (DESTINATION VS SNAPSHOT & SOURCE VS SNAPSHOT)
// ============================================================================

export function assertExecuteConfirmations({ confirmSource, confirmDestination }) {
  if (confirmSource !== LOCKED_SOURCE_PROJECT) {
    throw new VerificationError(
      'MISSING_SOURCE_CONFIRMATION',
      `--execute requires --confirm-source ${LOCKED_SOURCE_PROJECT}; received "${confirmSource || ''}".`
    );
  }
  if (confirmDestination !== LOCKED_DEST_PROJECT) {
    throw new VerificationError(
      'MISSING_DESTINATION_CONFIRMATION',
      `--execute requires --confirm-destination ${LOCKED_DEST_PROJECT}; received "${confirmDestination || ''}".`
    );
  }
}

/**
 * Compares a single live database (`source` or `destination`) against the validated
 * snapshot baseline. Fails closed if root listing or any collection read was incomplete.
 */
export function reconcileSideAgainstBaseline({
  side,
  baseline,
  rootListSucceeded,
  liveCollectionIds,
  liveCollectionReads,
}) {
  if (!baseline || !rootListSucceeded) {
    return {
      side,
      readComplete: false,
      matchesBaseline: false,
      drifted: false,
      collectionCount: liveCollectionIds.length,
      documentCount: 0,
      matchedDocumentCount: 0,
      missingDocumentCount: 0,
      extraDocumentCount: 0,
      contentMismatchDocumentCount: 0,
      missingCollections: [],
      extraCollections: [],
      hasNewCollections: false,
      hasMissingCollections: false,
      hasNewDocuments: false,
      hasMissingDocuments: false,
      hasModifiedDocuments: false,
      collections: [],
      discrepancies: [],
      sourceReferenceWarnings: [],
      errors: [],
    };
  }

  const baselineColSet = new Set(baseline.collections);
  const liveColSet = new Set(liveCollectionIds);

  const missingCollections = baseline.collections
    .filter((c) => !liveColSet.has(c))
    .sort(compareStableStrings);
  const extraCollections = liveCollectionIds
    .filter((c) => !baselineColSet.has(c))
    .sort(compareStableStrings);

  const allCollections = Array.from(
    new Set([...baseline.collections, ...liveCollectionIds])
  ).sort(compareStableStrings);

  const collections = [];
  const discrepancies = [];
  const sourceReferenceWarnings = [];
  const errors = [];

  let readComplete = true;
  let totalLiveDocs = 0;
  let totalMatched = 0;
  let totalMissing = 0;
  let totalExtra = 0;
  let totalContentMismatch = 0;

  for (const collectionId of allCollections) {
    const baselineDocMap = baseline.docsByCollection.get(collectionId) || new Map();
    const readEntry = liveCollectionReads.get(collectionId) || {
      readOk: !liveColSet.has(collectionId), // only legitimately unread if collection doesn't exist in live list
      docsById: new Map(),
      pagesRead: 0,
      errors: [],
    };

    if (!readEntry.readOk || readEntry.errors.length > 0) {
      readComplete = false;
      errors.push(...readEntry.errors);
      collections.push({
        collection: collectionId,
        baselineCount: baselineDocMap.size,
        liveCount: null,
        matchedCount: 0,
        missingCount: 0,
        extraCount: 0,
        contentMismatchCount: 0,
        pagesRead: readEntry.pagesRead,
        status: 'INCOMPLETE',
      });
      continue;
    }

    const liveDocMap = readEntry.docsById;
    totalLiveDocs += liveDocMap.size;

    let matchedCount = 0;
    let missingCount = 0;
    let extraCount = 0;
    let contentMismatchCount = 0;
    let compareFailed = false;

    const allDocIds = Array.from(
      new Set([...baselineDocMap.keys(), ...liveDocMap.keys()])
    ).sort(compareStableStrings);

    for (const docId of allDocIds) {
      const baseDoc = baselineDocMap.get(docId);
      const liveDoc = liveDocMap.get(docId);

      if (liveDoc) {
        for (const refPath of findSourceReferencePaths(liveDoc.fields)) {
          sourceReferenceWarnings.push({
            side,
            collection: collectionId,
            documentId: docId,
            fieldPath: refPath,
          });
        }
      }

      if (baseDoc && !liveDoc) {
        missingCount += 1;
        discrepancies.push({
          collection: collectionId,
          documentId: docId,
          mismatchType: 'MISSING',
          differingFieldPaths: [],
        });
      } else if (!baseDoc && liveDoc) {
        extraCount += 1;
        discrepancies.push({
          collection: collectionId,
          documentId: docId,
          mismatchType: 'EXTRA',
          differingFieldPaths: [],
        });
      } else if (baseDoc && liveDoc) {
        try {
          const cmp = compareDocumentFields(baseDoc.fields, liveDoc.fields);
          if (cmp.equal) {
            matchedCount += 1;
          } else {
            contentMismatchCount += 1;
            discrepancies.push({
              collection: collectionId,
              documentId: docId,
              mismatchType: 'CONTENT_MISMATCH',
              differingFieldPaths: cmp.differingFieldPaths,
            });
          }
        } catch (err) {
          compareFailed = true;
          readComplete = false;
          errors.push({
            scope: `${side}:compare:${collectionId}/${docId}`,
            category: 'CANONICALIZATION_ERROR',
            code: err instanceof VerificationError ? err.code : 'COMPARE_FAILED',
            httpStatus: null,
            message: err instanceof Error ? err.message : 'Canonical comparison failed.',
          });
        }
      }
    }

    totalMatched += matchedCount;
    totalMissing += missingCount;
    totalExtra += extraCount;
    totalContentMismatch += contentMismatchCount;

    const presenceMismatch = !baselineColSet.has(collectionId) || !liveColSet.has(collectionId);
    const countMismatch = baselineDocMap.size !== liveDocMap.size;
    let colStatus = 'PASS';
    if (compareFailed) {
      colStatus = 'INCOMPLETE';
    } else if (
      presenceMismatch ||
      countMismatch ||
      missingCount > 0 ||
      extraCount > 0 ||
      contentMismatchCount > 0
    ) {
      colStatus = 'FAIL';
    }

    collections.push({
      collection: collectionId,
      baselineCount: baselineDocMap.size,
      liveCount: liveDocMap.size,
      matchedCount,
      missingCount,
      extraCount,
      contentMismatchCount,
      pagesRead: readEntry.pagesRead,
      status: colStatus,
    });
  }

  const matchesBaseline =
    readComplete &&
    missingCollections.length === 0 &&
    extraCollections.length === 0 &&
    totalMissing === 0 &&
    totalExtra === 0 &&
    totalContentMismatch === 0 &&
    totalMatched === baseline.totalDocuments &&
    totalLiveDocs === baseline.totalDocuments;

  return {
    side,
    readComplete,
    matchesBaseline,
    drifted: readComplete && !matchesBaseline,
    collectionCount: liveCollectionIds.length,
    documentCount: totalLiveDocs,
    matchedDocumentCount: totalMatched,
    missingDocumentCount: totalMissing,
    extraDocumentCount: totalExtra,
    contentMismatchDocumentCount: totalContentMismatch,
    missingCollections,
    extraCollections,
    hasNewCollections: extraCollections.length > 0,
    hasMissingCollections: missingCollections.length > 0,
    hasNewDocuments: totalExtra > 0,
    hasMissingDocuments: totalMissing > 0,
    hasModifiedDocuments: totalContentMismatch > 0,
    collections,
    discrepancies,
    sourceReferenceWarnings,
    errors,
  };
}

/**
 * Formats the reconciliation report into clean Markdown highlighting snapshot baseline,
 * destination vs snapshot, source vs snapshot (drift), and final verdict.
 * Never includes document contents, old/new field values, or access tokens.
 */
export function renderMarkdownReport(report) {
  const lines = [];
  lines.push('# SmartExam — Firestore Post-Migration Reconciliation Report (v1)');
  lines.push('');
  lines.push(`**Final Verdict:** \`${report.verdict}\`  `);
  lines.push(`**Read Status:** \`${report.readStatus}\``);
  lines.push('');
  lines.push('## 1. Overview & Snapshot Baseline');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|---|---|');
  lines.push(
    `| Source Project / Database | \`${report.source.projectId}\` / \`${report.source.databaseId}\` |`
  );
  lines.push(
    `| Destination Project / Database | \`${report.destination.projectId}\` / \`${report.destination.databaseId}\` |`
  );
  lines.push(`| Started At (UTC) | \`${report.startedAt}\` |`);
  lines.push(`| Finished At (UTC) | \`${report.finishedAt}\` |`);
  lines.push(`| Snapshot SHA-256 | \`${report.snapshotSha256 || 'N/A'}\` |`);
  lines.push(`| Snapshot Integrity | \`${report.snapshotIntegrity.ok ? 'PASS' : 'FAIL'}\` |`);
  lines.push(
    `| Snapshot Expected Inventory | \`${report.snapshotExpectedInventory.ok ? 'PASS' : 'FAIL'}\` (${report.snapshotExpectedInventory.actualCollectionCount}/${report.snapshotExpectedInventory.expectedCollectionCount} collections, ${report.snapshotExpectedInventory.actualDocumentCount}/${report.snapshotExpectedInventory.expectedDocumentCount} docs) |`
  );
  lines.push(
    `| Destination vs Snapshot | \`${report.destinationVsSnapshot.matchesBaseline ? 'MATCH' : report.destinationVsSnapshot.readComplete ? 'MISMATCH' : 'INCOMPLETE'}\` (Match: ${report.destinationVsSnapshot.matchedDocumentCount}, Missing: ${report.destinationVsSnapshot.missingDocumentCount}, Extra: ${report.destinationVsSnapshot.extraDocumentCount}, Content Mismatch: ${report.destinationVsSnapshot.contentMismatchDocumentCount}) |`
  );
  lines.push(
    `| Source vs Snapshot | \`${report.sourceVsSnapshot.matchesBaseline ? 'MATCH' : report.sourceVsSnapshot.readComplete ? 'DRIFTED' : 'INCOMPLETE'}\` (Match: ${report.sourceVsSnapshot.matchedDocumentCount}, Missing: ${report.sourceVsSnapshot.missingDocumentCount}, Extra: ${report.sourceVsSnapshot.extraDocumentCount}, Content Mismatch: ${report.sourceVsSnapshot.contentMismatchDocumentCount}) |`
  );
  lines.push(`| API / Read / Integrity Errors | ${report.summary.apiErrorCount} |`);
  lines.push(
    `| \`referenceValue\` Pointing to Source (Warnings) | ${report.summary.sourceReferenceWarningCount} |`
  );
  lines.push('');
  lines.push(`> **Consistency Limitation:** ${report.consistencyNote}`);
  lines.push('');
  lines.push(`> **Read-Only API Note:** ${report.readOnlyApiNote}`);
  lines.push('');
  lines.push(`> **Report Privacy & Security Scope:** ${report.privacyNote}`);
  lines.push('');

  lines.push('## 2. Per-Collection Breakdown (Baseline vs Source vs Destination)');
  lines.push('');
  lines.push(
    '| Collection | Snapshot Baseline | Live Source | Live Dest | Dest Match | Dest Missing | Dest Extra | Dest Mismatch | Source Drift | Status |'
  );
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---|---|');
  for (const col of report.collections) {
    lines.push(
      `| \`${col.collection}\` | ${col.baselineCount} | ${col.sourceCount ?? 'INCOMPLETE'} | ${col.destinationCount ?? 'INCOMPLETE'} | ${col.matchedCount} | ${col.missingCount} | ${col.extraCount} | ${col.contentMismatchCount} | \`${col.sourceDriftStatus}\` | **${col.status}** |`
    );
  }
  lines.push('');

  lines.push('## 3. Destination vs Snapshot Discrepancies (Field Paths Only)');
  lines.push('');
  if (report.destinationVsSnapshot.discrepancies.length === 0) {
    lines.push('No destination discrepancies against snapshot.');
  } else {
    lines.push('| Collection | Document ID | Mismatch Type | Differing Field Paths |');
    lines.push('|---|---|---|---|');
    for (const d of report.destinationVsSnapshot.discrepancies) {
      const pathsStr =
        d.differingFieldPaths.length > 0
          ? d.differingFieldPaths.map((p) => `\`${p}\``).join(', ')
          : '—';
      lines.push(`| \`${d.collection}\` | \`${d.documentId}\` | \`${d.mismatchType}\` | ${pathsStr} |`);
    }
  }
  lines.push('');

  lines.push('## 4. Source vs Snapshot Drift (Field Paths Only)');
  lines.push('');
  if (report.sourceVsSnapshot.discrepancies.length === 0) {
    lines.push('Live source matches snapshot with zero drift.');
  } else {
    lines.push('| Collection | Document ID | Drift Type | Differing Field Paths |');
    lines.push('|---|---|---|---|');
    for (const d of report.sourceVsSnapshot.discrepancies) {
      const pathsStr =
        d.differingFieldPaths.length > 0
          ? d.differingFieldPaths.map((p) => `\`${p}\``).join(', ')
          : '—';
      lines.push(`| \`${d.collection}\` | \`${d.documentId}\` | \`${d.mismatchType}\` | ${pathsStr} |`);
    }
  }
  lines.push('');

  lines.push('## 5. Source Reference Warnings (Non-Blocking Informational)');
  lines.push('');
  if (report.sourceReferenceWarnings.length === 0) {
    lines.push('No `referenceValue` fields pointing to the source project/database were found.');
  } else {
    lines.push('| Side | Collection | Document ID | Field Path |');
    lines.push('|---|---|---|---|');
    for (const w of report.sourceReferenceWarnings) {
      lines.push(`| \`${w.side}\` | \`${w.collection}\` | \`${w.documentId}\` | \`${w.fieldPath}\` |`);
    }
  }
  lines.push('');

  if (report.apiErrors.length > 0) {
    lines.push('## 6. Snapshot, API & Read Integrity Errors (Fail-Closed)');
    lines.push('');
    lines.push('| Scope | Category | Code | HTTP Status | Message |');
    lines.push('|---|---|---|---:|---|');
    for (const e of report.apiErrors) {
      lines.push(
        `| \`${e.scope}\` | \`${e.category}\` | \`${e.code}\` | ${e.httpStatus ?? '—'} | ${e.message} |`
      );
    }
    lines.push('');
  }

  return lines.join('\n') + '\n';
}

/**
 * Orchestrates full live read-only reconciliation against the verified snapshot baseline.
 *
 * Verdict Rules:
 * - `FAIL`: Snapshot invalid OR expected inventory mismatch OR any API/read/pagination/permission/timeout/duplicate error OR destination does not match snapshot.
 * - `REVIEW_REQUIRED`: Snapshot valid, reads 100% complete, destination matches snapshot 100%, but live source has drifted from snapshot.
 * - `PASS`: Snapshot valid, reads 100% complete, destination matches snapshot 100%, and live source matches snapshot 100%.
 */
export async function runReconciliation(options = {}) {
  const {
    confirmSource = '',
    confirmDestination = '',
    snapshotPath = DEFAULT_SNAPSHOT_PATH,
    manifestPath = DEFAULT_MANIFEST_PATH,
    expectedSnapshotSha256 = EXPECTED_SNAPSHOT_SHA256,
    expectedCollectionCounts = EXPECTED_COLLECTION_COUNTS,
    reportJsonPath = DEFAULT_REPORT_JSON_PATH,
    reportMdPath = DEFAULT_REPORT_MD_PATH,
    writeReports = true,
    allowReportInsideRepo = false,
    repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'),
    skipPreflight = false,
    quotaProject = '',
    concurrency = DEFAULT_CONCURRENCY,
    collectionPageSize = DEFAULT_COLLECTION_PAGE_SIZE,
    documentPageSize = DEFAULT_DOCUMENT_PAGE_SIZE,
    fetchImpl = fetch,
    getAccessToken = createAdcTokenProvider(),
    sleepImpl = defaultSleep,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
    backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
    nodeVersion = process.versions.node,
    logger = console,
  } = options;

  // 1. Validate explicit dual confirmation BEFORE any token/network/file operations
  assertExecuteConfirmations({ confirmSource, confirmDestination });

  // 2. Ensure report destinations are strictly outside repository root
  if (writeReports) {
    assertPathOutsideRepo(reportJsonPath, repoRoot, allowReportInsideRepo);
    assertPathOutsideRepo(reportMdPath, repoRoot, allowReportInsideRepo);
  }

  const startedAt = new Date().toISOString();
  const startedMs = Date.now();

  // 3. Load and strictly validate snapshot baseline + expected inventory BEFORE touching ADC or Firestore!
  const baselineResult = loadAndValidateSnapshotBaseline({
    snapshotPath,
    manifestPath,
    expectedSnapshotSha256,
    expectedCollectionCounts,
  });

  if (!baselineResult.ok) {
    const finishedAt = new Date().toISOString();
    const apiErrors = baselineResult.errors.map((msg) => ({
      scope: 'snapshot:baseline',
      category: 'SNAPSHOT_BASELINE_ERROR',
      code: 'SNAPSHOT_VALIDATION_FAILED',
      httpStatus: null,
      message: msg,
    }));
    const emptyDest = reconcileSideAgainstBaseline({
      side: 'destination',
      baseline: null,
      rootListSucceeded: false,
      liveCollectionIds: [],
      liveCollectionReads: new Map(),
    });
    const emptySrc = reconcileSideAgainstBaseline({
      side: 'source',
      baseline: null,
      rootListSucceeded: false,
      liveCollectionIds: [],
      liveCollectionReads: new Map(),
    });

    const report = {
      schemaVersion: 'firestore-reconciliation-v1',
      verdict: 'FAIL',
      status: 'FAIL',
      readStatus: 'SKIPPED_SNAPSHOT_INVALID',
      incompleteRead: true,
      startedAt,
      finishedAt,
      durationMs: Date.now() - startedMs,
      source: {
        projectId: LOCKED_SOURCE_PROJECT,
        databaseId: LOCKED_SOURCE_DATABASE,
      },
      destination: {
        projectId: LOCKED_DEST_PROJECT,
        databaseId: LOCKED_DEST_DATABASE,
      },
      snapshotSha256: baselineResult.snapshotIntegrity.snapshotSha256,
      snapshotIntegrity: baselineResult.snapshotIntegrity,
      snapshotExpectedInventory: baselineResult.expectedInventory,
      destinationVsSnapshot: emptyDest,
      sourceVsSnapshot: emptySrc,
      summary: {
        baselineCollectionCount: baselineResult.expectedInventory.expectedCollectionCount,
        baselineDocumentCount: baselineResult.expectedInventory.expectedDocumentCount,
        sourceCollectionCount: 0,
        destinationCollectionCount: 0,
        sourceDocumentCount: 0,
        destinationDocumentCount: 0,
        matchedDocumentCount: 0,
        missingDocumentCount: 0,
        extraDocumentCount: 0,
        contentMismatchDocumentCount: 0,
        missingCollectionCount: 0,
        extraCollectionCount: 0,
        sourceDriftDocumentCount: 0,
        sourceDriftCollectionCount: 0,
        apiErrorCount: apiErrors.length,
        sourceReferenceWarningCount: 0,
      },
      missingCollections: [],
      extraCollections: [],
      collections: [],
      discrepancies: [],
      sourceReferenceWarnings: [],
      apiErrors,
      consistencyNote: CONSISTENCY_LIMITATION_NOTE,
      readOnlyApiNote: READ_ONLY_API_NOTE,
      privacyNote: PRIVACY_SECURITY_NOTE,
    };

    if (writeReports) {
      writeFileAtomic(reportJsonPath, JSON.stringify(report, null, 2) + '\n');
      writeFileAtomic(reportMdPath, renderMarkdownReport(report));
    }

    return {
      ok: false,
      verdict: 'FAIL',
      status: 'FAIL',
      readStatus: 'SKIPPED_SNAPSHOT_INVALID',
      report,
      reportJsonPath: writeReports ? reportJsonPath : null,
      reportMdPath: writeReports ? reportMdPath : null,
    };
  }

  const baseline = baselineResult.baseline;

  // 4. Enforce preflight PASS before full reconciliation unless bypassed in isolated unit tests
  if (!skipPreflight) {
    const preflight = await runPreflight({
      snapshotPath,
      manifestPath,
      expectedSnapshotSha256,
      expectedCollectionCounts,
      quotaProject,
      fetchImpl,
      getAccessToken,
      sleepImpl,
      timeoutMs,
      maxRetries,
      backoffBaseMs,
      backoffMaxMs,
      nodeVersion,
    });
    if (!preflight.ok) {
      throw new VerificationError(
        'PREFLIGHT_FAILED',
        `Preflight check failed; refusing to execute reconciliation. Errors: ${preflight.errors.join(' | ')}`
      );
    }
  }

  /** @type {Array<{ scope: string, category: string, code: string, httpStatus: number | null, message: string }>} */
  const apiErrors = [];

  const recordError = (scope, err) => {
    if (err instanceof VerificationError) {
      apiErrors.push({
        scope,
        category: err.category,
        code: err.code,
        httpStatus: err.httpStatus,
        message: err.message,
      });
    } else {
      apiErrors.push({
        scope,
        category: 'API_ERROR',
        code: 'UNEXPECTED_ERROR',
        httpStatus: null,
        message: err instanceof Error ? err.message : 'Unexpected reconciliation error.',
      });
    }
  };

  let sourceCollections = [];
  let destCollections = [];
  let sourceRootListOk = true;
  let destRootListOk = true;

  // 5. List all root collections on BOTH live databases independently
  try {
    const srcList = await listAllCollectionIds({
      projectId: LOCKED_SOURCE_PROJECT,
      databaseId: LOCKED_SOURCE_DATABASE,
      pageSize: collectionPageSize,
      getAccessToken,
      quotaProject,
      fetchImpl,
      sleepImpl,
      timeoutMs,
      maxRetries,
      backoffBaseMs,
      backoffMaxMs,
    });
    sourceCollections = srcList.collectionIds;
  } catch (err) {
    sourceRootListOk = false;
    recordError('source:listCollectionIds', err);
  }

  try {
    const dstList = await listAllCollectionIds({
      projectId: LOCKED_DEST_PROJECT,
      databaseId: LOCKED_DEST_DATABASE,
      pageSize: collectionPageSize,
      getAccessToken,
      quotaProject,
      fetchImpl,
      sleepImpl,
      timeoutMs,
      maxRetries,
      backoffBaseMs,
      backoffMaxMs,
    });
    destCollections = dstList.collectionIds;
  } catch (err) {
    destRootListOk = false;
    recordError('destination:listCollectionIds', err);
  }

  const readCollectionList = async (side, projectId, databaseId, collectionIds) => {
    /** @type {Map<string, { readOk: boolean, docsById: Map<string, any>, pagesRead: number, errors: any[] }>} */
    const readsMap = new Map();
    const outputs = await mapWithConcurrency(collectionIds, concurrency, async (collectionId) => {
      logger.info(`[Verify][${side}] Reading collection "${collectionId}"...`);
      const colErrors = [];
      try {
        const res = await listAllDocumentsInCollection({
          projectId,
          databaseId,
          collectionId,
          pageSize: documentPageSize,
          getAccessToken,
          quotaProject,
          fetchImpl,
          sleepImpl,
          timeoutMs,
          maxRetries,
          backoffBaseMs,
          backoffMaxMs,
        });
        if (res.duplicateDocIds.length > 0) {
          colErrors.push({
            scope: `${side}:${collectionId}`,
            category: 'DATA_INTEGRITY_ERROR',
            code: 'DUPLICATE_DOC_ID',
            httpStatus: null,
            message: `Duplicate document ID(s) detected in ${side} "${collectionId}": ${res.duplicateDocIds.join(', ')}.`,
          });
          return {
            collectionId,
            readOk: false,
            docsById: res.docsById,
            pagesRead: res.pagesRead,
            errors: colErrors,
          };
        }
        return {
          collectionId,
          readOk: true,
          docsById: res.docsById,
          pagesRead: res.pagesRead,
          errors: [],
        };
      } catch (err) {
        colErrors.push(
          err instanceof VerificationError
            ? {
                scope: `${side}:${collectionId}`,
                category: err.category,
                code: err.code,
                httpStatus: err.httpStatus,
                message: err.message,
              }
            : {
                scope: `${side}:${collectionId}`,
                category: 'API_ERROR',
                code: 'READ_FAILED',
                httpStatus: null,
                message: err instanceof Error ? err.message : `${side} collection read failed.`,
              }
        );
        return {
          collectionId,
          readOk: false,
          docsById: new Map(),
          pagesRead: 0,
          errors: colErrors,
        };
      }
    });

    for (const out of outputs) {
      readsMap.set(out.collectionId, out);
      apiErrors.push(...out.errors);
    }
    return readsMap;
  };

  // 6. Read every discovered collection on source & destination (bounded concurrency)
  const sourceReads = sourceRootListOk
    ? await readCollectionList(
        'source',
        LOCKED_SOURCE_PROJECT,
        LOCKED_SOURCE_DATABASE,
        sourceCollections
      )
    : new Map();

  const destReads = destRootListOk
    ? await readCollectionList(
        'destination',
        LOCKED_DEST_PROJECT,
        LOCKED_DEST_DATABASE,
        destCollections
      )
    : new Map();

  // 7. Reconcile BOTH destination vs snapshot AND source vs snapshot independently
  const destinationVsSnapshot = reconcileSideAgainstBaseline({
    side: 'destination',
    baseline,
    rootListSucceeded: destRootListOk,
    liveCollectionIds: destCollections,
    liveCollectionReads: destReads,
  });

  const sourceVsSnapshot = reconcileSideAgainstBaseline({
    side: 'source',
    baseline,
    rootListSucceeded: sourceRootListOk,
    liveCollectionIds: sourceCollections,
    liveCollectionReads: sourceReads,
  });

  for (const err of [...destinationVsSnapshot.errors, ...sourceVsSnapshot.errors]) {
    if (!apiErrors.includes(err)) {
      apiErrors.push(err);
    }
  }

  const allCollections = Array.from(
    new Set([...baseline.collections, ...sourceCollections, ...destCollections])
  ).sort(compareStableStrings);

  const destColMap = new Map(destinationVsSnapshot.collections.map((c) => [c.collection, c]));
  const srcColMap = new Map(sourceVsSnapshot.collections.map((c) => [c.collection, c]));

  const unifiedCollections = allCollections.map((colId) => {
    const baseCount = baseline.docsByCollection.get(colId)?.size ?? 0;
    const dst = destColMap.get(colId);
    const src = srcColMap.get(colId);

    let sourceDriftStatus = 'INCOMPLETE';
    if (src && src.status !== 'INCOMPLETE') {
      sourceDriftStatus = src.status === 'PASS' ? 'MATCH' : 'DRIFT';
    }

    let colStatus = 'PASS';
    if (!dst || !src || dst.status === 'INCOMPLETE' || src.status === 'INCOMPLETE') {
      colStatus = 'INCOMPLETE';
    } else if (dst.status === 'FAIL') {
      colStatus = 'FAIL';
    } else if (src.status === 'FAIL') {
      colStatus = 'REVIEW_REQUIRED';
    }

    return {
      collection: colId,
      baselineCount: baseCount,
      sourceCount: src ? src.liveCount : null,
      destinationCount: dst ? dst.liveCount : null,
      matchedCount: dst ? dst.matchedCount : 0,
      missingCount: dst ? dst.missingCount : 0,
      extraCount: dst ? dst.extraCount : 0,
      contentMismatchCount: dst ? dst.contentMismatchCount : 0,
      sourcePagesRead: src ? src.pagesRead : 0,
      destinationPagesRead: dst ? dst.pagesRead : 0,
      sourceDriftStatus,
      status: colStatus,
    };
  });

  const sourceReferenceWarnings = [
    ...sourceVsSnapshot.sourceReferenceWarnings,
    ...destinationVsSnapshot.sourceReferenceWarnings,
  ];

  // 8. Final Verdict Rules (strict fail-closed)
  const incompleteRead =
    !sourceRootListOk ||
    !destRootListOk ||
    !sourceVsSnapshot.readComplete ||
    !destinationVsSnapshot.readComplete ||
    apiErrors.length > 0;

  const readStatus = incompleteRead ? 'INCOMPLETE' : 'COMPLETE';

  let verdict = 'PASS';
  if (incompleteRead) {
    verdict = 'FAIL';
  } else if (!destinationVsSnapshot.matchesBaseline) {
    verdict = 'FAIL';
  } else if (!sourceVsSnapshot.matchesBaseline) {
    verdict = 'REVIEW_REQUIRED';
  }

  const finishedAt = new Date().toISOString();
  const durationMs = Date.now() - startedMs;

  const report = {
    schemaVersion: 'firestore-reconciliation-v1',
    verdict,
    status: verdict,
    readStatus,
    incompleteRead,
    startedAt,
    finishedAt,
    durationMs,
    source: {
      projectId: LOCKED_SOURCE_PROJECT,
      databaseId: LOCKED_SOURCE_DATABASE,
    },
    destination: {
      projectId: LOCKED_DEST_PROJECT,
      databaseId: LOCKED_DEST_DATABASE,
    },
    snapshotSha256: baseline.snapshotSha256,
    snapshotIntegrity: baselineResult.snapshotIntegrity,
    snapshotExpectedInventory: baselineResult.expectedInventory,
    destinationVsSnapshot,
    sourceVsSnapshot,
    summary: {
      baselineCollectionCount: baseline.totalCollections,
      baselineDocumentCount: baseline.totalDocuments,
      sourceCollectionCount: sourceCollections.length,
      destinationCollectionCount: destCollections.length,
      sourceDocumentCount: sourceVsSnapshot.documentCount,
      destinationDocumentCount: destinationVsSnapshot.documentCount,
      matchedDocumentCount: destinationVsSnapshot.matchedDocumentCount,
      missingDocumentCount: destinationVsSnapshot.missingDocumentCount,
      extraDocumentCount: destinationVsSnapshot.extraDocumentCount,
      contentMismatchDocumentCount: destinationVsSnapshot.contentMismatchDocumentCount,
      missingCollectionCount: destinationVsSnapshot.missingCollections.length,
      extraCollectionCount: destinationVsSnapshot.extraCollections.length,
      sourceDriftDocumentCount:
        sourceVsSnapshot.missingDocumentCount +
        sourceVsSnapshot.extraDocumentCount +
        sourceVsSnapshot.contentMismatchDocumentCount,
      sourceDriftCollectionCount:
        sourceVsSnapshot.missingCollections.length + sourceVsSnapshot.extraCollections.length,
      apiErrorCount: apiErrors.length,
      sourceReferenceWarningCount: sourceReferenceWarnings.length,
    },
    missingCollections: destinationVsSnapshot.missingCollections,
    extraCollections: destinationVsSnapshot.extraCollections,
    collections: unifiedCollections,
    discrepancies: destinationVsSnapshot.discrepancies,
    sourceReferenceWarnings,
    apiErrors,
    consistencyNote: CONSISTENCY_LIMITATION_NOTE,
    readOnlyApiNote: READ_ONLY_API_NOTE,
    privacyNote: PRIVACY_SECURITY_NOTE,
  };

  if (writeReports) {
    writeFileAtomic(reportJsonPath, JSON.stringify(report, null, 2) + '\n');
    writeFileAtomic(reportMdPath, renderMarkdownReport(report));
  }

  return {
    ok: verdict === 'PASS',
    verdict,
    status: verdict,
    readStatus,
    report,
    reportJsonPath: writeReports ? reportJsonPath : null,
    reportMdPath: writeReports ? reportMdPath : null,
  };
}

// ============================================================================
// CLI PARSER & ENTRYPOINT
// ============================================================================

const FORBIDDEN_IDENTITY_OVERRIDE_FLAGS = new Set([
  '--source-project',
  '--source-database',
  '--dest-project',
  '--dest-database',
  '--destination-project',
  '--destination-database',
  '--project',
  '--database',
]);

export function parseCliArgs(argv) {
  const args = {
    preflight: false,
    execute: false,
    confirmSource: '',
    confirmDestination: '',
    snapshotPath: DEFAULT_SNAPSHOT_PATH,
    manifestPath: DEFAULT_MANIFEST_PATH,
    expectedSnapshotSha256: EXPECTED_SNAPSHOT_SHA256,
    reportJsonPath: DEFAULT_REPORT_JSON_PATH,
    reportMdPath: DEFAULT_REPORT_MD_PATH,
    quotaProject: '',
    concurrency: DEFAULT_CONCURRENCY,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxRetries: DEFAULT_MAX_RETRIES,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const flagName = a.includes('=') ? a.slice(0, a.indexOf('=')) : a;
    if (FORBIDDEN_IDENTITY_OVERRIDE_FLAGS.has(flagName)) {
      throw new VerificationError(
        'IDENTITY_OVERRIDE_FORBIDDEN',
        `Flag "${flagName}" is forbidden. Source (${LOCKED_SOURCE_PROJECT}/${LOCKED_SOURCE_DATABASE}) and destination (${LOCKED_DEST_PROJECT}/${LOCKED_DEST_DATABASE}) are hard-locked.`
      );
    }

    const next = () => {
      if (i + 1 >= argv.length) {
        throw new VerificationError('CLI_MISSING_VALUE', `Flag ${a} requires a value.`);
      }
      return argv[++i];
    };

    switch (a) {
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--preflight':
        args.preflight = true;
        break;
      case '--execute':
        args.execute = true;
        break;
      case '--confirm-source':
        args.confirmSource = next();
        break;
      case '--confirm-destination':
        args.confirmDestination = next();
        break;
      case '--snapshot':
        args.snapshotPath = next();
        break;
      case '--manifest':
        args.manifestPath = next();
        break;
      case '--expected-sha256':
        args.expectedSnapshotSha256 = next();
        break;
      case '--report-json':
        args.reportJsonPath = next();
        break;
      case '--report-md':
        args.reportMdPath = next();
        break;
      case '--quota-project':
        args.quotaProject = next();
        break;
      case '--concurrency': {
        const val = Number(next());
        if (!Number.isInteger(val) || val < 1 || val > MAX_ALLOWED_CONCURRENCY) {
          throw new VerificationError(
            'CLI_INVALID_CONCURRENCY',
            `--concurrency must be an integer between 1 and ${MAX_ALLOWED_CONCURRENCY}.`
          );
        }
        args.concurrency = val;
        break;
      }
      case '--timeout-ms': {
        const val = Number(next());
        if (!Number.isFinite(val) || val < 1000) {
          throw new VerificationError('CLI_INVALID_TIMEOUT', '--timeout-ms must be >= 1000.');
        }
        args.timeoutMs = val;
        break;
      }
      case '--max-retries': {
        const val = Number(next());
        if (!Number.isInteger(val) || val < 0 || val > 10) {
          throw new VerificationError(
            'CLI_INVALID_RETRIES',
            '--max-retries must be an integer between 0 and 10.'
          );
        }
        args.maxRetries = val;
        break;
      }
      default:
        throw new VerificationError('CLI_UNKNOWN_FLAG', `Unknown CLI argument: ${a}`);
    }
  }

  if (args.preflight && args.execute) {
    throw new VerificationError(
      'CLI_CONFLICTING_MODES',
      'Pass either --preflight OR --execute, not both.'
    );
  }

  if (args.execute && !args.help) {
    assertExecuteConfirmations({
      confirmSource: args.confirmSource,
      confirmDestination: args.confirmDestination,
    });
  }

  return args;
}

function printUsage() {
  console.log(`SmartExam — Independent Read-Only Firestore Reconciliation Tool (Phase 5.5B + 5.5C)

Hard-Locked Identities (immutable; override flags are forbidden):
  Source:      ${LOCKED_SOURCE_PROJECT} / ${LOCKED_SOURCE_DATABASE}
  Destination: ${LOCKED_DEST_PROJECT} / ${LOCKED_DEST_DATABASE}
  Baseline:    ${EXPECTED_TOTAL_COLLECTIONS} root collections, ${EXPECTED_TOTAL_DOCUMENTS} documents

Usage:
  # 1. Preflight check (Node.js, ADC, read probes on both DBs, snapshot baseline & expected inventory):
  node scripts/firestore-migration/verify-v1.mjs --preflight

  # 2. Live read-only reconciliation (validates snapshot baseline first, compares dest & source vs snapshot):
  node scripts/firestore-migration/verify-v1.mjs --execute --confirm-source ${LOCKED_SOURCE_PROJECT} --confirm-destination ${LOCKED_DEST_PROJECT}

Options:
  --preflight                     Run read-only preflight checks only
  --execute                       Run full live read-only reconciliation (requires both --confirm-* flags)
  --confirm-source <project>      Must exactly equal ${LOCKED_SOURCE_PROJECT}
  --confirm-destination <project> Must exactly equal ${LOCKED_DEST_PROJECT}
  --snapshot <path>               Local snapshot path (default: ${DEFAULT_SNAPSHOT_PATH})
  --manifest <path>               Local manifest path (default: ${DEFAULT_MANIFEST_PATH})
  --report-json <path>            Output JSON report path (default: ${DEFAULT_REPORT_JSON_PATH})
  --report-md <path>              Output Markdown report path (default: ${DEFAULT_REPORT_MD_PATH})
  --concurrency <1..8>            Max parallel collection reads (default: ${DEFAULT_CONCURRENCY})
  --quota-project <project>       Optional x-goog-user-project header
  --timeout-ms <ms>               Per-request HTTP timeout (default: ${DEFAULT_TIMEOUT_MS})
  --max-retries <0..10>           Max retries for HTTP 429/5xx (default: ${DEFAULT_MAX_RETRIES})
`);
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  if (!args.preflight && !args.execute) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (args.preflight) {
    const preflight = await runPreflight({
      snapshotPath: args.snapshotPath,
      manifestPath: args.manifestPath,
      expectedSnapshotSha256: args.expectedSnapshotSha256,
      quotaProject: args.quotaProject,
      timeoutMs: args.timeoutMs,
      maxRetries: args.maxRetries,
    });
    console.log(JSON.stringify(preflight, null, 2));
    if (!preflight.ok) {
      process.exitCode = 1;
    }
    return;
  }

  const res = await runReconciliation({
    confirmSource: args.confirmSource,
    confirmDestination: args.confirmDestination,
    snapshotPath: args.snapshotPath,
    manifestPath: args.manifestPath,
    expectedSnapshotSha256: args.expectedSnapshotSha256,
    reportJsonPath: args.reportJsonPath,
    reportMdPath: args.reportMdPath,
    quotaProject: args.quotaProject,
    concurrency: args.concurrency,
    timeoutMs: args.timeoutMs,
    maxRetries: args.maxRetries,
  });

  console.log('\n=== RECONCILIATION SUMMARY ===');
  console.log(
    JSON.stringify(
      {
        verdict: res.verdict,
        readStatus: res.readStatus,
        snapshotIntegrityOk: res.report.snapshotIntegrity.ok,
        snapshotExpectedInventoryOk: res.report.snapshotExpectedInventory.ok,
        destinationMatchesSnapshot: res.report.destinationVsSnapshot.matchesBaseline,
        sourceMatchesSnapshot: res.report.sourceVsSnapshot.matchesBaseline,
        summary: res.report.summary,
        reportJsonPath: res.reportJsonPath,
        reportMdPath: res.reportMdPath,
      },
      null,
      2
    )
  );
  if (res.verdict === 'REVIEW_REQUIRED') {
    process.exitCode = 2;
  } else if (res.verdict !== 'PASS') {
    process.exitCode = 1;
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main().catch((err) => {
    console.error('[VERIFY STOPPED]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
