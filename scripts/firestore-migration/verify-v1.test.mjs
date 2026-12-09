import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  ADC_GCLOUD_ARGS,
  ADC_TOKEN_CACHE_TTL_MS,
  ADC_TOKEN_TIMEOUT_MS,
  ADC_WINDOWS_CMD_ARGS,
  assertReadOnlyRequest,
  buildDatabaseBaseUrl,
  canonicalizeFieldsMap,
  canonicalizeFirestoreValue,
  compareDocumentFields,
  createAdcTokenProvider,
  EXPECTED_COLLECTION_COUNTS,
  EXPECTED_SNAPSHOT_SHA256,
  EXPECTED_TOTAL_COLLECTIONS,
  EXPECTED_TOTAL_DOCUMENTS,
  findSourceReferencePaths,
  loadAndValidateSnapshotBaseline,
  LOCKED_DEST_DATABASE,
  LOCKED_DEST_PROJECT,
  LOCKED_DEST_PREFIX,
  LOCKED_SOURCE_DATABASE,
  LOCKED_SOURCE_PROJECT,
  LOCKED_SOURCE_PREFIX,
  parseCliArgs,
  renderMarkdownReport,
  runPreflight,
  runReconciliation,
  sha256HexUpper,
  VerificationError,
} from './verify-v1.mjs';

const execFileAsync = promisify(execFile);
const VERIFY_SCRIPT_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'verify-v1.mjs'
);

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

const SRC_BASE_URL = buildDatabaseBaseUrl(LOCKED_SOURCE_PROJECT, LOCKED_SOURCE_DATABASE);
const DST_BASE_URL = buildDatabaseBaseUrl(LOCKED_DEST_PROJECT, LOCKED_DEST_DATABASE);

function makeDoc(prefix, collection, docId, fields, extra = {}) {
  return {
    name: `${prefix}${collection}/${docId}`,
    fields,
    createTime: extra.createTime || '2026-01-01T00:00:00Z',
    updateTime: extra.updateTime || '2026-01-01T00:00:00Z',
  };
}

/**
 * Generates a full 25-collection / 565-document baseline matching EXPECTED_COLLECTION_COUNTS
 * (keeping `uploaded_files` (48) and `uploadedFiles` (42) strictly distinct).
 */
function buildFull565BaselineCollections() {
  /** @type {Record<string, Array<{ id: string, fields: Record<string, any> }>>} */
  const cols = {};
  for (const [colName, count] of Object.entries(EXPECTED_COLLECTION_COUNTS)) {
    cols[colName] = Array.from({ length: count }, (_, i) => ({
      id: `${colName}_doc_${String(i + 1).padStart(3, '0')}`,
      fields: {
        seq: { integerValue: String(i + 1) },
        collectionTag: { stringValue: colName },
        active: { booleanValue: i % 2 === 0 },
        deletedAt: { nullValue: null },
      },
    }));
  }
  return cols;
}

/**
 * Writes a temp local snapshot (`documents` array schema per Phase 5.5C) + manifest
 * into an isolated OS temp directory outside the repository root.
 */
function createTempSnapshotFixture({
  collectionsMap,
  sourceProjectId = LOCKED_SOURCE_PROJECT,
  sourceDatabaseId = LOCKED_SOURCE_DATABASE,
  destProjectId = LOCKED_DEST_PROJECT,
  destDatabaseId = LOCKED_DEST_DATABASE,
  extraRawDocuments = [],
  corruptManifestSha = false,
  snapshotOverrideObj = null,
} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartexam-verify-test-'));
  const snapshotPath = path.join(dir, 'firestore-source-snapshot-v1.json');
  const manifestPath = path.join(dir, 'firestore-source-manifest-v1.json');
  const reportJsonPath = path.join(dir, 'firestore-reconciliation-v1.json');
  const reportMdPath = path.join(dir, 'firestore-reconciliation-v1.md');

  const documents = [];
  const expectedCounts = {};

  for (const [colName, docList] of Object.entries(collectionsMap || {})) {
    if (docList.length > 0) {
      expectedCounts[colName] = docList.length;
    }
    for (const d of docList) {
      documents.push({
        collection: colName,
        docId: d.id,
        name: `${LOCKED_SOURCE_PREFIX}${colName}/${d.id}`,
        fields: d.fields === undefined ? {} : d.fields,
      });
    }
  }
  for (const raw of extraRawDocuments) {
    documents.push(raw);
  }

  const snapshotObj = snapshotOverrideObj ?? {
    sourceProjectId,
    sourceDatabaseId,
    documents,
  };

  const snapshotText = JSON.stringify(snapshotObj, null, 2);
  fs.writeFileSync(snapshotPath, snapshotText, 'utf-8');
  const snapshotSha256 = sha256HexUpper(Buffer.from(snapshotText, 'utf-8'));

  const manifestObj = {
    source: {
      projectId: sourceProjectId,
      databaseId: sourceDatabaseId,
    },
    destination: {
      projectId: destProjectId,
      databaseId: destDatabaseId,
    },
    snapshotSha256: corruptManifestSha ? '0'.repeat(64) : snapshotSha256,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifestObj, null, 2), 'utf-8');

  return {
    dir,
    snapshotPath,
    manifestPath,
    reportJsonPath,
    reportMdPath,
    snapshotSha256,
    expectedCounts,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

/**
 * Strictly offline in-memory mock Firestore REST v1 server supporting both locked
 * source and destination databases, pagination, and fault injection.
 */
function createMockDualFirestore({
  sourceCollections = {},
  destCollections = {},
  collectionPageSize = 100,
  docPageSize = 200,
  onRequest = null,
} = {}) {
  const requests = [];

  function handleDb(dbMap, prefix, pathname, searchParams, method, body) {
    if (method === 'POST' && pathname.endsWith('/documents:listCollectionIds')) {
      const parsed = body ? JSON.parse(body) : {};
      const pageSize = Math.min(collectionPageSize, parsed.pageSize || collectionPageSize);
      const colNames = Object.keys(dbMap).sort();
      const startIdx = parsed.pageToken ? Number(parsed.pageToken.replace('col_page_', '')) : 0;
      const slice = colNames.slice(startIdx, startIdx + pageSize);
      const nextIdx = startIdx + slice.length;
      const resp = { collectionIds: slice };
      if (nextIdx < colNames.length) {
        resp.nextPageToken = `col_page_${nextIdx}`;
      }
      return { status: 200, json: resp };
    }

    if (method === 'GET') {
      const marker = '/documents/';
      const idx = pathname.indexOf(marker);
      const colId = decodeURIComponent(pathname.slice(idx + marker.length));
      const allDocs = dbMap[colId] || [];
      const pageSize = Math.min(docPageSize, Number(searchParams.get('pageSize') || docPageSize));
      const pageToken = searchParams.get('pageToken') || '';
      const startIdx = pageToken ? Number(pageToken.replace('doc_page_', '')) : 0;
      const slice = allDocs.slice(startIdx, startIdx + pageSize);
      const nextIdx = startIdx + slice.length;
      const resp = {};
      if (slice.length > 0) {
        resp.documents = slice.map((d) =>
          d.name
            ? d
            : makeDoc(prefix, colId, d.id, d.fields, {
                createTime: d.createTime,
                updateTime: d.updateTime,
              })
        );
      }
      if (nextIdx < allDocs.length) {
        resp.nextPageToken = `doc_page_${nextIdx}`;
      }
      return { status: 200, json: resp };
    }

    return { status: 405, json: { error: { message: 'Method not allowed in mock' } } };
  }

  const mockFetch = async (url, init = {}) => {
    const method = String(init.method || 'GET').toUpperCase();
    const parsedUrl = new URL(url);
    const reqRecord = {
      url,
      method,
      pathname: parsedUrl.pathname,
      searchParams: parsedUrl.searchParams,
      body: init.body,
      headers: init.headers,
      signal: init.signal,
    };
    requests.push(reqRecord);

    if (onRequest) {
      const override = await onRequest(reqRecord, requests.length);
      if (override) {
        if (override.throwError) {
          throw override.throwError;
        }
        return {
          status: override.status,
          headers: new Headers(override.headers || {}),
          text: async () =>
            typeof override.body === 'string'
              ? override.body
              : JSON.stringify(override.json ?? {}),
        };
      }
    }

    const originAndPath = `${parsedUrl.origin}${parsedUrl.pathname}`;
    let res;
    if (originAndPath.startsWith(SRC_BASE_URL)) {
      res = handleDb(
        sourceCollections,
        LOCKED_SOURCE_PREFIX,
        parsedUrl.pathname,
        parsedUrl.searchParams,
        method,
        init.body
      );
    } else if (originAndPath.startsWith(DST_BASE_URL)) {
      res = handleDb(
        destCollections,
        LOCKED_DEST_PREFIX,
        parsedUrl.pathname,
        parsedUrl.searchParams,
        method,
        init.body
      );
    } else {
      res = { status: 404, json: { error: { message: 'Unknown database in mock' } } };
    }

    return {
      status: res.status,
      headers: new Headers(),
      text: async () => JSON.stringify(res.json),
    };
  };

  return { mockFetch, requests };
}

// ============================================================================
// PART A (PHASE 5.5B PRESERVED): RECURSIVE FIRESTORE TYPED VALUE CANONICALIZATION
// ============================================================================

test('1. Canonicalize nullValue and distinguish it from missing field', () => {
  assert.deepEqual(canonicalizeFirestoreValue({ nullValue: null }), { $t: 'null' });

  const eq = compareDocumentFields(
    { deletedAt: { nullValue: null } },
    { deletedAt: { nullValue: null } }
  );
  assert.equal(eq.equal, true);

  const diff = compareDocumentFields({ deletedAt: { nullValue: null } }, {});
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['deletedAt']);
});

