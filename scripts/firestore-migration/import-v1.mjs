#!/usr/bin/env node
/**
 * SmartExam — Firestore REST API v1 Controlled Migration Importer (Phase 5.4A)
 *
 * Strictly zero-overwrite, resumable, wave-based importer using Google
 * Application Default Credentials (ADC) and Firestore REST `documents:commit`.
 *
 * SAFETY DEFAULTS:
 * - Defaults to `--dry-run` unless `--execute` AND `--confirm-destination smart-exam-84736`
 *   are explicitly supplied.
 * - Never prints, logs, or persists access tokens or credentials.
 * - Always attaches `currentDocument: { exists: false }` to every write.
 * - Enforces max 50 docs AND max 4 MiB UTF-8 JSON per `documents:commit` request.
 * - Reconciles timeouts / ambiguous 5xx / 409 via GET + canonical SHA-256 comparison
 *   before any retry, and hard-stops immediately on any hash mismatch.
 * - Preserves all `stringValue` fields verbatim (including legacy Firebase Storage URLs).
 */

import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const EXPECTED_SOURCE_PROJECT = 'noted-coast-bv4kj';
export const EXPECTED_SOURCE_DATABASE = 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e';
export const EXPECTED_DEST_PROJECT = 'smart-exam-84736';
export const EXPECTED_DEST_DATABASE = '(default)';
export const EXPECTED_SNAPSHOT_SHA256 =
  '9F68CE9F6696EC7AA0E721462BDD11C1DC1071ABEE1C4C73DDC461F3069586EF';

export const DEFAULT_SNAPSHOT_PATH =
  process.platform === 'win32'
    ? 'C:\\Users\\Admin\\smartexam-firestore-audit\\firestore-source-snapshot-v1.json'
    : path.join(os.homedir(), 'smartexam-firestore-audit', 'firestore-source-snapshot-v1.json');

export const DEFAULT_MANIFEST_PATH =
  process.platform === 'win32'
    ? 'C:\\Users\\Admin\\smartexam-firestore-audit\\firestore-source-manifest-v1.json'
    : path.join(os.homedir(), 'smartexam-firestore-audit', 'firestore-source-manifest-v1.json');

export const DEFAULT_CHECKPOINT_PATH =
  process.platform === 'win32'
    ? 'C:\\Users\\Admin\\smartexam-firestore-audit\\import-checkpoint-v1.json'
    : path.join(os.homedir(), 'smartexam-firestore-audit', 'import-checkpoint-v1.json');

export const MAX_BATCH_DOCS = 50;
export const MAX_BATCH_BYTES = 4 * 1024 * 1024; // 4 MiB strict payload cap
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RETRIES = 5;
export const DEFAULT_BACKOFF_BASE_MS = 1_000;
export const DEFAULT_BACKOFF_MAX_MS = 30_000;

export const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
export const AMBIGUOUS_COMMIT_STATUSES = new Set([500, 502, 503, 504]);

/**
 * Exact 8-wave migration plan covering all 25 collections and 565 documents.
 */
export const WAVES = Object.freeze([
  Object.freeze({
    wave: 1,
    collections: Object.freeze([
      Object.freeze({ name: 'admins', expectedCount: 1 }),
      Object.freeze({ name: 'teachers', expectedCount: 7 }),
      Object.freeze({ name: 'users', expectedCount: 13 }),
      Object.freeze({ name: 'teacher_applications', expectedCount: 5 }),
    ]),
  }),
  Object.freeze({
    wave: 2,
    collections: Object.freeze([
      Object.freeze({ name: 'subjects', expectedCount: 8 }),
      Object.freeze({ name: 'topics', expectedCount: 12 }),
      Object.freeze({ name: 'skills', expectedCount: 16 }),
    ]),
  }),
  Object.freeze({
    wave: 3,
    collections: Object.freeze([
      Object.freeze({ name: 'classes', expectedCount: 5 }),
      Object.freeze({ name: 'students', expectedCount: 113 }),
      Object.freeze({ name: 'class_join_requests', expectedCount: 9 }),
      Object.freeze({ name: 'class_enrollments', expectedCount: 10 }),
    ]),
  }),
  Object.freeze({
    wave: 4,
    collections: Object.freeze([
      Object.freeze({ name: 'documents', expectedCount: 4 }),
      Object.freeze({ name: 'uploaded_files', expectedCount: 48 }),
      Object.freeze({ name: 'uploadedFiles', expectedCount: 42 }),
    ]),
  }),
  Object.freeze({
    wave: 5,
    collections: Object.freeze([
      Object.freeze({ name: 'questions', expectedCount: 64 }),
      Object.freeze({ name: 'answer_keys', expectedCount: 64 }),
    ]),
  }),
  Object.freeze({
    wave: 6,
    collections: Object.freeze([
      Object.freeze({ name: 'examinations', expectedCount: 8 }),
      Object.freeze({ name: 'exam_answer_keys', expectedCount: 3 }),
      Object.freeze({ name: 'assignments', expectedCount: 5 }),
    ]),
  }),
  Object.freeze({
    wave: 7,
    collections: Object.freeze([
      Object.freeze({ name: 'exam_attempts', expectedCount: 14 }),
      Object.freeze({ name: 'monitoring_logs', expectedCount: 101 }),
      Object.freeze({ name: 'homework_submissions', expectedCount: 1 }),
    ]),
  }),
  Object.freeze({
    wave: 8,
    collections: Object.freeze([
      Object.freeze({ name: 'student_topic_stats', expectedCount: 8 }),
      Object.freeze({ name: 'student_weaknesses', expectedCount: 2 }),
      Object.freeze({ name: 'practice_sets', expectedCount: 2 }),
    ]),
  }),
]);

export const EXPECTED_COLLECTIONS_MAP = new Map(
  WAVES.flatMap((w) => w.collections.map((c) => [c.name, { wave: w.wave, expectedCount: c.expectedCount }]))
);

export const EXPECTED_TOTAL_COLLECTIONS = EXPECTED_COLLECTIONS_MAP.size; // 25
export const EXPECTED_TOTAL_DOCUMENTS = WAVES.reduce(
  (sum, w) => sum + w.collections.reduce((s, c) => s + c.expectedCount, 0),
  0
); // 565

export class MigrationHardStopError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {Record<string, unknown>} [details]
   */
  constructor(code, message, details = {}) {
    super(`[${code}] ${message}`);
    this.name = 'MigrationHardStopError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Deterministic UTF-16 code-unit comparator (locale-independent).
 * @param {string} a
 * @param {string} b
 */
export function compareStableStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Computes uppercase SHA-256 hex digest of a Buffer or UTF-8 string.
 * @param {Buffer | string} input
 */
export function sha256HexUpper(input) {
  return crypto.createHash('sha256').update(input).digest('hex').toUpperCase();
}

/**
 * Normalizes RFC 3339 timestampValue fractional-second zero padding so Firestore
 * REST round-trips (e.g., `.000Z` vs `Z`, `.500Z` vs `.5Z`) compare identically.
 * Never called on `stringValue`.
 * @param {string} ts
 */
export function normalizeTimestampValue(ts) {
  if (typeof ts !== 'string') return ts;
  const match = ts.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/);
  if (!match) return ts;
  const [, base, frac, tz] = match;
  if (!frac) return `${base}${tz}`;
  const trimmedFrac = frac.replace(/0+$/, '');
  return trimmedFrac ? `${base}.${trimmedFrac}${tz}` : `${base}${tz}`;
}

/**
 * Builds Firestore REST v1 document resource prefix:
 * `projects/{project}/databases/{database}/documents/`
 * @param {string} projectId
 * @param {string} databaseId
 */
export function buildDocumentsPrefix(projectId, databaseId) {
  return `projects/${projectId}/databases/${databaseId}/documents/`;
}

/**
 * Rewrites ONLY `referenceValue` nodes when they start with `sourcePrefix`.
 * Hard-stops if any `referenceValue` falls outside the allowed prefix.
 * NEVER touches `stringValue` or any other typed value.
 *
 * @param {Record<string, any>} fields
 * @param {{ sourcePrefix: string, destPrefix: string, docKey: string }} opts
 * @returns {{ fields: Record<string, any>, rewrittenReferenceCount: number }}
 */
export function prepareFieldsForDestination(fields, { sourcePrefix, destPrefix, docKey }) {
  if (fields === undefined || fields === null) {
    return { fields: {}, rewrittenReferenceCount: 0 };
  }
  if (typeof fields !== 'object' || Array.isArray(fields)) {
    throw new MigrationHardStopError(
      'INVALID_FIELDS_OBJECT',
      `Document ${docKey} has non-object fields payload.`
    );
  }

  let rewrittenReferenceCount = 0;

  /**
   * @param {any} typedVal
   * @param {string} fieldPath
   */
  function transformTypedValue(typedVal, fieldPath) {
    if (!typedVal || typeof typedVal !== 'object' || Array.isArray(typedVal)) {
      throw new MigrationHardStopError(
        'INVALID_TYPED_VALUE',
        `Document ${docKey} field "${fieldPath}" is not a valid Firestore REST v1 typed value object.`
      );
    }

    const keys = Object.keys(typedVal);
    if (keys.length !== 1) {
      throw new MigrationHardStopError(
        'INVALID_TYPED_VALUE',
        `Document ${docKey} field "${fieldPath}" must contain exactly 1 typed-value key (found ${keys.length}).`
      );
    }

    const typeKey = keys[0];
    const rawVal = typedVal[typeKey];

    if (typeKey === 'stringValue') {
      if (typeof rawVal !== 'string') {
        throw new MigrationHardStopError(
          'INVALID_STRING_VALUE',
          `Document ${docKey} field "${fieldPath}" has non-string stringValue.`
        );
      }
      // STRICT RULE: Never modify stringValue (including legacy Firebase Storage URLs).
      return { stringValue: rawVal };
    }

    if (typeKey === 'referenceValue') {
      if (typeof rawVal !== 'string' || !rawVal.startsWith(sourcePrefix)) {
        throw new MigrationHardStopError(
          'UNALLOWED_REFERENCE_VALUE',
          `Document ${docKey} field "${fieldPath}" contains referenceValue outside allowed source prefix "${sourcePrefix}".`,
          { docKey, fieldPath }
        );
      }
      const relative = rawVal.slice(sourcePrefix.length);
      if (!relative || relative.includes('..')) {
        throw new MigrationHardStopError(
          'INVALID_REFERENCE_VALUE_TARGET',
          `Document ${docKey} field "${fieldPath}" has invalid relative reference path.`
        );
      }
      rewrittenReferenceCount += 1;
      return { referenceValue: `${destPrefix}${relative}` };
    }

    if (typeKey === 'mapValue') {
      const innerFields = rawVal && typeof rawVal === 'object' ? rawVal.fields : undefined;
      if (innerFields === undefined) {
        return { mapValue: {} };
      }
      return { mapValue: { fields: transformFieldsMap(innerFields, fieldPath) } };
    }

    if (typeKey === 'arrayValue') {
      const innerValues = rawVal && typeof rawVal === 'object' ? rawVal.values : undefined;
      if (innerValues === undefined) {
        return { arrayValue: {} };
      }
      if (!Array.isArray(innerValues)) {
        throw new MigrationHardStopError(
          'INVALID_ARRAY_VALUE',
          `Document ${docKey} field "${fieldPath}" has non-array arrayValue.values.`
        );
      }
      return {
        arrayValue: {
          values: innerValues.map((item, idx) => transformTypedValue(item, `${fieldPath}[${idx}]`)),
        },
      };
    }

    if (typeKey === 'geoPointValue') {
      if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) {
        throw new MigrationHardStopError(
          'INVALID_GEOPOINT_VALUE',
          `Document ${docKey} field "${fieldPath}" has invalid geoPointValue.`
        );
      }
      const outGeo = {};
      if ('latitude' in rawVal) outGeo.latitude = rawVal.latitude;
      if ('longitude' in rawVal) outGeo.longitude = rawVal.longitude;
      return { geoPointValue: outGeo };
    }

    if (
      typeKey === 'integerValue' ||
      typeKey === 'doubleValue' ||
      typeKey === 'booleanValue' ||
      typeKey === 'nullValue' ||
      typeKey === 'timestampValue' ||
      typeKey === 'bytesValue'
    ) {
      return { [typeKey]: rawVal };
    }

    throw new MigrationHardStopError(
      'UNSUPPORTED_TYPED_VALUE',
      `Document ${docKey} field "${fieldPath}" uses unsupported Firestore typed value "${typeKey}".`
    );
  }

  /**
   * @param {Record<string, any>} mapObj
   * @param {string} prefixPath
   */
  function transformFieldsMap(mapObj, prefixPath) {
    if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) {
      throw new MigrationHardStopError(
        'INVALID_MAP_FIELDS',
        `Document ${docKey} path "${prefixPath}" has invalid map fields object.`
      );
    }
    const out = {};
    for (const key of Object.keys(mapObj)) {
      const childPath = prefixPath ? `${prefixPath}.${key}` : key;
      out[key] = transformTypedValue(mapObj[key], childPath);
    }
    return out;
  }

  const transformed = transformFieldsMap(fields, '');
  return { fields: transformed, rewrittenReferenceCount };
}

/**
 * Recursively canonicalizes Firestore REST v1 `fields` ONLY (never system metadata):
 * - Sorts all map keys recursively (deterministic UTF-16 order).
 * - Preserves typed-value semantics (`stringValue` untouched).
 * - Validates and normalizes `referenceValue` strictly against allowed prefixes.
 * - Normalizes empty `mapValue`/`arrayValue` & RFC 3339 fractional zero padding on `timestampValue`
 *   so destination GET responses match source snapshot documents without false negatives.
 *
 * @param {Record<string, any> | undefined | null} fields
 * @param {{
 *   sourcePrefix: string,
 *   destPrefix: string,
 *   mode: 'source' | 'destination',
 *   docKey?: string
 * }} opts
 */
export function canonicalizeFirestoreFields(
  fields,
  { sourcePrefix, destPrefix, mode, docKey = 'unknown' }
) {
  if (fields === undefined || fields === null) {
    return {};
  }
  if (typeof fields !== 'object' || Array.isArray(fields)) {
    throw new MigrationHardStopError(
      'INVALID_CANONICAL_FIELDS',
      `Document ${docKey} fields must be an object.`
    );
  }

  /**
   * @param {any} typedVal
   * @param {string} fieldPath
   */
  function canonicalizeTypedValue(typedVal, fieldPath) {
    if (!typedVal || typeof typedVal !== 'object' || Array.isArray(typedVal)) {
      throw new MigrationHardStopError(
        'INVALID_TYPED_VALUE',
        `Document ${docKey} field "${fieldPath}" is not a valid typed value object.`
      );
    }
    const keys = Object.keys(typedVal);
    if (keys.length !== 1) {
      throw new MigrationHardStopError(
        'INVALID_TYPED_VALUE',
        `Document ${docKey} field "${fieldPath}" must have exactly 1 typed-value key.`
      );
    }
    const typeKey = keys[0];
    const rawVal = typedVal[typeKey];

    switch (typeKey) {
      case 'stringValue':
        // STRICT: never rewrite stringValue.
        return { stringValue: rawVal };

      case 'integerValue':
        return { integerValue: String(rawVal) };

      case 'doubleValue': {
        const num = Number(rawVal);
        return { doubleValue: Object.is(num, -0) ? 0 : num };
      }

      case 'booleanValue':
        return { booleanValue: Boolean(rawVal) };

      case 'nullValue':
        return { nullValue: null };

      case 'timestampValue':
        return { timestampValue: normalizeTimestampValue(rawVal) };

      case 'bytesValue':
        return { bytesValue: rawVal };

      case 'geoPointValue': {
        const lat = Number(rawVal?.latitude ?? 0);
        const lng = Number(rawVal?.longitude ?? 0);
        return {
          geoPointValue: {
            latitude: Object.is(lat, -0) ? 0 : lat,
            longitude: Object.is(lng, -0) ? 0 : lng,
          },
        };
      }

      case 'referenceValue': {
        if (typeof rawVal !== 'string') {
          throw new MigrationHardStopError(
            'UNALLOWED_REFERENCE_VALUE',
            `Document ${docKey} field "${fieldPath}" has non-string referenceValue.`
          );
        }
        if (mode === 'source') {
          if (!rawVal.startsWith(sourcePrefix)) {
            throw new MigrationHardStopError(
              'UNALLOWED_REFERENCE_VALUE',
              `Document ${docKey} field "${fieldPath}" has referenceValue outside source prefix "${sourcePrefix}".`
            );
          }
          return { referenceValue: `${destPrefix}${rawVal.slice(sourcePrefix.length)}` };
        }
        if (!rawVal.startsWith(destPrefix)) {
          throw new MigrationHardStopError(
            'UNALLOWED_REFERENCE_VALUE',
            `Destination document ${docKey} field "${fieldPath}" has referenceValue outside destination prefix "${destPrefix}".`
          );
        }
        return { referenceValue: rawVal };
      }

      case 'arrayValue': {
        const arr = Array.isArray(rawVal?.values) ? rawVal.values : [];
        return {
          arrayValue: {
            values: arr.map((item, idx) => canonicalizeTypedValue(item, `${fieldPath}[${idx}]`)),
          },
        };
      }

      case 'mapValue': {
        const inner = rawVal && typeof rawVal === 'object' && rawVal.fields ? rawVal.fields : {};
        return {
          mapValue: {
            fields: canonicalizeMap(inner, fieldPath),
          },
        };
      }

      default:
        throw new MigrationHardStopError(
          'UNSUPPORTED_TYPED_VALUE',
          `Document ${docKey} field "${fieldPath}" has unsupported typed value "${typeKey}".`
        );
    }
  }

  /**
   * @param {Record<string, any>} obj
   * @param {string} prefixPath
   */
  function canonicalizeMap(obj, prefixPath) {
    const sortedKeys = Object.keys(obj).sort(compareStableStrings);
    const out = {};
    for (const k of sortedKeys) {
      const childPath = prefixPath ? `${prefixPath}.${k}` : k;
      out[k] = canonicalizeTypedValue(obj[k], childPath);
    }
    return out;
  }

  return canonicalizeMap(fields, '');
}

/**
 * Computes canonical UTF-8 JSON and uppercase SHA-256 hex for Firestore `fields`.
 * @param {Record<string, any> | undefined | null} fields
 * @param {{
 *   sourcePrefix: string,
 *   destPrefix: string,
 *   mode: 'source' | 'destination',
 *   docKey?: string
 * }} opts
 */