test('2. Canonicalize boolean false (falsy value preserved and distinct from missing/0/string)', () => {
  assert.deepEqual(canonicalizeFirestoreValue({ booleanValue: false }), {
    $t: 'boolean',
    v: false,
  });

  const eq = compareDocumentFields(
    { active: { booleanValue: false }, label: { stringValue: '' }, count: { integerValue: '0' } },
    { active: { booleanValue: false }, label: { stringValue: '' }, count: { integerValue: '0' } }
  );
  assert.equal(eq.equal, true);

  assert.equal(compareDocumentFields({ active: { booleanValue: false } }, {}).equal, false);
  assert.equal(
    compareDocumentFields(
      { active: { booleanValue: false } },
      { active: { stringValue: 'false' } }
    ).equal,
    false
  );
});

test('3. Canonicalize integerValue larger than Number.MAX_SAFE_INTEGER without precision loss', () => {
  const bigA = '9007199254740993';
  const bigB = '9007199254740992';
  const int64Max = '9223372036854775807';
  const int64Min = '-9223372036854775808';

  assert.deepEqual(canonicalizeFirestoreValue({ integerValue: bigA }), {
    $t: 'integer',
    v: '9007199254740993',
  });
  assert.deepEqual(canonicalizeFirestoreValue({ integerValue: int64Max }), {
    $t: 'integer',
    v: int64Max,
  });
  assert.deepEqual(canonicalizeFirestoreValue({ integerValue: int64Min }), {
    $t: 'integer',
    v: int64Min,
  });

  const diff = compareDocumentFields(
    { snowflakeId: { integerValue: bigA } },
    { snowflakeId: { integerValue: bigB } }
  );
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['snowflakeId']);

  const typeDiff = compareDocumentFields(
    { score: { integerValue: '10' } },
    { score: { doubleValue: 10 } }
  );
  assert.equal(typeDiff.equal, false);
  assert.deepEqual(typeDiff.differingFieldPaths, ['score']);
});

test('4. Canonicalize doubleValue (including NaN, Infinity, -Infinity, and -0)', () => {
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: 3.14159 }), {
    $t: 'double',
    v: 3.14159,
  });
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: 'NaN' }), {
    $t: 'double',
    v: 'NaN',
  });
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: Number.NaN }), {
    $t: 'double',
    v: 'NaN',
  });
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: 'Infinity' }), {
    $t: 'double',
    v: 'Infinity',
  });
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: '-Infinity' }), {
    $t: 'double',
    v: '-Infinity',
  });
  assert.deepEqual(canonicalizeFirestoreValue({ doubleValue: -0 }), {
    $t: 'double',
    v: 0,
  });

  const eq = compareDocumentFields(
    {
      a: { doubleValue: 'NaN' },
      b: { doubleValue: 'Infinity' },
      c: { doubleValue: '-Infinity' },
      d: { doubleValue: -0 },
    },
    {
      a: { doubleValue: Number.NaN },
      b: { doubleValue: Number.POSITIVE_INFINITY },
      c: { doubleValue: Number.NEGATIVE_INFINITY },
      d: { doubleValue: 0 },
    }
  );
  assert.equal(eq.equal, true);
});

test('5. Canonicalize timestampValue to equivalent UTC with nanosecond precision', () => {
  const c1 = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00Z' });
  const c2 = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00.000000000Z' });
  const c3 = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T07:00:00+07:00' });
  assert.deepEqual(c1, { $t: 'timestamp', v: '2026-04-01T00:00:00Z' });
  assert.deepEqual(c1, c2);
  assert.deepEqual(c1, c3);

  const nanoA = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00.123000001Z' });
  const nanoB = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00.123000002Z' });
  assert.notDeepEqual(nanoA, nanoB);
});

test('6. Canonicalize bytesValue comparing actual byte contents (not just length)', () => {
  const bytesStd = Buffer.from([0x01, 0xfb, 0xff, 0x42]).toString('base64');
  const bytesUrl = bytesStd.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytesDifferentSameLen = Buffer.from([0x01, 0xfb, 0xff, 0x43]).toString('base64');

  assert.deepEqual(
    canonicalizeFirestoreValue({ bytesValue: bytesStd }),
    canonicalizeFirestoreValue({ bytesValue: bytesUrl })
  );

  const diff = compareDocumentFields(
    { payload: { bytesValue: bytesStd } },
    { payload: { bytesValue: bytesDifferentSameLen } }
  );
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['payload']);
});

test('7. Canonicalize referenceValue preserving full resource path', () => {
  const refPath = `${LOCKED_DEST_PREFIX}classes/class_10A1`;
  assert.deepEqual(canonicalizeFirestoreValue({ referenceValue: refPath }), {
    $t: 'reference',
    v: refPath,
  });

  const diff = compareDocumentFields(
    { classRef: { referenceValue: `${LOCKED_SOURCE_PREFIX}classes/class_10A1` } },
    { classRef: { referenceValue: `${LOCKED_DEST_PREFIX}classes/class_10A1` } }
  );
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['classRef']);
});

test('8. Canonicalize geoPointValue including omitted default 0 coordinates', () => {
  const g1 = canonicalizeFirestoreValue({
    geoPointValue: { latitude: 21.0285, longitude: 105.8542 },
  });
  assert.deepEqual(g1, { $t: 'geoPoint', lat: 21.0285, lng: 105.8542 });

  const gZeroA = canonicalizeFirestoreValue({ geoPointValue: {} });
  const gZeroB = canonicalizeFirestoreValue({ geoPointValue: { latitude: 0, longitude: 0 } });
  assert.deepEqual(gZeroA, gZeroB);

  const diff = compareDocumentFields(
    { loc: { geoPointValue: { latitude: 21.0, longitude: 105.8 } } },
    { loc: { geoPointValue: { latitude: 21.0, longitude: 105.9 } } }
  );
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['loc']);
});

test('9. Canonicalize arrayValue preserving exact element order', () => {
  const eq = compareDocumentFields(
    { answers: { arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] } } },
    { answers: { arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] } } }
  );
  assert.equal(eq.equal, true);

  const swapped = compareDocumentFields(
    { answers: { arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] } } },
    { answers: { arrayValue: { values: [{ stringValue: 'B' }, { stringValue: 'A' }] } } }
  );
  assert.equal(swapped.equal, false);
  assert.deepEqual(swapped.differingFieldPaths, ['answers[0]', 'answers[1]']);
});

test('10. Canonicalize mapValue independent of key order', () => {
  const eq = compareDocumentFields(
    {
      meta: {
        mapValue: {
          fields: {
            z: { integerValue: '1' },
            a: { booleanValue: false },
            m: { stringValue: 'hello' },
          },
        },
      },
    },
    {
      meta: {
        mapValue: {
          fields: {
            a: { booleanValue: false },
            m: { stringValue: 'hello' },
            z: { integerValue: '1' },
          },
        },
      },
    }
  );
  assert.equal(eq.equal, true);
});