export function computeCanonicalFieldsHash(fields, opts) {
  const canonicalObj = canonicalizeFirestoreFields(fields, opts);
  const canonicalJson = JSON.stringify(canonicalObj);
  const sha256 = sha256HexUpper(Buffer.from(canonicalJson, 'utf-8'));
  return { canonicalObj, canonicalJson, sha256 };
}

/**
 * Parses and validates snapshot & manifest offline.
 * Supports common Firestore REST v1 snapshot container layouts while strictly
 * enforcing source/destination identity, SHA-256 integrity, zero duplicates,
 * zero subcollections, and exact 25-collection / 565-document wave mapping.
 *
 * @param {{
 *   snapshotPath: string,
 *   manifestPath: string,
 *   expectedSnapshotSha256?: string,
 *   sourceProject?: string,
 *   sourceDatabase?: string,
 *   destProject?: string,
 *   destDatabase?: string,
 *   waves?: readonly any[],
 *   strictExpectedCounts?: boolean,
 * }} opts
 */
export function loadAndValidateSnapshotAndManifest(opts) {
  const sourceProject = opts.sourceProject || EXPECTED_SOURCE_PROJECT;
  const sourceDatabase = opts.sourceDatabase || EXPECTED_SOURCE_DATABASE;
  const destProject = opts.destProject || EXPECTED_DEST_PROJECT;
  const destDatabase = opts.destDatabase || EXPECTED_DEST_DATABASE;
  const waves = opts.waves || WAVES;
  const strictExpectedCounts = opts.strictExpectedCounts !== false;

  if (!fs.existsSync(opts.snapshotPath)) {
    throw new MigrationHardStopError(
      'SNAPSHOT_NOT_FOUND',
      `Snapshot file not found: ${opts.snapshotPath}`
    );
  }
  if (!fs.existsSync(opts.manifestPath)) {
    throw new MigrationHardStopError(
      'MANIFEST_NOT_FOUND',
      `Manifest file not found: ${opts.manifestPath}`
    );
  }

  const snapshotBuffer = fs.readFileSync(opts.snapshotPath);
  const actualSnapshotSha256 = sha256HexUpper(snapshotBuffer);

  if (opts.expectedSnapshotSha256) {
    const normalizedExpected = String(opts.expectedSnapshotSha256).trim().toUpperCase();
    if (actualSnapshotSha256 !== normalizedExpected) {
      throw new MigrationHardStopError(
        'SNAPSHOT_SHA256_MISMATCH',
        `Snapshot SHA-256 mismatch: expected ${normalizedExpected}, got ${actualSnapshotSha256}.`
      );
    }
  }

  let snapshotJson;
  let manifestJson;
  try {
    snapshotJson = JSON.parse(snapshotBuffer.toString('utf-8'));
  } catch (err) {
    throw new MigrationHardStopError(
      'SNAPSHOT_INVALID_JSON',
      `Failed to parse snapshot JSON: ${err instanceof Error ? err.message : String(err)}`
    );
  }
  try {
    manifestJson = JSON.parse(fs.readFileSync(opts.manifestPath, 'utf-8'));
  } catch (err) {
    throw new MigrationHardStopError(
      'MANIFEST_INVALID_JSON',
      `Failed to parse manifest JSON: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Validate manifest SHA-256 if recorded in any standard field
  const manifestShaCandidates = [
    manifestJson?.snapshotSha256,
    manifestJson?.sha256,
    manifestJson?.snapshot?.sha256,
    manifestJson?.snapshot?.sha256Hex,
    manifestJson?.checksums?.snapshotSha256,
    manifestJson?.files?.snapshot?.sha256,
  ].filter((v) => typeof v === 'string' && v.trim().length > 0);

  for (const manifestSha of manifestShaCandidates) {
    if (manifestSha.trim().toUpperCase() !== actualSnapshotSha256) {
      throw new MigrationHardStopError(
        'MANIFEST_SHA256_MISMATCH',
        `Manifest SHA-256 (${manifestSha.trim().toUpperCase()}) does not match snapshot SHA-256 (${actualSnapshotSha256}).`
      );
    }
  }

  // Validate source & destination identity in snapshot and manifest if present
  const checkIdentityField = (label, actual, expected) => {
    if (actual !== undefined && actual !== null && String(actual).trim() !== '') {
      if (String(actual).trim() !== expected) {
        throw new MigrationHardStopError(
          'PROJECT_OR_DATABASE_MISMATCH',
          `${label} mismatch: expected "${expected}", found "${String(actual).trim()}".`
        );
      }
    }
  };

  checkIdentityField(
    'snapshot.source.projectId',
    snapshotJson?.source?.projectId ?? snapshotJson?.sourceProjectId ?? snapshotJson?.projectId,
    sourceProject
  );
  checkIdentityField(
    'snapshot.source.databaseId',
    snapshotJson?.source?.databaseId ??
      snapshotJson?.sourceDatabaseId ??
      snapshotJson?.databaseId,
    sourceDatabase
  );
  checkIdentityField(
    'manifest.source.projectId',
    manifestJson?.source?.projectId ?? manifestJson?.sourceProjectId ?? manifestJson?.projectId,
    sourceProject
  );
  checkIdentityField(
    'manifest.source.databaseId',
    manifestJson?.source?.databaseId ??
      manifestJson?.sourceDatabaseId ??
      manifestJson?.databaseId,
    sourceDatabase
  );
  checkIdentityField(
    'manifest.destination.projectId',
    manifestJson?.destination?.projectId ?? manifestJson?.destProjectId,
    destProject
  );
  checkIdentityField(
    'manifest.destination.databaseId',
    manifestJson?.destination?.databaseId ?? manifestJson?.destDatabaseId,
    destDatabase
  );

  const sourcePrefix = buildDocumentsPrefix(sourceProject, sourceDatabase);
  const destPrefix = buildDocumentsPrefix(destProject, destDatabase);

  const allowedCollections = new Map(
    waves.flatMap((w) => w.collections.map((c) => [c.name, { wave: w.wave, expectedCount: c.expectedCount }]))
  );

  /** @type {Array<{ collectionId: string, rawDoc: any }>} */
  const rawEntries = [];

  if (Array.isArray(snapshotJson?.documents)) {
    for (const rawDoc of snapshotJson.documents) {
      rawEntries.push({ collectionId: '', rawDoc });
    }
  } else if (
    snapshotJson?.collections &&
    typeof snapshotJson.collections === 'object' &&
    !Array.isArray(snapshotJson.collections)
  ) {
    for (const [colName, colVal] of Object.entries(snapshotJson.collections)) {
      const docsArr = Array.isArray(colVal)
        ? colVal
        : Array.isArray(colVal?.documents)
        ? colVal.documents
        : null;
      if (!docsArr) {
        throw new MigrationHardStopError(
          'INVALID_SNAPSHOT_COLLECTION',
          `Snapshot collection "${colName}" is neither an array nor { documents: [...] }.`
        );
      }
      for (const rawDoc of docsArr) {
        rawEntries.push({ collectionId: colName, rawDoc });
      }
    }
  } else if (Array.isArray(snapshotJson?.collections)) {
    for (const colEntry of snapshotJson.collections) {
      const colName = String(colEntry?.collectionId || colEntry?.name || colEntry?.id || '').trim();
      const docsArr = Array.isArray(colEntry?.documents) ? colEntry.documents : null;
      if (!colName || !docsArr) {
        throw new MigrationHardStopError(
          'INVALID_SNAPSHOT_COLLECTION_ARRAY',
          'Snapshot collections array contains an entry without name/documents.'
        );
      }
      for (const rawDoc of docsArr) {
        rawEntries.push({ collectionId: colName, rawDoc });
      }
    }
  } else {
    throw new MigrationHardStopError(
      'UNSUPPORTED_SNAPSHOT_FORMAT',
      'Snapshot JSON must contain top-level `documents` array or `collections` map/array.'
    );
  }

  /** @type {Map<string, Array<{
   *   collectionId: string,
   *   docId: string,
   *   docKey: string,
   *   destinationName: string,
   *   fields: Record<string, any>,
   *   canonicalSha256: string,
   *   rewrittenReferenceCount: number,
   *   sourceMetadata: { name: string | null, createTime: string | null, updateTime: string | null }
   * }>>} */
  const docsByCollection = new Map();
  for (const colName of allowedCollections.keys()) {
    docsByCollection.set(colName, []);
  }

  const seenKeys = new Set();
  let totalRewrittenReferences = 0;

  for (const { collectionId: containerCol, rawDoc } of rawEntries) {
    if (!rawDoc || typeof rawDoc !== 'object') {
      throw new MigrationHardStopError('INVALID_SNAPSHOT_DOC', 'Snapshot contains non-object document entry.');
    }

    let collectionId = containerCol;
    let docId = '';

    if (typeof rawDoc.name === 'string' && rawDoc.name.trim()) {
      const trimmedName = rawDoc.name.trim();
      if (!trimmedName.startsWith(sourcePrefix)) {
        throw new MigrationHardStopError(
          'INVALID_SOURCE_DOC_NAME',
          `Document name "${trimmedName}" does not match expected source prefix "${sourcePrefix}".`
        );
      }
      const rel = trimmedName.slice(sourcePrefix.length);
      const parts = rel.split('/');
      if (parts.length !== 2) {
        throw new MigrationHardStopError(
          'SUBCOLLECTION_OR_INVALID_PATH',
          `Expected root collection/doc path (2 segments), got "${rel}" (${parts.length} segments).`
        );
      }
      if (collectionId && collectionId !== parts[0]) {
        throw new MigrationHardStopError(
          'COLLECTION_PATH_MISMATCH',
          `Container collection "${collectionId}" disagrees with document name collection "${parts[0]}".`
        );
      }
      collectionId = parts[0];
      docId = parts[1];
    } else if (typeof rawDoc.relativePath === 'string' || typeof rawDoc.path === 'string') {
      const rel = String(rawDoc.relativePath || rawDoc.path).replace(/^\/+|\/+$/g, '');
      const parts = rel.split('/');
      if (parts.length !== 2) {
        throw new MigrationHardStopError(
          'SUBCOLLECTION_OR_INVALID_PATH',
          `Expected root collection/doc path (2 segments), got "${rel}".`
        );
      }
      collectionId = collectionId || parts[0];
      docId = parts[1];
    } else {
      collectionId = collectionId || String(rawDoc.collectionId || rawDoc.collection || '').trim();
      docId = String(rawDoc.docId || rawDoc.documentId || rawDoc.id || '').trim();
    }

    if (!collectionId || !docId || docId.includes('/')) {
      throw new MigrationHardStopError(
        'MISSING_DOC_IDENTIFIER',
        `Unable to resolve valid collectionId/docId for snapshot entry.`
      );
    }

    if (!allowedCollections.has(collectionId)) {
      throw new MigrationHardStopError(
        'UNEXPECTED_COLLECTION',
        `Snapshot contains unexpected collection "${collectionId}" not defined in the 8-wave plan.`
      );
    }

    const docKey = `${collectionId}/${docId}`;
    if (seenKeys.has(docKey)) {
      throw new MigrationHardStopError(
        'DUPLICATE_DOCUMENT_KEY',
        `Snapshot contains duplicate document key "${docKey}".`
      );
    }
    seenKeys.add(docKey);

    const rawFields = rawDoc.fields === undefined ? {} : rawDoc.fields;
    const { fields: destFields, rewrittenReferenceCount } = prepareFieldsForDestination(rawFields, {
      sourcePrefix,
      destPrefix,
      docKey,
    });
    totalRewrittenReferences += rewrittenReferenceCount;

    const { sha256: canonicalSha256 } = computeCanonicalFieldsHash(rawFields, {
      sourcePrefix,
      destPrefix,
      mode: 'source',
      docKey,
    });

    docsByCollection.get(collectionId).push({
      collectionId,
      docId,
      docKey,
      destinationName: `${destPrefix}${collectionId}/${docId}`,
      fields: destFields,
      canonicalSha256,
      rewrittenReferenceCount,
      sourceMetadata: {
        name: typeof rawDoc.name === 'string' ? rawDoc.name : null,
        createTime: typeof rawDoc.createTime === 'string' ? rawDoc.createTime : null,
        updateTime: typeof rawDoc.updateTime === 'string' ? rawDoc.updateTime : null,
      },
    });
  }

  // Deterministic stable sort by docId inside every collection
  for (const [, docs] of docsByCollection.entries()) {
    docs.sort((a, b) => compareStableStrings(a.docId, b.docId));
  }

  // Validate per-collection and total counts
  let totalDocuments = 0;
  for (const [colName, meta] of allowedCollections.entries()) {
    const count = docsByCollection.get(colName).length;
    totalDocuments += count;
    if (strictExpectedCounts && count !== meta.expectedCount) {
      throw new MigrationHardStopError(
        'COLLECTION_COUNT_MISMATCH',
        `Collection "${colName}" count mismatch: expected ${meta.expectedCount}, found ${count}.`
      );
    }
  }

  const manifestTotalDocs =
    manifestJson?.totalDocuments ?? manifestJson?.totals?.documents ?? manifestJson?.documentCount;
  if (typeof manifestTotalDocs === 'number' && manifestTotalDocs !== totalDocuments) {
    throw new MigrationHardStopError(
      'MANIFEST_DOC_COUNT_MISMATCH',
      `Manifest totalDocuments (${manifestTotalDocs}) disagrees with snapshot (${totalDocuments}).`
    );
  }

  const manifestTotalCols =
    manifestJson?.totalCollections ?? manifestJson?.totals?.collections ?? manifestJson?.collectionCount;
  if (typeof manifestTotalCols === 'number' && manifestTotalCols !== allowedCollections.size) {
    throw new MigrationHardStopError(
      'MANIFEST_COLLECTION_COUNT_MISMATCH',
      `Manifest totalCollections (${manifestTotalCols}) disagrees with wave plan (${allowedCollections.size}).`
    );
  }

  return {
    sourceProject,
    sourceDatabase,
    destProject,
    destDatabase,
    sourcePrefix,
    destPrefix,
    snapshotSha256: actualSnapshotSha256,
    totalCollections: allowedCollections.size,
    totalDocuments,
    totalRewrittenReferences,
    docsByCollection,
    waves,
  };
}

/**
 * Builds one Firestore REST `documents:commit` write operation for a document.
 * ALWAYS enforces `currentDocument: { exists: false }` so existing documents
 * can never be overwritten.
 *
 * @param {{ destinationName: string, fields: Record<string, any> }} docEntry
 */
export function buildCreateOnlyWrite(docEntry) {
  return {
    update: {
      name: docEntry.destinationName,
      fields: docEntry.fields,
    },
    currentDocument: { exists: false },
  };
}

/**
 * Partitions an ordered list of documents into commit batches obeying BOTH:
 * - maxDocs <= 50
 * - UTF-8 JSON byte length of `{ "writes": [...] }` <= 4 MiB
 *
 * Hard-stops if any single document write exceeds `maxBytes`.
 *
 * @param {Array<any>} docs
 * @param {{ maxDocs?: number, maxBytes?: number }} [limits]
 */
export function buildCommitBatches(docs, limits = {}) {
  const maxDocs = limits.maxDocs ?? MAX_BATCH_DOCS;
  const maxBytes = limits.maxBytes ?? MAX_BATCH_BYTES;

  if (maxDocs < 1 || maxDocs > MAX_BATCH_DOCS) {
    throw new MigrationHardStopError(
      'INVALID_BATCH_LIMIT',
      `maxDocs must be between 1 and ${MAX_BATCH_DOCS}.`
    );
  }
  if (maxBytes < 256 || maxBytes > MAX_BATCH_BYTES) {
    throw new MigrationHardStopError(
      'INVALID_BYTE_LIMIT',
      `maxBytes must be between 256 and ${MAX_BATCH_BYTES}.`
    );
  }

  /** @type {Array<{ docs: Array<any>, writes: Array<any>, payloadJson: string, byteLength: number }>} */
  const batches = [];
  let currentDocs = [];
  let currentWrites = [];
  // Wrapper `{ "writes": [] }` = `{"writes":[]}` (13 bytes)
  const WRAPPER_BYTES = Buffer.byteLength('{"writes":[]}', 'utf-8');
  let currentBytes = WRAPPER_BYTES;

  for (const docEntry of docs) {
    const writeObj = buildCreateOnlyWrite(docEntry);
    const writeJson = JSON.stringify(writeObj);
    const writeBytes = Buffer.byteLength(writeJson, 'utf-8');

    const singlePayloadBytes = WRAPPER_BYTES + writeBytes;
    if (singlePayloadBytes > maxBytes) {
      throw new MigrationHardStopError(
        'SINGLE_DOC_EXCEEDS_BATCH_BYTE_LIMIT',
        `Document ${docEntry.docKey} commit payload (${singlePayloadBytes} bytes) exceeds max batch limit (${maxBytes} bytes).`
      );
    }

    const commaBytes = currentWrites.length > 0 ? 1 : 0;
    const projectedBytes = currentBytes + commaBytes + writeBytes;

    if (currentWrites.length > 0 && (currentWrites.length >= maxDocs || projectedBytes > maxBytes)) {
      const payloadJson = JSON.stringify({ writes: currentWrites });
      const byteLength = Buffer.byteLength(payloadJson, 'utf-8');
      if (byteLength > maxBytes || currentWrites.length > maxDocs) {
        throw new MigrationHardStopError(
          'BATCH_LIMIT_INVARIANT_VIOLATION',
          `Internal invariant failure: batch has ${currentWrites.length} docs and ${byteLength} bytes.`
        );
      }
      batches.push({ docs: currentDocs, writes: currentWrites, payloadJson, byteLength });
      currentDocs = [];
      currentWrites = [];
      currentBytes = WRAPPER_BYTES;
    }

    const nextComma = currentWrites.length > 0 ? 1 : 0;
    currentDocs.push(docEntry);
    currentWrites.push(writeObj);
    currentBytes += nextComma + writeBytes;
  }

  if (currentWrites.length > 0) {
    const payloadJson = JSON.stringify({ writes: currentWrites });
    const byteLength = Buffer.byteLength(payloadJson, 'utf-8');
    if (byteLength > maxBytes || currentWrites.length > maxDocs) {
      throw new MigrationHardStopError(
        'BATCH_LIMIT_INVARIANT_VIOLATION',
        `Internal invariant failure: final batch has ${currentWrites.length} docs and ${byteLength} bytes.`
      );
    }
    batches.push({ docs: currentDocs, writes: currentWrites, payloadJson, byteLength });
  }

  return batches;
}

/**
 * Ensures checkpoint file path is outside the Git repository root unless explicitly
 * allowed (for isolated offline temp-dir unit tests).
 * @param {string} checkpointPath
 * @param {string} repoRoot
 * @param {boolean} allowInsideRepo
 */
export function assertCheckpointOutsideRepo(checkpointPath, repoRoot, allowInsideRepo = false) {
  if (allowInsideRepo) return;
  const resolvedCheckpoint = path.resolve(checkpointPath);
  const resolvedRepo = path.resolve(repoRoot);
  const rel = path.relative(resolvedRepo, resolvedCheckpoint);
  const isInside = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  if (isInside) {
    throw new MigrationHardStopError(
      'CHECKPOINT_INSIDE_GIT_REPO',
      `Checkpoint path "${resolvedCheckpoint}" must be outside the Git repository ("${resolvedRepo}").`
    );
  }
}

/**
 * Creates a fresh checkpoint structure.
 */
export function createEmptyCheckpoint(validated) {
  return {
    schemaVersion: 1,
    snapshotSha256: validated.snapshotSha256,
    sourceProject: validated.sourceProject,
    sourceDatabase: validated.sourceDatabase,
    destProject: validated.destProject,
    destDatabase: validated.destDatabase,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    destinationEmptyCheckedAt: null,
    completedWaves: [],
    verifiedDocuments: {},
  };
}

/**
 * Loads and validates an existing checkpoint or creates a new one.
 * Hard-stops if an existing checkpoint belongs to a different snapshot/source/destination.
 */
export function loadOrInitCheckpoint(checkpointPath, validated) {
  if (!fs.existsSync(checkpointPath)) {
    return { checkpoint: createEmptyCheckpoint(validated), existed: false };
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(checkpointPath, 'utf-8'));
  } catch (err) {
    throw new MigrationHardStopError(
      'CHECKPOINT_INVALID_JSON',
      `Failed to parse checkpoint file "${checkpointPath}": ${err instanceof Error ? err.message : String(err)}`
    );
  }
  if (
    parsed.snapshotSha256 !== validated.snapshotSha256 ||
    parsed.sourceProject !== validated.sourceProject ||
    parsed.sourceDatabase !== validated.sourceDatabase ||
    parsed.destProject !== validated.destProject ||
    parsed.destDatabase !== validated.destDatabase
  ) {
    throw new MigrationHardStopError(
      'CHECKPOINT_IDENTITY_MISMATCH',
      `Existing checkpoint at "${checkpointPath}" does not match current snapshot SHA-256 or source/destination project/database.`
    );
  }
  if (!parsed.verifiedDocuments || typeof parsed.verifiedDocuments !== 'object') {
    parsed.verifiedDocuments = {};
  }
  if (!Array.isArray(parsed.completedWaves)) {
    parsed.completedWaves = [];
  }
  return { checkpoint: parsed, existed: true };
}

/**
 * Atomically writes checkpoint JSON to disk (`.tmp` + rename).
 * Never contains tokens or credentials.
 */
export function saveCheckpointAtomic(checkpointPath, checkpoint) {
  checkpoint.updatedAt = new Date().toISOString();
  const dir = path.dirname(checkpointPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${checkpointPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(checkpoint, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmpPath, checkpointPath);
}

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

/**
 * Acquires a short-lived OAuth2 access token via Google Application Default Credentials
 * (`gcloud auth application-default print-access-token --quiet`).
 *
 * Cross-platform invocation:
 * - Windows (`win32`): executes `gcloud.cmd` via `process.env.ComSpec` (fallback `cmd.exe`)
 *   using fixed, hardcoded arguments with `shell` disabled (no string interpolation).
 * - Linux/macOS: executes `gcloud` directly with fixed arguments.
 *
 * Never logs, persists, or leaks access tokens into error messages or stack traces.
 */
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

      throw new MigrationHardStopError(
        'ADC_TOKEN_ACQUISITION_FAILED',
        `Failed to acquire Google ADC access token via gcloud (${reason}). Run "gcloud auth application-default login" first.`
      );
    }

    const token = String(stdout ?? '').trim();
    if (!token || /\s/.test(token) || /[^\x21-\x7E]/.test(token)) {
      throw new MigrationHardStopError(
        'ADC_TOKEN_ACQUISITION_FAILED',
        'Google ADC returned an empty or malformed access token. Run "gcloud auth application-default login" first.'
      );
    }

    cachedToken = token;
    // Refresh proactively after 40 minutes (typical expiry is 60 minutes)
    cachedExpiresAtMs = nowImpl() + cacheTtlMs;
    return cachedToken;
  };
}

/**
 * Bounded exponential backoff with deterministic/random jitter.
 */
export function computeBackoffMs(attemptIndex, baseMs = DEFAULT_BACKOFF_BASE_MS, maxMs = DEFAULT_BACKOFF_MAX_MS, jitterFactor = 0.25) {
  const exp = Math.min(maxMs, baseMs * Math.pow(2, attemptIndex));
  const jitter = Math.floor(exp * jitterFactor * Math.random());
  return Math.min(maxMs, exp + jitter);
}

/**
 * Default sleep helper (injectable in offline tests).
 * @param {number} ms
 */
export function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes fetch with strict AbortController timeout and never leaks Authorization headers.
 */
async function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (err) {
    const isTimeout =
      controller.signal.aborted ||
      err?.name === 'AbortError' ||
      err?.name === 'TimeoutError' ||
      /timed?\s*out|abort/i.test(String(err?.message || ''));
    const wrapped = new Error(isTimeout ? `HTTP timeout after ${timeoutMs}ms` : `Network error: ${err?.message || 'unknown'}`);
    wrapped.isTimeout = isTimeout;
    wrapped.isNetworkError = true;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Builds destination Firestore REST v1 URLs.
 */
export function buildFirestoreRestUrls(destProject, destDatabase) {
  const baseDocsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    destProject
  )}/databases/${encodeURIComponent(destDatabase)}/documents`;
  return {
    baseDocsUrl,
    commitUrl: `${baseDocsUrl}:commit`,
    listCollectionIdsUrl: `${baseDocsUrl}:listCollectionIds`,
    documentUrl: (collectionId, docId) =>
      `${baseDocsUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(docId)}`,
  };
}

/**
 * Verifies destination database root has ZERO collections using `:listCollectionIds`.
 */
export async function assertDestinationRootEmpty({
  urls,
  getAccessToken,
  quotaProject,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const foundCollections = [];
  let pageToken = undefined;

  for (let page = 0; page < 50; page++) {
    const token = await getAccessToken();
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(quotaProject ? { 'x-goog-user-project': quotaProject } : {}),
    };
    const body = pageToken ? { pageSize: 200, pageToken } : { pageSize: 200 };
    const resp = await fetchWithTimeout(
      fetchImpl,
      urls.listCollectionIdsUrl,
      { method: 'POST', headers, body: JSON.stringify(body) },
      timeoutMs
    );

    if (!resp.ok) {
      throw new MigrationHardStopError(
        'LIST_COLLECTION_IDS_FAILED',
        `Destination :listCollectionIds failed with HTTP ${resp.status}.`
      );
    }

    const json = await resp.json();
    if (Array.isArray(json?.collectionIds)) {
      foundCollections.push(...json.collectionIds);
    }
    if (!json?.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  if (foundCollections.length > 0) {
    throw new MigrationHardStopError(
      'DESTINATION_NOT_EMPTY',
      `Destination root database is NOT empty. Found ${foundCollections.length} root collection(s): ${foundCollections.join(', ')}.`,
      { foundCollections }
    );
  }

  return { empty: true, collectionIds: [] };
}

/**
 * Fetches a single document from destination with bounded retries on transient errors.
 * Returns `{ exists: false }` on 404, or `{ exists: true, docJson }` on 200.
 */
async function getDestinationDocumentWithRetry({
  urls,
  collectionId,
  docId,
  getAccessToken,
  quotaProject,
  fetchImpl,
  sleepImpl,
  timeoutMs,
  maxRetries,
  backoffBaseMs,
  backoffMaxMs,
}) {
  const url = urls.documentUrl(collectionId, docId);
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const token = await getAccessToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        ...(quotaProject ? { 'x-goog-user-project': quotaProject } : {}),
      };
      const resp = await fetchWithTimeout(fetchImpl, url, { method: 'GET', headers }, timeoutMs);
      if (resp.status === 404) {
        return { exists: false, docJson: null };
      }
      if (resp.ok) {
        const docJson = await resp.json();
        return { exists: true, docJson };
      }
      if (RETRYABLE_HTTP_STATUSES.has(resp.status) && attempt < maxRetries) {
        await sleepImpl(computeBackoffMs(attempt, backoffBaseMs, backoffMaxMs));
        continue;
      }
      throw new MigrationHardStopError(
        'RECONCILE_GET_FAILED',
        `GET reconciliation for ${collectionId}/${docId} failed with HTTP ${resp.status}.`
      );
    } catch (err) {
      if (err instanceof MigrationHardStopError) throw err;
      if (attempt < maxRetries) {
        await sleepImpl(computeBackoffMs(attempt, backoffBaseMs, backoffMaxMs));
        continue;
      }
      throw new MigrationHardStopError(
        'RECONCILE_GET_EXHAUSTED',
        `GET reconciliation for ${collectionId}/${docId} failed after ${maxRetries + 1} attempts: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  throw new MigrationHardStopError('RECONCILE_GET_EXHAUSTED', `GET reconciliation failed for ${collectionId}/${docId}.`);
}

/**
 * Checks whether an HTTP response indicates an `ALREADY_EXISTS` / `FAILED_PRECONDITION`
 * conflict caused by `currentDocument: { exists: false }`.
 */
function isExistsPreconditionFailure(status, bodyText) {
  if (status === 409) return true;
  if (status === 400 && /ALREADY_EXISTS|FAILED_PRECONDITION|already exists/i.test(bodyText || '')) {
    return true;
  }
  return false;
}

/**
 * Marks a document as verified in the in-memory checkpoint.
 */
function recordVerifiedDoc(checkpoint, docEntry, destinationUpdateTime) {
  checkpoint.verifiedDocuments[docEntry.docKey] = {
    collectionId: docEntry.collectionId,
    docId: docEntry.docId,
    canonicalSha256: docEntry.canonicalSha256,
    destinationUpdateTime: destinationUpdateTime || null,
    sourceMetadata: docEntry.sourceMetadata,
    verifiedAt: new Date().toISOString(),
  };
}

/**
 * Commits a batch with strict create-only semantics (`exists: false`),
 * bounded exponential backoff, and mandatory GET + canonical SHA-256 reconciliation
 * whenever a commit times out, hits an ambiguous 5xx/network error, or gets 409.
 */
async function commitBatchWithReconciliation({
  initialBatchDocs,
  urls,
  validated,
  checkpoint,
  checkpointPath,
  getAccessToken,
  quotaProject,
  fetchImpl,
  sleepImpl,
  timeoutMs,
  maxRetries,
  backoffBaseMs,
  backoffMaxMs,
  maxBatchDocs,
  maxBatchBytes,
  logger,
}) {
  let pendingDocs = [...initialBatchDocs];
  let commitAttempts = 0;
  let totalReconciledExisting = 0;

  while (pendingDocs.length > 0) {
    // Rebuild commit payload for remaining unverified docs (always enforces limits & exists:false)
    const rebuiltBatches = buildCommitBatches(pendingDocs, {
      maxDocs: maxBatchDocs,
      maxBytes: maxBatchBytes,
    });
    if (rebuiltBatches.length !== 1) {
      throw new MigrationHardStopError(
        'UNEXPECTED_REBUILT_BATCH_SPLIT',
        `Expected 1 rebuilt batch for ${pendingDocs.length} pending docs, got ${rebuiltBatches.length}.`
      );
    }
    const batch = rebuiltBatches[0];

    // Defense-in-depth: assert every single write in payload carries currentDocument.exists === false
    for (const w of batch.writes) {
      if (w?.currentDocument?.exists !== false) {
        throw new MigrationHardStopError(
          'MISSING_EXISTS_FALSE_GUARD',
          'Refusing to send commit without currentDocument: { exists: false } on every write.'
        );
      }
    }

    let needReconcile = false;
    let retryableWithoutReconcile = false;
    let lastReason = '';

    try {
      const token = await getAccessToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(quotaProject ? { 'x-goog-user-project': quotaProject } : {}),
      };
      const resp = await fetchWithTimeout(
        fetchImpl,
        urls.commitUrl,
        { method: 'POST', headers, body: batch.payloadJson },
        timeoutMs
      );

      if (resp.ok) {
        const json = await resp.json();
        const writeResults = json?.writeResults;
        if (!Array.isArray(writeResults) || writeResults.length !== batch.docs.length) {
          throw new MigrationHardStopError(
            'WRITE_RESULTS_COUNT_MISMATCH',
            `Expected ${batch.docs.length} writeResults from documents:commit, got ${Array.isArray(writeResults) ? writeResults.length : 'non-array'}.`
          );
        }
        for (let i = 0; i < batch.docs.length; i++) {
          const wr = writeResults[i];
          if (!wr || typeof wr.updateTime !== 'string' || !wr.updateTime) {
            throw new MigrationHardStopError(
              'WRITE_RESULT_MISSING_UPDATE_TIME',
              `writeResults[${i}] for ${batch.docs[i].docKey} is missing updateTime.`
            );
          }
          recordVerifiedDoc(checkpoint, batch.docs[i], wr.updateTime);
        }
        saveCheckpointAtomic(checkpointPath, checkpoint);
        return {
          committedCount: batch.docs.length,
          reconciledExistingCount: totalReconciledExisting,
        };
      }

      const bodyText = await resp.text().catch(() => '');
      if (isExistsPreconditionFailure(resp.status, bodyText)) {
        needReconcile = true;
        lastReason = `HTTP ${resp.status} (exists:false precondition conflict)`;
      } else if (AMBIGUOUS_COMMIT_STATUSES.has(resp.status)) {
        needReconcile = true;
        lastReason = `HTTP ${resp.status} (ambiguous server status)`;
      } else if (resp.status === 429) {
        retryableWithoutReconcile = true;
        lastReason = 'HTTP 429 (rate limited)';
      } else {
        throw new MigrationHardStopError(
          'COMMIT_HTTP_ERROR',
          `documents:commit failed with non-retryable HTTP ${resp.status}: ${bodyText.slice(0, 300)}`
        );
      }
    } catch (err) {
      if (err instanceof MigrationHardStopError) throw err;
      // Timeout or mid-flight network error: commit outcome is unknown -> MUST reconcile via GET
      needReconcile = true;
      lastReason = err instanceof Error ? err.message : String(err);
    }

    if (needReconcile) {
      logger.warn(
        `[Reconcile] Batch (${batch.docs.length} docs) encountered "${lastReason}". Verifying each document via GET + canonical SHA-256 before any retry...`
      );
      const stillMissing = [];
      let newlyVerified = 0;

      for (const docEntry of batch.docs) {
        const getRes = await getDestinationDocumentWithRetry({
          urls,
          collectionId: docEntry.collectionId,
          docId: docEntry.docId,
          getAccessToken,
          quotaProject,
          fetchImpl,
          sleepImpl,
          timeoutMs,
          maxRetries,
          backoffBaseMs,
          backoffMaxMs,
        });

        if (!getRes.exists) {
          stillMissing.push(docEntry);
          continue;
        }

        const { sha256: destSha256 } = computeCanonicalFieldsHash(getRes.docJson?.fields, {
          sourcePrefix: validated.sourcePrefix,
          destPrefix: validated.destPrefix,
          mode: 'destination',
          docKey: docEntry.docKey,
        });

        if (destSha256 !== docEntry.canonicalSha256) {
          saveCheckpointAtomic(checkpointPath, checkpoint);
          throw new MigrationHardStopError(
            'HASH_MISMATCH_ON_EXISTING_DOCUMENT',
            `HARD STOP: Destination document "${docEntry.docKey}" already exists with a DIFFERENT canonical SHA-256 (expected ${docEntry.canonicalSha256}, found ${destSha256}). Refusing to overwrite.`,
            {
              docKey: docEntry.docKey,
              expectedSha256: docEntry.canonicalSha256,
              actualSha256: destSha256,
            }
          );
        }

        // Exact hash match -> already committed cleanly; record in checkpoint and do NOT retry
        recordVerifiedDoc(checkpoint, docEntry, getRes.docJson?.updateTime || null);
        newlyVerified += 1;
        totalReconciledExisting += 1;
      }

      if (newlyVerified > 0) {
        saveCheckpointAtomic(checkpointPath, checkpoint);
      }

      pendingDocs = stillMissing;
      if (pendingDocs.length === 0) {
        logger.info(
          `[Reconcile] All ${batch.docs.length} documents in batch confirmed present with exact canonical SHA-256 match.`
        );
        return {
          committedCount: 0,
          reconciledExistingCount: totalReconciledExisting,
        };
      }
    } else if (!retryableWithoutReconcile) {
      throw new MigrationHardStopError('UNEXPECTED_COMMIT_STATE', `Unhandled commit state: ${lastReason}`);
    }

    if (commitAttempts >= maxRetries) {
      saveCheckpointAtomic(checkpointPath, checkpoint);
      throw new MigrationHardStopError(
        'COMMIT_RETRIES_EXHAUSTED',
        `documents:commit failed after ${maxRetries + 1} attempts (${pendingDocs.length} doc(s) still pending). Last reason: ${lastReason}`
      );
    }

    const delayMs = computeBackoffMs(commitAttempts, backoffBaseMs, backoffMaxMs);
    commitAttempts += 1;
    logger.warn(
      `[Retry ${commitAttempts}/${maxRetries}] Waiting ${delayMs}ms before retrying ${pendingDocs.length} unverified doc(s)...`
    );
    await sleepImpl(delayMs);
  }

  return { committedCount: 0, reconciledExistingCount: totalReconciledExisting };
}

export const LOCKED_EXECUTE_IDENTITIES = Object.freeze({
  sourceProject: EXPECTED_SOURCE_PROJECT,
  sourceDatabase: EXPECTED_SOURCE_DATABASE,
  destProject: EXPECTED_DEST_PROJECT,
  destDatabase: EXPECTED_DEST_DATABASE,
});

export const IDENTITY_OVERRIDE_CLI_FLAGS = Object.freeze([
  '--source-project',
  '--source-database',
  '--dest-project',
  '--dest-database',
]);

/**
 * Hard-locks all four migration identities and destination confirmation in EXECUTE mode.
 * Must run BEFORE ADC token acquisition, ANY Firestore REST HTTP request,
 * ANY checkpoint creation/modification, or ANY write operation.
 */
export function assertLockedExecuteIdentities({
  sourceProject,
  sourceDatabase,
  destProject,
  destDatabase,
  confirmDestination,
}) {
  if (sourceProject !== EXPECTED_SOURCE_PROJECT) {
    throw new MigrationHardStopError(
      'LOCKED_SOURCE_PROJECT_MISMATCH',
      `EXECUTE mode source project is hard-locked to "${EXPECTED_SOURCE_PROJECT}"; received "${sourceProject}".`
    );
  }
  if (sourceDatabase !== EXPECTED_SOURCE_DATABASE) {
    throw new MigrationHardStopError(
      'LOCKED_SOURCE_DATABASE_MISMATCH',
      `EXECUTE mode source database is hard-locked to "${EXPECTED_SOURCE_DATABASE}"; received "${sourceDatabase}".`
    );
  }
  if (destProject !== EXPECTED_DEST_PROJECT) {
    throw new MigrationHardStopError(
      'LOCKED_DEST_PROJECT_MISMATCH',
      `EXECUTE mode destination project is hard-locked to "${EXPECTED_DEST_PROJECT}"; received "${destProject}".`
    );
  }
  if (destDatabase !== EXPECTED_DEST_DATABASE) {
    throw new MigrationHardStopError(
      'LOCKED_DEST_DATABASE_MISMATCH',
      `EXECUTE mode destination database is hard-locked to "${EXPECTED_DEST_DATABASE}"; received "${destDatabase}".`
    );
  }
  if (confirmDestination !== EXPECTED_DEST_PROJECT) {
    throw new MigrationHardStopError(
      'MISSING_DESTINATION_CONFIRMATION',
      `EXECUTE mode requires --confirm-destination ${EXPECTED_DEST_PROJECT}; received "${confirmDestination}".`
    );
  }
}

/**
 * Main orchestrated migration engine (supports both offline `--dry-run` and live `--execute`,
 * and full dependency injection for offline automated tests).
 */
export async function runMigration(options) {
  const {
    snapshotPath = DEFAULT_SNAPSHOT_PATH,
    manifestPath = DEFAULT_MANIFEST_PATH,
    checkpointPath = DEFAULT_CHECKPOINT_PATH,
    expectedSnapshotSha256 = EXPECTED_SNAPSHOT_SHA256,
    sourceProject = EXPECTED_SOURCE_PROJECT,
    sourceDatabase = EXPECTED_SOURCE_DATABASE,
    destProject = EXPECTED_DEST_PROJECT,
    destDatabase = EXPECTED_DEST_DATABASE,
    waves = WAVES,
    selectedWaves = null, // array of wave numbers (1..8) or null for all
    execute = false,
    confirmDestination = '',
    resume = false,
    quotaProject = '',
    maxBatchDocs = MAX_BATCH_DOCS,
    maxBatchBytes = MAX_BATCH_BYTES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
    backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
    strictExpectedCounts = true,
    allowCheckpointInsideRepo = false,
    repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'),
    fetchImpl = fetch,
    getAccessToken = createAdcTokenProvider(),
    sleepImpl = defaultSleep,
    logger = console,
  } = options;

  // 0. In EXECUTE mode, hard-lock all 4 identities + confirmation BEFORE any token,
  //    network, snapshot, or checkpoint operation can occur.
  if (execute) {
    assertLockedExecuteIdentities({
      sourceProject,
      sourceDatabase,
      destProject,
      destDatabase,
      confirmDestination,
    });
  }

  const effectiveSourceProject = execute ? EXPECTED_SOURCE_PROJECT : sourceProject;
  const effectiveSourceDatabase = execute ? EXPECTED_SOURCE_DATABASE : sourceDatabase;
  const effectiveDestProject = execute ? EXPECTED_DEST_PROJECT : destProject;
  const effectiveDestDatabase = execute ? EXPECTED_DEST_DATABASE : destDatabase;

  // 1. Validate checkpoint path is strictly outside Git repo
  assertCheckpointOutsideRepo(checkpointPath, repoRoot, allowCheckpointInsideRepo);

  // 2. Load & validate snapshot + manifest + SHA-256 + canonical hashes offline
  const validated = loadAndValidateSnapshotAndManifest({
    snapshotPath,
    manifestPath,
    expectedSnapshotSha256,
    sourceProject: effectiveSourceProject,
    sourceDatabase: effectiveSourceDatabase,
    destProject: effectiveDestProject,
    destDatabase: effectiveDestDatabase,
    waves,
    strictExpectedCounts,
  });

  // 3. Determine target waves
  const waveNumbersToRun =
    Array.isArray(selectedWaves) && selectedWaves.length > 0
      ? selectedWaves
      : waves.map((w) => w.wave);

  for (const wn of waveNumbersToRun) {
    if (!waves.some((w) => w.wave === wn)) {
      throw new MigrationHardStopError('INVALID_WAVE_NUMBER', `Invalid wave number: ${wn}`);
    }
  }

  // 4. Load or initialize external checkpoint
  const { checkpoint, existed: checkpointExisted } = loadOrInitCheckpoint(checkpointPath, validated);
  const previouslyVerifiedCount = Object.keys(checkpoint.verifiedDocuments).length;

  // Validate any previously verified checkpoint hashes match current snapshot
  for (const [docKey, cpEntry] of Object.entries(checkpoint.verifiedDocuments)) {
    const colDocs = validated.docsByCollection.get(cpEntry.collectionId);
    const snapDoc = colDocs?.find((d) => d.docKey === docKey);
    if (!snapDoc || snapDoc.canonicalSha256 !== cpEntry.canonicalSha256) {
      throw new MigrationHardStopError(
        'CHECKPOINT_DOC_HASH_DRIFT',
        `Checkpoint entry for "${docKey}" does not match current snapshot canonical SHA-256.`
      );
    }
  }

  const planSummary = {
    mode: execute ? 'EXECUTE' : 'DRY_RUN',
    source: `${validated.sourceProject}/${validated.sourceDatabase}`,
    destination: `${validated.destProject}/${validated.destDatabase}`,
    snapshotSha256: validated.snapshotSha256,
    totalCollections: validated.totalCollections,
    totalDocuments: validated.totalDocuments,
    totalRewrittenReferences: validated.totalRewrittenReferences,
    previouslyVerifiedCount,
    selectedWaves: waveNumbersToRun,
    wavesReport: [],
  };

  // Dry-run mode: compute full batch plan offline with ZERO network calls
  if (!execute) {
    for (const wn of waveNumbersToRun) {
      const waveDef = waves.find((w) => w.wave === wn);
      const colReports = [];
      for (const colDef of waveDef.collections) {
        const allDocs = validated.docsByCollection.get(colDef.name) || [];
        const pending = allDocs.filter((d) => !checkpoint.verifiedDocuments[d.docKey]);
        const batches = buildCommitBatches(pending, {
          maxDocs: maxBatchDocs,
          maxBytes: maxBatchBytes,
        });
        colReports.push({
          collection: colDef.name,
          totalDocs: allDocs.length,
          skippedAlreadyVerified: allDocs.length - pending.length,
          pendingDocs: pending.length,
          batchCount: batches.length,
          maxBatchDocsInWave: batches.reduce((m, b) => Math.max(m, b.docs.length), 0),
          maxBatchBytesInWave: batches.reduce((m, b) => Math.max(m, b.byteLength), 0),
        });
      }
      planSummary.wavesReport.push({ wave: wn, collections: colReports });
    }
    return { ok: true, dryRun: true, summary: planSummary, checkpoint };
  }

  // Defense-in-depth re-assertion of locked identities before any network call
  assertLockedExecuteIdentities({
    sourceProject: validated.sourceProject,
    sourceDatabase: validated.sourceDatabase,
    destProject: validated.destProject,
    destDatabase: validated.destDatabase,
    confirmDestination,
  });

  if (checkpointExisted && previouslyVerifiedCount > 0 && !resume) {
    throw new MigrationHardStopError(
      'CHECKPOINT_EXISTS_WITHOUT_RESUME',
      `Checkpoint "${checkpointPath}" already has ${previouslyVerifiedCount} verified document(s). Pass --resume to continue safely.`
    );
  }

  const urls = buildFirestoreRestUrls(EXPECTED_DEST_PROJECT, EXPECTED_DEST_DATABASE);

  // 5. Before the very first write (no prior verified docs), verify destination root is 100% empty
  if (previouslyVerifiedCount === 0) {
    logger.info(
      `[Preflight] Checking destination ${EXPECTED_DEST_PROJECT}/${EXPECTED_DEST_DATABASE} root via :listCollectionIds...`
    );
    await assertDestinationRootEmpty({
      urls,
      getAccessToken,
      quotaProject,
      fetchImpl,
      timeoutMs,
    });
    checkpoint.destinationEmptyCheckedAt = new Date().toISOString();
    saveCheckpointAtomic(checkpointPath, checkpoint);
    logger.info('[Preflight] Destination root confirmed 100% empty (0 collections).');
  } else {
    logger.info(
      `[Resume] Loaded verified checkpoint (${previouslyVerifiedCount} docs already verified). Skipping already-verified documents.`
    );
  }

  // 6. Execute selected waves in order
  for (const wn of waveNumbersToRun) {
    const waveDef = waves.find((w) => w.wave === wn);
    logger.info(`\n=== WAVE ${wn} START ===`);
    const colReports = [];

    for (const colDef of waveDef.collections) {
      const allDocs = validated.docsByCollection.get(colDef.name) || [];
      const pending = allDocs.filter((d) => !checkpoint.verifiedDocuments[d.docKey]);
      const skipped = allDocs.length - pending.length;

      const batches = buildCommitBatches(pending, {
        maxDocs: maxBatchDocs,
        maxBytes: maxBatchBytes,
      });

      let committed = 0;
      let reconciledExisting = 0;

      for (let bIdx = 0; bIdx < batches.length; bIdx++) {
        const batch = batches[bIdx];
        logger.info(
          `[Wave ${wn}][${colDef.name}] Batch ${bIdx + 1}/${batches.length}: ${batch.docs.length} docs (${batch.byteLength} bytes)...`
        );
        const res = await commitBatchWithReconciliation({
          initialBatchDocs: batch.docs,
          urls,
          validated,
          checkpoint,
          checkpointPath,
          getAccessToken,
          quotaProject,
          fetchImpl,
          sleepImpl,
          timeoutMs,
          maxRetries,
          backoffBaseMs,
          backoffMaxMs,
          maxBatchDocs,
          maxBatchBytes,
          logger,
        });
        committed += res.committedCount;
        reconciledExisting += res.reconciledExistingCount;
      }

      // Post-collection verification against checkpoint
      const verifiedInCol = allDocs.filter((d) => Boolean(checkpoint.verifiedDocuments[d.docKey])).length;
      if (verifiedInCol !== allDocs.length) {
        throw new MigrationHardStopError(
          'POST_COLLECTION_COUNT_MISMATCH',
          `Collection "${colDef.name}" verified count (${verifiedInCol}) does not equal snapshot count (${allDocs.length}).`
        );
      }

      colReports.push({
        collection: colDef.name,
        totalDocs: allDocs.length,
        skippedAlreadyVerified: skipped,
        committedNow: committed,
        reconciledExisting,
        verifiedTotal: verifiedInCol,
        batchCount: batches.length,
      });
    }

    if (!checkpoint.completedWaves.includes(wn)) {
      checkpoint.completedWaves.push(wn);
      checkpoint.completedWaves.sort((a, b) => a - b);
      saveCheckpointAtomic(checkpointPath, checkpoint);
    }

    planSummary.wavesReport.push({ wave: wn, collections: colReports });
    logger.info(`=== WAVE ${wn} VERIFIED & CHECKPOINTED ===`);
  }

  return { ok: true, dryRun: false, summary: planSummary, checkpoint };
}

/**
 * CLI argument parser.
 * @param {string[]} argv
 */
export function parseCliArgs(argv) {
  const args = {
    snapshotPath: DEFAULT_SNAPSHOT_PATH,
    manifestPath: DEFAULT_MANIFEST_PATH,
    checkpointPath: DEFAULT_CHECKPOINT_PATH,
    expectedSnapshotSha256: EXPECTED_SNAPSHOT_SHA256,
    sourceProject: EXPECTED_SOURCE_PROJECT,
    sourceDatabase: EXPECTED_SOURCE_DATABASE,
    destProject: EXPECTED_DEST_PROJECT,
    destDatabase: EXPECTED_DEST_DATABASE,
    selectedWaves: null,
    execute: false,
    confirmDestination: '',
    resume: false,
    quotaProject: '',
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxRetries: DEFAULT_MAX_RETRIES,
    help: false,
  };

  /** @type {string[]} */
  const identityOverrideFlagsUsed = [];

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new MigrationHardStopError('CLI_MISSING_VALUE', `Flag ${a} requires a value.`);
      }
      return argv[++i];
    };

    switch (a) {
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--snapshot':
        args.snapshotPath = next();
        break;
      case '--manifest':
        args.manifestPath = next();
        break;
      case '--checkpoint':
        args.checkpointPath = next();
        break;
      case '--expected-sha256':
        args.expectedSnapshotSha256 = next();
        break;
      case '--source-project':
        identityOverrideFlagsUsed.push(a);
        args.sourceProject = next();
        break;
      case '--source-database':
        identityOverrideFlagsUsed.push(a);
        args.sourceDatabase = next();
        break;
      case '--dest-project':
        identityOverrideFlagsUsed.push(a);
        args.destProject = next();
        break;
      case '--dest-database':
        identityOverrideFlagsUsed.push(a);
        args.destDatabase = next();
        break;
      case '--wave': {
        const val = next().trim().toLowerCase();
        if (val === 'all') {
          args.selectedWaves = null;
        } else {
          const parsed = val.split(',').map((s) => Number(s.trim()));
          if (parsed.some((n) => !Number.isInteger(n) || n < 1 || n > WAVES.length)) {
            throw new MigrationHardStopError('CLI_INVALID_WAVE', `Invalid --wave value: "${val}"`);
          }
          args.selectedWaves = parsed;
        }
        break;
      }
      case '--dry-run':
        args.execute = false;
        break;
      case '--execute':
        args.execute = true;
        break;
      case '--confirm-destination':
        args.confirmDestination = next();
        break;
      case '--resume':
        args.resume = true;
        break;
      case '--quota-project':
        args.quotaProject = next();
        break;
      case '--timeout-ms':
        args.timeoutMs = Number(next());
        break;
      case '--max-retries':
        args.maxRetries = Number(next());
        break;
      default:
        throw new MigrationHardStopError('CLI_UNKNOWN_FLAG', `Unknown CLI argument: ${a}`);
    }
  }

  // Hard-reject any identity override flag in EXECUTE mode (regardless of argument order or value)
  if (args.execute && !args.help) {
    if (identityOverrideFlagsUsed.length > 0) {
      throw new MigrationHardStopError(
        'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE',
        `Identity override flag(s) [${identityOverrideFlagsUsed.join(', ')}] are forbidden in --execute mode. Source (${EXPECTED_SOURCE_PROJECT}/${EXPECTED_SOURCE_DATABASE}) and destination (${EXPECTED_DEST_PROJECT}/${EXPECTED_DEST_DATABASE}) are hard-locked.`
      );
    }
    assertLockedExecuteIdentities({
      sourceProject: args.sourceProject,
      sourceDatabase: args.sourceDatabase,
      destProject: args.destProject,
      destDatabase: args.destDatabase,
      confirmDestination: args.confirmDestination,
    });
  }

  return args;
}

function printUsage() {
  console.log(`SmartExam Firestore Migration Importer v1 (REST documents:commit + Google ADC)

Locked EXECUTE Identities (immutable; override flags are forbidden with --execute):
  Source:      ${EXPECTED_SOURCE_PROJECT} / ${EXPECTED_SOURCE_DATABASE}
  Destination: ${EXPECTED_DEST_PROJECT} / ${EXPECTED_DEST_DATABASE}

Usage:
  # Offline validation & batch planning (DEFAULT — ZERO network/write calls):
  node scripts/firestore-migration/import-v1.mjs --dry-run --wave 1

  # Live wave execution (requires BOTH --execute AND --confirm-destination ${EXPECTED_DEST_PROJECT}):
  node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination ${EXPECTED_DEST_PROJECT} --wave 1

  # Resume subsequent wave or interrupted wave:
  node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination ${EXPECTED_DEST_PROJECT} --resume --wave 2

Options:
  --snapshot <path>              Source snapshot JSON (default: ${DEFAULT_SNAPSHOT_PATH})
  --manifest <path>              Source manifest JSON (default: ${DEFAULT_MANIFEST_PATH})
  --checkpoint <path>            External checkpoint JSON outside Git (default: ${DEFAULT_CHECKPOINT_PATH})
  --expected-sha256 <hex>        Expected snapshot SHA-256 (default: ${EXPECTED_SNAPSHOT_SHA256})
  --wave <1..8|1,2|all>          Wave number(s) to run (default: all)
  --dry-run                      Offline validation and batch plan only (default)
  --execute                      Perform Firestore REST writes (hard-locked identities; requires --confirm-destination ${EXPECTED_DEST_PROJECT})
  --confirm-destination <proj>   Must exactly equal locked destination project ID (${EXPECTED_DEST_PROJECT})
  --resume                       Resume from existing verified external checkpoint
  --quota-project <proj>         Optional x-goog-user-project header
  --timeout-ms <ms>              Per-request HTTP timeout (default: ${DEFAULT_TIMEOUT_MS})
  --max-retries <n>              Max bounded retries (default: ${DEFAULT_MAX_RETRIES})
`);
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const result = await runMigration(args);
  console.log('\n=== MIGRATION SUMMARY ===');
  console.log(JSON.stringify(result.summary, null, 2));
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main().catch((err) => {
    console.error('[MIGRATION STOPPED]', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