test('11 & 12. Canonicalize empty mapValue and empty arrayValue and keep them distinct', () => {
  assert.deepEqual(canonicalizeFirestoreValue({ mapValue: {} }), { $t: 'map', v: [] });
  assert.deepEqual(canonicalizeFirestoreValue({ mapValue: { fields: {} } }), { $t: 'map', v: [] });
  assert.deepEqual(canonicalizeFirestoreValue({ arrayValue: {} }), { $t: 'array', v: [] });
  assert.deepEqual(canonicalizeFirestoreValue({ arrayValue: { values: [] } }), {
    $t: 'array',
    v: [],
  });

  assert.equal(compareDocumentFields({ extra: { mapValue: {} } }, {}).equal, false);
  assert.equal(compareDocumentFields({ items: { arrayValue: {} } }, {}).equal, false);
  assert.equal(
    compareDocumentFields({ extra: { mapValue: {} } }, { extra: { arrayValue: {} } }).equal,
    false
  );
});

test('13. Canonicalize deeply nested map/array and report exact differing field paths', () => {
  const src = {
    exam: {
      mapValue: {
        fields: {
          sections: {
            arrayValue: {
              values: [
                {
                  mapValue: {
                    fields: {
                      id: { stringValue: 's1' },
                      published: { booleanValue: false },
                    },
                  },
                },
                {
                  mapValue: {
                    fields: {
                      id: { stringValue: 's2' },
                      weight: { doubleValue: 2.5 },
                    },
                  },
                },
              ],
            },
          },
        },
      },
    },
  };

  const dst = structuredClone(src);
  dst.exam.mapValue.fields.sections.arrayValue.values[1].mapValue.fields.weight = {
    doubleValue: 3.0,
  };

  const diff = compareDocumentFields(src, dst);
  assert.equal(diff.equal, false);
  assert.deepEqual(diff.differingFieldPaths, ['exam.sections[1].weight']);
  assert.deepEqual(canonicalizeFieldsMap(undefined), { $t: 'map', v: [] });
});

// ============================================================================
// PART B (PHASE 5.5C): FULL 25-COLLECTION / 565-DOC BASELINE & VERDICT RULES
// ============================================================================

test('14. Phase 5.5C: Full 25-collection / 565-document baseline matches live source AND live destination -> PASS', async () => {
  const fullCols = buildFull565BaselineCollections();
  const fixture = createTempSnapshotFixture({ collectionsMap: fullCols });
  const mock = createMockDualFirestore({
    sourceCollections: fullCols,
    destCollections: fullCols,
  });

  try {
    const res = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      // Uses the real default EXPECTED_COLLECTION_COUNTS (25 collections, 565 docs)!
      reportJsonPath: fixture.reportJsonPath,
      reportMdPath: fixture.reportMdPath,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'ya29.mock-pass-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(res.ok, true);
    assert.equal(res.verdict, 'PASS');
    assert.equal(res.readStatus, 'COMPLETE');
    assert.equal(res.report.snapshotIntegrity.ok, true);
    assert.equal(res.report.snapshotExpectedInventory.ok, true);
    assert.equal(res.report.snapshotExpectedInventory.actualCollectionCount, 25);
    assert.equal(res.report.snapshotExpectedInventory.actualDocumentCount, 565);
    assert.equal(res.report.destinationVsSnapshot.matchesBaseline, true);
    assert.equal(res.report.destinationVsSnapshot.matchedDocumentCount, 565);
    assert.equal(res.report.sourceVsSnapshot.matchesBaseline, true);
    assert.equal(res.report.sourceVsSnapshot.drifted, false);
    assert.equal(res.report.summary.matchedDocumentCount, 565);

    // Verify uploaded_files (48) and uploadedFiles (42) remain strictly separate
    const ufSnake = res.report.collections.find((c) => c.collection === 'uploaded_files');
    const ufCamel = res.report.collections.find((c) => c.collection === 'uploadedFiles');
    assert.equal(ufSnake.baselineCount, 48);
    assert.equal(ufSnake.destinationCount, 48);
    assert.equal(ufCamel.baselineCount, 42);
    assert.equal(ufCamel.destinationCount, 42);

    // Verify privacy notice honestly describes document ID / UID PII limit
    assert.ok(/NOT guaranteed to be completely free of PII/i.test(res.report.privacyNote));
    const mdRaw = fs.readFileSync(fixture.reportMdPath, 'utf-8');
    assert.ok(mdRaw.includes('NOT guaranteed to be completely free of PII'));
    assert.equal(mdRaw.includes('ya29.mock-pass-token'), false);
  } finally {
    fixture.cleanup();
  }
});

test('15. Phase 5.5C: Source AND destination BOTH missing the same document vs snapshot -> FAIL (never PASS)', async () => {
  const baselineCols = {
    admins: [{ id: 'a1', fields: { ok: { booleanValue: true } } }],
    questions: [
      { id: 'q1', fields: { pts: { integerValue: '5' } } },
      { id: 'q2_both_missing', fields: { pts: { integerValue: '10' } } },
    ],
  };
  const liveMissingBoth = {
    admins: [{ id: 'a1', fields: { ok: { booleanValue: true } } }],
    questions: [{ id: 'q1', fields: { pts: { integerValue: '5' } } }],
  };

  const fixture = createTempSnapshotFixture({ collectionsMap: baselineCols });
  const mock = createMockDualFirestore({
    sourceCollections: liveMissingBoth,
    destCollections: liveMissingBoth,
  });

  try {
    const res = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    // Source and destination look identical to each other, yet BOTH miss q2_both_missing -> FAIL!
    assert.equal(res.ok, false);
    assert.equal(res.verdict, 'FAIL');
    assert.equal(res.report.destinationVsSnapshot.matchesBaseline, false);
    assert.equal(res.report.destinationVsSnapshot.missingDocumentCount, 1);
    assert.equal(res.report.sourceVsSnapshot.missingDocumentCount, 1);
    assert.equal(res.report.destinationVsSnapshot.discrepancies[0].documentId, 'q2_both_missing');
  } finally {
    fixture.cleanup();
  }
});

test('16. Phase 5.5C: Destination missing doc, extra doc, content mismatch, missing col, extra col -> FAIL (no value/token leak)', async () => {
  const secretQuestionText = 'SENSITIVE_EXAM_QUESTION_SECRET_9911';
  const secretNewValue = 'SENSITIVE_TAMPERED_VALUE_8822';
  const baselineCols = {
    admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
    questions: [
      { id: 'q1', fields: { prompt: { stringValue: secretQuestionText }, pts: { integerValue: '5' } } },
      { id: 'q2_missing', fields: { prompt: { stringValue: secretQuestionText } } },
      { id: 'q3_mismatch', fields: { prompt: { stringValue: secretQuestionText }, pts: { integerValue: '10' } } },
    ],
  };

  const fixture = createTempSnapshotFixture({ collectionsMap: baselineCols });

  try {
    // 16a. Destination missing doc + extra doc + content mismatch
    const destBrokenDocs = {
      admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
      questions: [
        {
          id: 'q1',
          fields: { prompt: { stringValue: secretQuestionText }, pts: { integerValue: '5' } },
          createTime: '2026-12-08T01:00:00Z',
          updateTime: '2026-12-08T01:00:00Z',
        },
        {
          id: 'q3_mismatch',
          fields: { prompt: { stringValue: secretNewValue }, pts: { integerValue: '99' } },
        },
        { id: 'q4_extra', fields: { prompt: { stringValue: 'extra' } } },
      ],
    };
    const mock1 = createMockDualFirestore({
      sourceCollections: baselineCols,
      destCollections: destBrokenDocs,
    });
    const res1 = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      reportJsonPath: fixture.reportJsonPath,
      reportMdPath: fixture.reportMdPath,
      skipPreflight: true,
      fetchImpl: mock1.mockFetch,
      getAccessToken: async () => 'ya29.SECRET_TOKEN_NEVER_LEAK',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(res1.verdict, 'FAIL');
    assert.equal(res1.report.destinationVsSnapshot.missingDocumentCount, 1);
    assert.equal(res1.report.destinationVsSnapshot.extraDocumentCount, 1);
    assert.equal(res1.report.destinationVsSnapshot.contentMismatchDocumentCount, 1);
    const byId = new Map(res1.report.destinationVsSnapshot.discrepancies.map((d) => [d.documentId, d]));
    assert.equal(byId.get('q2_missing').mismatchType, 'MISSING');
    assert.equal(byId.get('q4_extra').mismatchType, 'EXTRA');
    assert.equal(byId.get('q3_mismatch').mismatchType, 'CONTENT_MISMATCH');
    assert.deepEqual(byId.get('q3_mismatch').differingFieldPaths, ['prompt', 'pts']);

    const jsonRaw = fs.readFileSync(fixture.reportJsonPath, 'utf-8');
    const mdRaw = fs.readFileSync(fixture.reportMdPath, 'utf-8');
    for (const out of [jsonRaw, mdRaw]) {
      assert.equal(out.includes(secretQuestionText), false);
      assert.equal(out.includes(secretNewValue), false);
      assert.equal(out.includes('SECRET_TOKEN_NEVER_LEAK'), false);
    }

    // 16b. Destination missing a collection -> FAIL
    const mockMissingCol = createMockDualFirestore({
      sourceCollections: baselineCols,
      destCollections: { questions: baselineCols.questions },
    });
    const resMissingCol = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockMissingCol.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resMissingCol.verdict, 'FAIL');
    assert.deepEqual(resMissingCol.report.destinationVsSnapshot.missingCollections, ['admins']);

    // 16c. Destination has extra collection outside baseline -> FAIL
    const mockExtraCol = createMockDualFirestore({
      sourceCollections: baselineCols,
      destCollections: {
        ...baselineCols,
        rogue_collection: [{ id: 'r1', fields: { ok: { booleanValue: true } } }],
      },
    });
    const resExtraCol = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockExtraCol.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resExtraCol.verdict, 'FAIL');
    assert.deepEqual(resExtraCol.report.destinationVsSnapshot.extraCollections, ['rogue_collection']);
    assert.equal(resExtraCol.report.destinationVsSnapshot.extraDocumentCount, 1);
  } finally {
    fixture.cleanup();
  }
});

test('17. Phase 5.5C: Invalid snapshot (duplicate key, wrong hash, wrong source identity, 564 docs, wrong collection count) -> FAIL BEFORE calling Firestore', async () => {
  const fullCols = buildFull565BaselineCollections();

  // 17a. Snapshot duplicate document key -> FAIL with 0 ADC/HTTP calls
  const dupFixture = createTempSnapshotFixture({
    collectionsMap: { admins: [{ id: 'a1', fields: {} }] },
    extraRawDocuments: [
      { collection: 'admins', docId: 'a1', fields: {} }, // duplicate key admins/a1!
    ],
  });

  // 17b. Snapshot wrong SHA-256 hash
  const badShaFixture = createTempSnapshotFixture({
    collectionsMap: fullCols,
    corruptManifestSha: true,
  });

  // 17c. Snapshot wrong source identity
  const badIdFixture = createTempSnapshotFixture({
    collectionsMap: fullCols,
    sourceProjectId: 'wrong-source-project',
  });

  // 17d. Snapshot has 564 documents instead of 565
  const cols564 = structuredClone(fullCols);
  cols564.students.pop(); // 112 instead of 113 -> total 564
  const fixture564 = createTempSnapshotFixture({ collectionsMap: cols564 });

  // 17e. Snapshot has total 565 docs but wrong per-collection count (uploaded_files 47, uploadedFiles 43)
  const colsSwappedCounts = structuredClone(fullCols);
  colsSwappedCounts.uploaded_files.pop(); // 47
  colsSwappedCounts.uploadedFiles.push({
    id: 'uploadedFiles_extra_043',
    fields: { seq: { integerValue: '43' } },
  }); // 43
  const fixtureSwapped = createTempSnapshotFixture({ collectionsMap: colsSwappedCounts });

  const cases = [
    { label: 'duplicate key', fx: dupFixture, expectedCounts: { admins: 1 } },
    { label: 'wrong hash', fx: badShaFixture, expectedCounts: EXPECTED_COLLECTION_COUNTS },
    { label: 'wrong source identity', fx: badIdFixture, expectedCounts: EXPECTED_COLLECTION_COUNTS },
    { label: '564 docs instead of 565', fx: fixture564, expectedCounts: EXPECTED_COLLECTION_COUNTS },
    {
      label: 'wrong collection count (uploaded_files vs uploadedFiles)',
      fx: fixtureSwapped,
      expectedCounts: EXPECTED_COLLECTION_COUNTS,
    },
  ];

  try {
    for (const tc of cases) {
      let tokenCalls = 0;
      let fetchCalls = 0;
      const res = await runReconciliation({
        confirmSource: LOCKED_SOURCE_PROJECT,
        confirmDestination: LOCKED_DEST_PROJECT,
        snapshotPath: tc.fx.snapshotPath,
        manifestPath: tc.fx.manifestPath,
        expectedSnapshotSha256: tc.fx.snapshotSha256,
        expectedCollectionCounts: tc.expectedCounts,
        writeReports: false,
        getAccessToken: async () => {
          tokenCalls += 1;
          throw new Error('ADC must NOT be called when snapshot baseline fails');
        },
        fetchImpl: async () => {
          fetchCalls += 1;
          throw new Error('fetch must NOT be called when snapshot baseline fails');
        },
        logger: silentLogger,
      });

      assert.equal(res.ok, false, tc.label);
      assert.equal(res.verdict, 'FAIL', tc.label);
      assert.equal(res.readStatus, 'SKIPPED_SNAPSHOT_INVALID', tc.label);
      assert.equal(tokenCalls, 0, `tokenCalls must be 0 for ${tc.label}`);
      assert.equal(fetchCalls, 0, `fetchCalls must be 0 for ${tc.label}`);
    }

    // Double-check duplicate key & 564-doc & swapped-count diagnostics directly
    const dupCheck = loadAndValidateSnapshotBaseline({
      snapshotPath: dupFixture.snapshotPath,
      manifestPath: dupFixture.manifestPath,
      expectedSnapshotSha256: dupFixture.snapshotSha256,
      expectedCollectionCounts: { admins: 1 },
    });
    assert.deepEqual(dupCheck.snapshotIntegrity.duplicateDocumentKeys, ['admins/a1']);

    const c564Check = loadAndValidateSnapshotBaseline({
      snapshotPath: fixture564.snapshotPath,
      manifestPath: fixture564.manifestPath,
      expectedSnapshotSha256: fixture564.snapshotSha256,
    });
    assert.equal(c564Check.expectedInventory.actualDocumentCount, 564);
    assert.equal(c564Check.expectedInventory.expectedDocumentCount, 565);

    const swappedCheck = loadAndValidateSnapshotBaseline({
      snapshotPath: fixtureSwapped.snapshotPath,
      manifestPath: fixtureSwapped.manifestPath,
      expectedSnapshotSha256: fixtureSwapped.snapshotSha256,
    });
    assert.equal(swappedCheck.expectedInventory.ok, false);
    assert.equal(swappedCheck.expectedInventory.countMismatches.length, 2);
  } finally {
    dupFixture.cleanup();
    badShaFixture.cleanup();
    badIdFixture.cleanup();
    fixture564.cleanup();
    fixtureSwapped.cleanup();
  }
});

test('18. Phase 5.5C: Source drift (new doc, deleted doc, modified doc) while destination matches snapshot -> REVIEW_REQUIRED', async () => {
  const baselineCols = {
    admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
    exam_attempts: [
      { id: 'att1', fields: { score: { doubleValue: 8.5 } } },
      { id: 'att2', fields: { score: { doubleValue: 9.0 } } },
    ],
  };
  const fixture = createTempSnapshotFixture({ collectionsMap: baselineCols });

  const driftCases = [
    {
      label: 'source has new document',
      sourceCols: {
        admins: baselineCols.admins,
        exam_attempts: [
          ...baselineCols.exam_attempts,
          { id: 'att3_new_after_snapshot', fields: { score: { doubleValue: 10.0 } } },
        ],
      },
      assertDrift: (s) => {
        assert.equal(s.hasNewDocuments, true);
        assert.equal(s.extraDocumentCount, 1);
      },
    },
    {
      label: 'source has deleted document',
      sourceCols: {
        admins: baselineCols.admins,
        exam_attempts: [baselineCols.exam_attempts[0]],
      },
      assertDrift: (s) => {
        assert.equal(s.hasMissingDocuments, true);
        assert.equal(s.missingDocumentCount, 1);
      },
    },
    {
      label: 'source has modified document content',
      sourceCols: {
        admins: baselineCols.admins,
        exam_attempts: [
          { id: 'att1', fields: { score: { doubleValue: 9.5 } } },
          baselineCols.exam_attempts[1],
        ],
      },
      assertDrift: (s) => {
        assert.equal(s.hasModifiedDocuments, true);
        assert.equal(s.contentMismatchDocumentCount, 1);
      },
    },
  ];

  try {
    for (const tc of driftCases) {
      const mock = createMockDualFirestore({
        sourceCollections: tc.sourceCols,
        destCollections: baselineCols, // Destination still matches snapshot 100%!
      });

      const res = await runReconciliation({
        confirmSource: LOCKED_SOURCE_PROJECT,
        confirmDestination: LOCKED_DEST_PROJECT,
        snapshotPath: fixture.snapshotPath,
        manifestPath: fixture.manifestPath,
        expectedSnapshotSha256: fixture.snapshotSha256,
        expectedCollectionCounts: fixture.expectedCounts,
        skipPreflight: true,
        writeReports: false,
        fetchImpl: mock.mockFetch,
        getAccessToken: async () => 'fake-token',
        sleepImpl: async () => {},
        logger: silentLogger,
      });

      assert.equal(res.verdict, 'REVIEW_REQUIRED', tc.label);
      assert.equal(res.ok, false, tc.label);
      assert.equal(res.readStatus, 'COMPLETE', tc.label);
      assert.equal(res.report.destinationVsSnapshot.matchesBaseline, true, tc.label);
      assert.equal(res.report.sourceVsSnapshot.matchesBaseline, false, tc.label);
      assert.equal(res.report.sourceVsSnapshot.drifted, true, tc.label);
      tc.assertDrift(res.report.sourceVsSnapshot);
    }
  } finally {
    fixture.cleanup();
  }
});

// ============================================================================
// PART C: PAGINATION, RETRY, MID-PAGE ERROR, PERMISSION 403, TIMEOUT, READ-ONLY
// ============================================================================

test('19. API pagination reads all collection pages AND all document pages; mid-pagination error -> FAIL (never PASS)', async () => {
  const cols = {
    col_a: Array.from({ length: 5 }, (_, i) => ({
      id: `doc_${i}`,
      fields: { idx: { integerValue: String(i) } },
    })),
    col_b: Array.from({ length: 4 }, (_, i) => ({
      id: `doc_${i}`,
      fields: { idx: { integerValue: String(i) } },
    })),
    col_c: Array.from({ length: 3 }, (_, i) => ({
      id: `doc_${i}`,
      fields: { idx: { integerValue: String(i) } },
    })),
  };

  const fixture = createTempSnapshotFixture({ collectionsMap: cols });

  try {
    // 19a. Complete multi-page read -> PASS
    const mockOk = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      collectionPageSize: 1,
      docPageSize: 2,
    });
    const resOk = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      collectionPageSize: 1,
      documentPageSize: 2,
      fetchImpl: mockOk.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resOk.verdict, 'PASS');
    const colA = resOk.report.collections.find((c) => c.collection === 'col_a');
    assert.equal(colA.sourcePagesRead, 3);
    assert.equal(colA.destinationPagesRead, 3);

    // 19b. Mid-pagination failure on page 2 of col_a -> FAIL (readStatus: INCOMPLETE)
    const mockMidFail = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      docPageSize: 2,
      onRequest: (req) => {
        if (
          req.method === 'GET' &&
          req.url.startsWith(DST_BASE_URL) &&
          req.pathname.endsWith('/col_a') &&
          req.searchParams.get('pageToken') === 'doc_page_2'
        ) {
          return { status: 503, json: { error: { code: 503, message: 'Mid-pagination failure' } } };
        }
        return null;
      },
    });
    const resMidFail = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      documentPageSize: 2,
      maxRetries: 1,
      backoffBaseMs: 5,
      fetchImpl: mockMidFail.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resMidFail.ok, false);
    assert.equal(resMidFail.verdict, 'FAIL');
    assert.equal(resMidFail.readStatus, 'INCOMPLETE');
    assert.equal(resMidFail.report.incompleteRead, true);
    assert.equal(
      resMidFail.report.collections.find((c) => c.collection === 'col_a').status,
      'INCOMPLETE'
    );
  } finally {
    fixture.cleanup();
  }
});

test('20. API 429 retries with bounded backoff and succeeds', async () => {
  const cols = { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] };
  const fixture = createTempSnapshotFixture({ collectionsMap: cols });
  let hits = 0;
  const sleeps = [];

  try {
    const mock = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      onRequest: (req) => {
        if (req.method === 'GET' && req.pathname.endsWith('/admins')) {
          hits += 1;
          if (hits <= 2) {
            return {
              status: 429,
              headers: { 'Retry-After': '1' },
              json: { error: { code: 429, message: 'Quota exceeded' } },
            };
          }
        }
        return null;
      },
    });

    const res = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
      backoffBaseMs: 50,
      backoffMaxMs: 2000,
      logger: silentLogger,
    });

    assert.equal(res.verdict, 'PASS');
    assert.equal(sleeps.length, 2);
    assert.ok(sleeps.every((ms) => ms > 0 && ms <= 2000));
  } finally {
    fixture.cleanup();
  }
});

test('21. API 500 retries with bounded backoff; succeeds when recovered and returns FAIL/INCOMPLETE when exhausted', async () => {
  const cols = { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] };
  const fixture = createTempSnapshotFixture({ collectionsMap: cols });

  try {
    let getHits = 0;
    const mockRecover = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      onRequest: (req) => {
        if (req.method === 'GET' && req.pathname.endsWith('/admins')) {
          getHits += 1;
          if (getHits === 1) {
            return { status: 500, json: { error: { code: 500, message: 'Internal error' } } };
          }
        }
        return null;
      },
    });
    const recovered = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockRecover.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      backoffBaseMs: 10,
      maxRetries: 2,
      logger: silentLogger,
    });
    assert.equal(recovered.verdict, 'PASS');

    let persistentHits = 0;
    const mockPersistent = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      onRequest: (req) => {
        if (req.method === 'GET' && req.url.startsWith(DST_BASE_URL)) {
          persistentHits += 1;
          return { status: 500, json: { error: { code: 500, message: 'Persistent 500' } } };
        }
        return null;
      },
    });
    const failed = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockPersistent.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      backoffBaseMs: 10,
      maxRetries: 2,
      logger: silentLogger,
    });
    assert.equal(failed.verdict, 'FAIL');
    assert.equal(failed.readStatus, 'INCOMPLETE');
    assert.equal(failed.ok, false);
    assert.equal(persistentHits, 3);
    assert.equal(failed.report.summary.apiErrorCount, 1);
  } finally {
    fixture.cleanup();
  }
});

test('22. API 403 permission error AND collection read timeout fail closed -> FAIL (readStatus: INCOMPLETE)', async () => {
  const cols = { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] };
  const fixture = createTempSnapshotFixture({ collectionsMap: cols });

  try {
    // 22a. HTTP 403 -> 0 retries, AUTH_ERROR, FAIL/INCOMPLETE
    let forbiddenHits = 0;
    let sleepCalls = 0;
    const mock403 = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      onRequest: (req) => {
        if (req.method === 'GET' && req.url.startsWith(DST_BASE_URL)) {
          forbiddenHits += 1;
          return { status: 403, json: { error: { code: 403, message: 'PERMISSION_DENIED' } } };
        }
        return null;
      },
    });
    const res403 = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mock403.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {
        sleepCalls += 1;
      },
      maxRetries: 5,
      logger: silentLogger,
    });
    assert.equal(res403.verdict, 'FAIL');
    assert.equal(res403.readStatus, 'INCOMPLETE');
    assert.equal(res403.ok, false);
    assert.equal(forbiddenHits, 1);
    assert.equal(sleepCalls, 0);
    assert.equal(res403.report.apiErrors[0].category, 'AUTH_ERROR');
    assert.equal(res403.report.apiErrors[0].httpStatus, 403);

    // 22b. Timeout while reading collection -> FAIL/INCOMPLETE (API_TIMEOUT)
    const mockTimeout = createMockDualFirestore({
      sourceCollections: cols,
      destCollections: cols,
      onRequest: (req) => {
        if (req.method === 'GET' && req.url.startsWith(DST_BASE_URL)) {
          const abortErr = new Error('Request timed out');
          abortErr.name = 'AbortError';
          return { throwError: abortErr };
        }
        return null;
      },
    });
    const resTimeout = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockTimeout.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      maxRetries: 1,
      backoffBaseMs: 5,
      logger: silentLogger,
    });
    assert.equal(resTimeout.verdict, 'FAIL');
    assert.equal(resTimeout.readStatus, 'INCOMPLETE');
    assert.equal(resTimeout.report.apiErrors[0].code, 'API_TIMEOUT');
    assert.equal(resTimeout.report.collections[0].destinationCount, null); // never treated as 0/empty!
  } finally {
    fixture.cleanup();
  }
});

test('23. Single-page response without nextPageToken and referenceValue pointing to source handled accurately', async () => {
  const oldRef = `${LOCKED_SOURCE_PREFIX}classes/class_legacy`;
  const cols = {
    assignments: [
      {
        id: 'asg_1',
        fields: {
          linkedClass: { referenceValue: oldRef },
          nested: {
            mapValue: {
              fields: {
                refs: { arrayValue: { values: [{ referenceValue: oldRef }] } },
              },
            },
          },
        },
      },
    ],
  };

  assert.deepEqual(findSourceReferencePaths(cols.assignments[0].fields), [
    'linkedClass',
    'nested.refs[0]',
  ]);

  const fixture = createTempSnapshotFixture({ collectionsMap: cols });
  const mock = createMockDualFirestore({
    sourceCollections: cols,
    destCollections: cols,
  });

  try {
    const res = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(res.verdict, 'PASS');
    assert.equal(res.report.collections[0].destinationPagesRead, 1);
    assert.equal(res.report.summary.sourceReferenceWarningCount, 4);
    const md = renderMarkdownReport(res.report);
    assert.ok(md.includes('linkedClass'));
    assert.ok(md.includes('nested.refs[0]'));
  } finally {
    fixture.cleanup();
  }
});

test('24. Strictly forbids ANY HTTP write request, write RPC, untrusted host, or unlocked project/database', async () => {
  const forbiddenCases = [
    [`${DST_BASE_URL}:commit`, { method: 'POST', body: JSON.stringify({ writes: [] }) }],
    [`${DST_BASE_URL}:batchWrite`, { method: 'POST', body: JSON.stringify({ writes: [] }) }],
    [`${DST_BASE_URL}:write`, { method: 'POST', body: JSON.stringify({}) }],
    [`${DST_BASE_URL}/admins/a1`, { method: 'PATCH', body: JSON.stringify({ fields: {} }) }],
    [`${DST_BASE_URL}/admins/a1`, { method: 'PUT', body: JSON.stringify({ fields: {} }) }],
    [`${DST_BASE_URL}/admins/a1`, { method: 'DELETE' }],
    [`${DST_BASE_URL}/admins`, { method: 'POST', body: JSON.stringify({ fields: {} }) }],
    [
      `${DST_BASE_URL}:listCollectionIds`,
      { method: 'POST', body: JSON.stringify({ pageSize: 10, writes: [] }) },
    ],
    [
      'https://firestore.googleapis.com/v1/projects/other-project/databases/(default)/documents/admins',
      { method: 'GET' },
    ],
    [
      'https://evil.example.com/v1/projects/smart-exam-84736/databases/(default)/documents/admins',
      { method: 'GET' },
    ],
  ];

  for (const [url, init] of forbiddenCases) {
    assert.throws(
      () => assertReadOnlyRequest(url, init),
      (err) => err instanceof VerificationError,
      `Expected read-only guard to block ${init.method || 'GET'} ${url}`
    );
  }

  const cols = { admins: [{ id: 'a1', fields: { ok: { booleanValue: true } } }] };
  const fixture = createTempSnapshotFixture({ collectionsMap: cols });
  const mock = createMockDualFirestore({ sourceCollections: cols, destCollections: cols });

  try {
    await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.ok(mock.requests.length >= 4);
    for (const req of mock.requests) {
      assert.ok(
        req.method === 'GET' ||
          (req.method === 'POST' && req.pathname.endsWith('/documents:listCollectionIds')),
        `Unexpected non-read request observed: ${req.method} ${req.url}`
      );
    }
  } finally {
    fixture.cleanup();
  }
});

test('25. Duplicate live doc ID -> FAIL/INCOMPLETE; Windows/Linux ADC; CLI lock & Preflight', async () => {
  // 25a. Duplicate document ID returned by live API -> FAIL/INCOMPLETE
  const cols = { admins: [{ id: 'dup1', fields: { v: { integerValue: '1' } } }] };
  const fixture = createTempSnapshotFixture({ collectionsMap: cols });
  const mockDup = createMockDualFirestore({
    sourceCollections: {
      admins: [
        { id: 'dup1', fields: { v: { integerValue: '1' } } },
        { id: 'dup1', fields: { v: { integerValue: '1' } } },
      ],
    },
    destCollections: cols,
  });

  try {
    const resDup = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockDup.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resDup.verdict, 'FAIL');
    assert.equal(resDup.readStatus, 'INCOMPLETE');
    assert.ok(resDup.report.apiErrors.some((e) => e.code === 'DUPLICATE_DOC_ID'));

    // 25b. Preflight validates snapshot baseline + expected inventory + read probes
    const mockPf = createMockDualFirestore({ sourceCollections: cols, destCollections: cols });
    const pf = await runPreflight({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      fetchImpl: mockPf.mockFetch,
      getAccessToken: async () => 'ya29.mock-preflight-token',
      sleepImpl: async () => {},
    });
    assert.equal(pf.ok, true);
    assert.equal(pf.snapshotIntegrity.ok, true);
    assert.equal(pf.snapshotExpectedInventory.ok, true);
    assert.equal(pf.sourceReadAccess.ok, true);
    assert.equal(pf.destinationReadAccess.ok, true);
    assert.equal(JSON.stringify(pf).includes('ya29.mock-preflight-token'), false);
  } finally {
    fixture.cleanup();
  }

  // 25c. Windows & Linux ADC provider
  const winCalls = [];
  let fakeNow = 1_700_000_000_000;
  const winProvider = createAdcTokenProvider({
    platform: 'win32',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
    nowImpl: () => fakeNow,
    execFileImpl: async (file, args, opts) => {
      winCalls.push({ file, args, opts });
      return { stdout: 'ya29.win-verify-token\r\n' };
    },
  });
  assert.equal(await winProvider(), 'ya29.win-verify-token');
  assert.equal(await winProvider(), 'ya29.win-verify-token');
  assert.equal(winCalls.length, 1);
  assert.equal(winCalls[0].file, 'C:\\Windows\\System32\\cmd.exe');
  assert.deepEqual(winCalls[0].args, [...ADC_WINDOWS_CMD_ARGS]);
  assert.equal(winCalls[0].opts.timeout, ADC_TOKEN_TIMEOUT_MS);
  assert.equal(winCalls[0].opts.shell, undefined);
  fakeNow += ADC_TOKEN_CACHE_TTL_MS;
  await winProvider();
  assert.equal(winCalls.length, 2);

  const linuxCalls = [];
  const linuxProvider = createAdcTokenProvider({
    platform: 'linux',
    execFileImpl: async (file, args, opts) => {
      linuxCalls.push({ file, args, opts });
      return { stdout: 'ya29.linux-verify-token\n' };
    },
  });
  assert.equal(await linuxProvider(), 'ya29.linux-verify-token');
  assert.equal(linuxCalls[0].file, 'gcloud');
  assert.deepEqual(linuxCalls[0].args, [...ADC_GCLOUD_ARGS]);
  assert.equal(linuxCalls[0].opts.shell, undefined);

  // 25d. Expected inventory constants & CLI lock
  assert.equal(EXPECTED_TOTAL_COLLECTIONS, 25);
  assert.equal(EXPECTED_TOTAL_DOCUMENTS, 565);
  assert.equal(EXPECTED_COLLECTION_COUNTS.uploaded_files, 48);
  assert.equal(EXPECTED_COLLECTION_COUNTS.uploadedFiles, 42);
  for (const badFlag of ['--source-project', '--source-database', '--dest-project', '--dest-database']) {
    assert.throws(
      () => parseCliArgs(['--preflight', badFlag, 'other']),
      (err) => err instanceof VerificationError && err.code === 'IDENTITY_OVERRIDE_FORBIDDEN'
    );
  }
  assert.throws(
    () => parseCliArgs(['--execute', '--confirm-destination', LOCKED_DEST_PROJECT]),
    (err) => err instanceof VerificationError && err.code === 'MISSING_SOURCE_CONFIRMATION'
  );
  assert.throws(
    () => parseCliArgs(['--execute', '--confirm-source', LOCKED_SOURCE_PROJECT]),
    (err) => err instanceof VerificationError && err.code === 'MISSING_DESTINATION_CONFIRMATION'
  );
});

test('26. Phase 5.5C: Source new/missing collection drift -> REVIEW_REQUIRED; non-array snapshot documents -> FAIL before Firestore', async () => {
  const baselineCols = {
    admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
    topics: [{ id: 't1', fields: { title: { stringValue: 'Math' } } }],
  };
  const fixture = createTempSnapshotFixture({ collectionsMap: baselineCols });

  // Non-array `documents` in snapshot
  const badDocsFixture = createTempSnapshotFixture({
    collectionsMap: {},
    snapshotOverrideObj: {
      sourceProjectId: LOCKED_SOURCE_PROJECT,
      sourceDatabaseId: LOCKED_SOURCE_DATABASE,
      documents: { not: 'an-array' },
    },
  });

  try {
    // 26a. Source gained a new collection after snapshot, destination still matches snapshot -> REVIEW_REQUIRED
    const mockNewCol = createMockDualFirestore({
      sourceCollections: {
        ...baselineCols,
        post_migration_col: [{ id: 'p1', fields: { ok: { booleanValue: true } } }],
      },
      destCollections: baselineCols,
    });
    const resNewCol = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockNewCol.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resNewCol.verdict, 'REVIEW_REQUIRED');
    assert.equal(resNewCol.report.sourceVsSnapshot.hasNewCollections, true);
    assert.deepEqual(resNewCol.report.sourceVsSnapshot.extraCollections, ['post_migration_col']);

    // 26b. Source lost a collection after snapshot, destination still matches snapshot -> REVIEW_REQUIRED
    const mockLostCol = createMockDualFirestore({
      sourceCollections: { admins: baselineCols.admins },
      destCollections: baselineCols,
    });
    const resLostCol = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      skipPreflight: true,
      writeReports: false,
      fetchImpl: mockLostCol.mockFetch,
      getAccessToken: async () => 'fake-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(resLostCol.verdict, 'REVIEW_REQUIRED');
    assert.equal(resLostCol.report.sourceVsSnapshot.hasMissingCollections, true);
    assert.deepEqual(resLostCol.report.sourceVsSnapshot.missingCollections, ['topics']);

    // 26c. Snapshot with non-array `documents` fails BEFORE calling ADC or Firestore
    let calls = 0;
    const resBadDocs = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: badDocsFixture.snapshotPath,
      manifestPath: badDocsFixture.manifestPath,
      expectedSnapshotSha256: badDocsFixture.snapshotSha256,
      expectedCollectionCounts: fixture.expectedCounts,
      writeReports: false,
      getAccessToken: async () => {
        calls += 1;
        return 'never';
      },
      fetchImpl: async () => {
        calls += 1;
        throw new Error('never');
      },
      logger: silentLogger,
    });
    assert.equal(resBadDocs.verdict, 'FAIL');
    assert.equal(resBadDocs.readStatus, 'SKIPPED_SNAPSHOT_INVALID');
    assert.equal(resBadDocs.report.snapshotIntegrity.documentsStructureValid, false);
    assert.equal(calls, 0);
  } finally {
    fixture.cleanup();
    badDocsFixture.cleanup();
  }
});

test('27. Phase 5.5D (FIX 1): runPreflight fails fast with 0 ADC calls and 0 fetch calls on ANY invalid local baseline', async () => {
  const full565 = buildFull565BaselineCollections();
  const validFixture = createTempSnapshotFixture({ collectionsMap: full565 });

  // Duplicate document in snapshot
  const dupFixture = createTempSnapshotFixture({
    collectionsMap: full565,
    extraRawDocuments: [
      {
        collection: 'admins',
        docId: 'admins_doc_001',
        name: `${LOCKED_SOURCE_PREFIX}admins/admins_doc_001`,
        fields: { seq: { integerValue: '1' } },
      },
    ],
  });

  // Wrong source identity in snapshot
  const badIdentityFixture = createTempSnapshotFixture({
    collectionsMap: full565,
    sourceProjectId: 'wrong-source-project',
  });

  // 564 instead of 565 documents (missing 1 doc from `users`)
  const cols564 = structuredClone(full565);
  cols564.users.pop();
  const fixture564 = createTempSnapshotFixture({ collectionsMap: cols564 });

  // Wrong collection count (swapped uploaded_files: 42 / uploadedFiles: 48, still 565 total)
  const colsWrongCount = structuredClone(full565);
  const movedDocs = colsWrongCount.uploaded_files.splice(42, 6);
  for (let i = 0; i < movedDocs.length; i++) {
    colsWrongCount.uploadedFiles.push({
      id: `uploadedFiles_extra_${i + 1}`,
      fields: movedDocs[i].fields,
    });
  }
  const fixtureWrongCount = createTempSnapshotFixture({ collectionsMap: colsWrongCount });

  // Corrupt manifest SHA-256
  const badManifestFixture = createTempSnapshotFixture({
    collectionsMap: full565,
    corruptManifestSha: true,
  });

  try {
    const cases = [
      {
        label: 'snapshot file missing',
        opts: {
          snapshotPath: path.join(validFixture.dir, 'does-not-exist-snapshot.json'),
          manifestPath: validFixture.manifestPath,
          expectedSnapshotSha256: validFixture.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotIntegrity.snapshotExists, false);
          assert.ok(pf.errors.some((e) => e.includes('Snapshot file not found')));
        },
      },
      {
        label: 'manifest file missing',
        opts: {
          snapshotPath: validFixture.snapshotPath,
          manifestPath: path.join(validFixture.dir, 'does-not-exist-manifest.json'),
          expectedSnapshotSha256: validFixture.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotIntegrity.manifestExists, false);
          assert.ok(pf.errors.some((e) => e.includes('Manifest file not found')));
        },
      },
      {
        label: 'snapshot SHA-256 mismatch',
        opts: {
          snapshotPath: validFixture.snapshotPath,
          manifestPath: validFixture.manifestPath,
          expectedSnapshotSha256: 'F'.repeat(64),
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotIntegrity.snapshotShaMatchesExpected, false);
          assert.ok(pf.errors.some((e) => e.includes('Snapshot SHA-256 mismatch')));
        },
      },
      {
        label: 'manifest SHA-256 mismatch',
        opts: {
          snapshotPath: badManifestFixture.snapshotPath,
          manifestPath: badManifestFixture.manifestPath,
          expectedSnapshotSha256: badManifestFixture.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotIntegrity.manifestShaMatchesSnapshot, false);
          assert.ok(pf.errors.some((e) => e.includes('Manifest SHA-256')));
        },
      },
      {
        label: 'snapshot source identity mismatch',
        opts: {
          snapshotPath: badIdentityFixture.snapshotPath,
          manifestPath: badIdentityFixture.manifestPath,
          expectedSnapshotSha256: badIdentityFixture.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotIntegrity.sourceIdentityMatchesLocked, false);
          assert.ok(pf.errors.some((e) => e.includes('sourceProjectId mismatch')));
        },
      },
      {
        label: 'snapshot duplicate document',
        opts: {
          snapshotPath: dupFixture.snapshotPath,
          manifestPath: dupFixture.manifestPath,
          expectedSnapshotSha256: dupFixture.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.ok(pf.snapshotIntegrity.duplicateDocumentKeys.includes('admins/admins_doc_001'));
          assert.ok(pf.errors.some((e) => e.includes('duplicate document')));
        },
      },
      {
        label: 'snapshot has 564 instead of 565 documents',
        opts: {
          snapshotPath: fixture564.snapshotPath,
          manifestPath: fixture564.manifestPath,
          expectedSnapshotSha256: fixture564.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotExpectedInventory.ok, false);
          assert.equal(pf.snapshotExpectedInventory.actualDocumentCount, 564);
          assert.equal(pf.snapshotExpectedInventory.expectedDocumentCount, 565);
          assert.ok(pf.errors.some((e) => e.includes('565')));
        },
      },
      {
        label: 'snapshot has wrong collection count',
        opts: {
          snapshotPath: fixtureWrongCount.snapshotPath,
          manifestPath: fixtureWrongCount.manifestPath,
          expectedSnapshotSha256: fixtureWrongCount.snapshotSha256,
          expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
        },
        assertDetails: (pf) => {
          assert.equal(pf.snapshotExpectedInventory.ok, false);
          assert.ok(pf.snapshotExpectedInventory.countMismatches.length >= 2);
          assert.ok(pf.errors.some((e) => e.includes('uploaded_files')));
        },
      },
    ];

    for (const tc of cases) {
      let adcCalls = 0;
      let fetchCalls = 0;

      const pf = await runPreflight({
        ...tc.opts,
        getAccessToken: async () => {
          adcCalls += 1;
          return 'should-never-be-called';
        },
        fetchImpl: async () => {
          fetchCalls += 1;
          throw new Error('fetchImpl should never be called when local baseline is invalid');
        },
        sleepImpl: async () => {},
      });

      assert.equal(pf.ok, false, `[${tc.label}] expected preflight ok=false`);
      assert.equal(adcCalls, 0, `[${tc.label}] expected 0 ADC calls, got ${adcCalls}`);
      assert.equal(fetchCalls, 0, `[${tc.label}] expected 0 fetch calls, got ${fetchCalls}`);
      assert.equal(pf.adc.ok, false, `[${tc.label}] expected adc.ok=false`);
      assert.equal(pf.sourceReadAccess.ok, false, `[${tc.label}] expected sourceReadAccess.ok=false`);
      assert.equal(
        pf.destinationReadAccess.ok,
        false,
        `[${tc.label}] expected destinationReadAccess.ok=false`
      );
      assert.ok(pf.errors.length > 0, `[${tc.label}] expected populated errors`);
      tc.assertDetails(pf);
    }
  } finally {
    validFixture.cleanup();
    dupFixture.cleanup();
    badIdentityFixture.cleanup();
    fixture564.cleanup();
    fixtureWrongCount.cleanup();
    badManifestFixture.cleanup();
  }
});

test('28. Phase 5.5D (FIX 2): CLI hard-locks EXPECTED_SNAPSHOT_SHA256, rejects --expected-sha256, and fails if modified snapshot+manifest diverge from locked hash', async () => {
  assert.equal(
    EXPECTED_SNAPSHOT_SHA256,
    '9F68CE9F6696EC7AA0E721462BDD11C1DC1071ABEE1C4C73DDC461F3069586EF'
  );

  // 28a. parseCliArgs exposes NO expectedSnapshotSha256 override field in either mode
  const parsedPreflight = parseCliArgs(['--preflight', '--concurrency', '2', '--max-retries', '3']);
  assert.equal('expectedSnapshotSha256' in parsedPreflight, false);
  const parsedExecute = parseCliArgs([
    '--execute',
    '--confirm-source',
    LOCKED_SOURCE_PROJECT,
    '--confirm-destination',
    LOCKED_DEST_PROJECT,
    '--timeout-ms',
    '5000',
  ]);
  assert.equal('expectedSnapshotSha256' in parsedExecute, false);

  // 28b. --expected-sha256 and --expected-sha256=<hash> are strictly rejected
  const fakeHash = 'A'.repeat(64);
  for (const badArgv of [
    ['--preflight', '--expected-sha256', fakeHash],
    ['--preflight', `--expected-sha256=${fakeHash}`],
    [
      '--execute',
      '--confirm-source',
      LOCKED_SOURCE_PROJECT,
      '--confirm-destination',
      LOCKED_DEST_PROJECT,
      '--expected-sha256',
      fakeHash,
    ],
    [
      '--execute',
      '--confirm-source',
      LOCKED_SOURCE_PROJECT,
      '--confirm-destination',
      LOCKED_DEST_PROJECT,
      `--expected-sha256=${fakeHash}`,
    ],
  ]) {
    assert.throws(
      () => parseCliArgs(badArgv),
      (err) => err instanceof VerificationError && err.code === 'CLI_UNKNOWN_FLAG',
      `Expected CLI_UNKNOWN_FLAG for argv: ${badArgv.join(' ')}`
    );
  }

  // 28c. Modified snapshot whose manifest was updated to match the modified hash MUST STILL FAIL against locked hash (0 ADC / 0 fetch calls)
  const full565 = buildFull565BaselineCollections();
  const modifiedFixture = createTempSnapshotFixture({ collectionsMap: full565 });
  assert.notEqual(modifiedFixture.snapshotSha256, EXPECTED_SNAPSHOT_SHA256);

  try {
    // Also verify empty expectedSnapshotSha256 cannot bypass SHA-256 check
    const emptyShaRes = loadAndValidateSnapshotBaseline({
      snapshotPath: modifiedFixture.snapshotPath,
      manifestPath: modifiedFixture.manifestPath,
      expectedSnapshotSha256: '',
      expectedCollectionCounts: EXPECTED_COLLECTION_COUNTS,
    });
    assert.equal(emptyShaRes.ok, false);
    assert.equal(emptyShaRes.snapshotIntegrity.snapshotShaMatchesExpected, false);

    // runPreflight with default (hard-locked) SHA-256 fails fast even when manifest matches snapshot
    let pfAdcCalls = 0;
    let pfFetchCalls = 0;
    const pfDefault = await runPreflight({
      snapshotPath: modifiedFixture.snapshotPath,
      manifestPath: modifiedFixture.manifestPath,
      getAccessToken: async () => {
        pfAdcCalls += 1;
        return 'never';
      },
      fetchImpl: async () => {
        pfFetchCalls += 1;
        throw new Error('never');
      },
      sleepImpl: async () => {},
    });
    assert.equal(pfDefault.ok, false);
    assert.equal(pfAdcCalls, 0);
    assert.equal(pfFetchCalls, 0);
    assert.equal(pfDefault.snapshotIntegrity.expectedSnapshotSha256, EXPECTED_SNAPSHOT_SHA256);
    assert.equal(pfDefault.snapshotIntegrity.manifestShaMatchesSnapshot, true);
    assert.equal(pfDefault.snapshotIntegrity.snapshotShaMatchesExpected, false);
    assert.ok(pfDefault.errors.some((e) => e.includes(EXPECTED_SNAPSHOT_SHA256)));

    // runReconciliation with default (hard-locked) SHA-256 fails fast before ADC/Firestore
    let recAdcCalls = 0;
    let recFetchCalls = 0;
    const recDefault = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: modifiedFixture.snapshotPath,
      manifestPath: modifiedFixture.manifestPath,
      writeReports: false,
      getAccessToken: async () => {
        recAdcCalls += 1;
        return 'never';
      },
      fetchImpl: async () => {
        recFetchCalls += 1;
        throw new Error('never');
      },
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(recDefault.verdict, 'FAIL');
    assert.equal(recDefault.readStatus, 'SKIPPED_SNAPSHOT_INVALID');
    assert.equal(recAdcCalls, 0);
    assert.equal(recFetchCalls, 0);
    assert.equal(
      recDefault.report.snapshotIntegrity.expectedSnapshotSha256,
      EXPECTED_SNAPSHOT_SHA256
    );
    assert.equal(recDefault.report.snapshotIntegrity.manifestShaMatchesSnapshot, true);
    assert.equal(recDefault.report.snapshotIntegrity.snapshotShaMatchesExpected, false);

    // 28d. End-to-end CLI process checks (offline, isolated empty PATH so gcloud cannot run):
    // 1) --preflight uses hard-locked EXPECTED_SNAPSHOT_SHA256 and fails fast before ADC/network
    let cliPreflightErr = null;
    try {
      await execFileAsync(
        process.execPath,
        [
          VERIFY_SCRIPT_PATH,
          '--preflight',
          '--snapshot',
          modifiedFixture.snapshotPath,
          '--manifest',
          modifiedFixture.manifestPath,
        ],
        { env: { PATH: '' } }
      );
    } catch (err) {
      cliPreflightErr = err;
    }
    assert.ok(cliPreflightErr && cliPreflightErr.code === 1);
    const cliPreflightOut = JSON.parse(cliPreflightErr.stdout);
    assert.equal(cliPreflightOut.ok, false);
    assert.equal(cliPreflightOut.adc.ok, false);
    assert.equal(cliPreflightOut.adc.error, null);
    assert.equal(cliPreflightOut.sourceReadAccess.ok, false);
    assert.equal(cliPreflightOut.destinationReadAccess.ok, false);
    assert.equal(
      cliPreflightOut.snapshotIntegrity.expectedSnapshotSha256,
      EXPECTED_SNAPSHOT_SHA256
    );
    assert.equal(cliPreflightOut.snapshotIntegrity.manifestShaMatchesSnapshot, true);
    assert.equal(cliPreflightOut.snapshotIntegrity.snapshotShaMatchesExpected, false);

    // 2) CLI rejects --expected-sha256 and --expected-sha256=<hash> with non-zero exit before ADC/network
    for (const cliArgs of [
      ['--preflight', '--expected-sha256', modifiedFixture.snapshotSha256],
      ['--preflight', `--expected-sha256=${modifiedFixture.snapshotSha256}`],
    ]) {
      let flagErr = null;
      try {
        await execFileAsync(process.execPath, [VERIFY_SCRIPT_PATH, ...cliArgs], {
          env: { PATH: '' },
        });
      } catch (err) {
        flagErr = err;
      }
      assert.ok(flagErr && flagErr.code === 1);
      assert.ok(String(flagErr.stderr).includes('Unknown CLI argument: --expected-sha256'));
    }
  } finally {
    modifiedFixture.cleanup();
  }
});


