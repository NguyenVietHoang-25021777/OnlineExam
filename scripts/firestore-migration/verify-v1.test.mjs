import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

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
  EXPECTED_TOTAL_COLLECTIONS,
  EXPECTED_TOTAL_DOCUMENTS,
  findSourceReferencePaths,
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
 * Creates a strictly offline in-memory mock Firestore REST v1 server supporting
 * both locked source and locked destination databases with configurable pagination
 * and fault injection. Also records every HTTP request for read-only verification.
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
    };
    requests.push(reqRecord);

    if (onRequest) {
      const override = await onRequest(reqRecord, requests.length);
      if (override) {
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

function createTempAuditDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartexam-verify-test-'));
  const snapshotPath = path.join(dir, 'firestore-source-snapshot-v1.json');
  const manifestPath = path.join(dir, 'firestore-source-manifest-v1.json');
  const reportJsonPath = path.join(dir, 'firestore-reconciliation-v1.json');
  const reportMdPath = path.join(dir, 'firestore-reconciliation-v1.md');

  const snapshotObj = {
    source: {
      projectId: LOCKED_SOURCE_PROJECT,
      databaseId: LOCKED_SOURCE_DATABASE,
    },
    collections: {},
  };
  const snapshotText = JSON.stringify(snapshotObj, null, 2);
  fs.writeFileSync(snapshotPath, snapshotText, 'utf-8');
  const snapshotSha256 = sha256HexUpper(Buffer.from(snapshotText, 'utf-8'));

  const manifestObj = {
    source: {
      projectId: LOCKED_SOURCE_PROJECT,
      databaseId: LOCKED_SOURCE_DATABASE,
    },
    destination: {
      projectId: LOCKED_DEST_PROJECT,
      databaseId: LOCKED_DEST_DATABASE,
    },
    snapshotSha256,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifestObj, null, 2), 'utf-8');

  return {
    dir,
    snapshotPath,
    manifestPath,
    reportJsonPath,
    reportMdPath,
    snapshotSha256,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

// ============================================================================
// TESTS 1–13: RECURSIVE FIRESTORE TYPED VALUE CANONICALIZATION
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

  const diffVsMissing = compareDocumentFields({ active: { booleanValue: false } }, {});
  assert.equal(diffVsMissing.equal, false);
  assert.deepEqual(diffVsMissing.differingFieldPaths, ['active']);

  const diffVsString = compareDocumentFields(
    { active: { booleanValue: false } },
    { active: { stringValue: 'false' } }
  );
  assert.equal(diffVsString.equal, false);
  assert.deepEqual(diffVsString.differingFieldPaths, ['active']);
});

test('3. Canonicalize integerValue larger than Number.MAX_SAFE_INTEGER without precision loss', () => {
  // Both values would round to 9007199254740992 if cast to JS Number!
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

  // Distinct from doubleValue with same numeric appearance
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

  // Nanoseconds preserved and distinct (JS Date would truncate both to .123!)
  const nanoA = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00.123000001Z' });
  const nanoB = canonicalizeFirestoreValue({ timestampValue: '2026-04-01T00:00:00.123000002Z' });
  assert.notDeepEqual(nanoA, nanoB);
});

test('6. Canonicalize bytesValue comparing actual byte contents (not just length)', () => {
  const bytesHelloStd = Buffer.from([0x01, 0xfb, 0xff, 0x42]).toString('base64');
  const bytesHelloUrl = bytesHelloStd.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytesDifferentSameLen = Buffer.from([0x01, 0xfb, 0xff, 0x43]).toString('base64');

  assert.deepEqual(
    canonicalizeFirestoreValue({ bytesValue: bytesHelloStd }),
    canonicalizeFirestoreValue({ bytesValue: bytesHelloUrl })
  );

  const diff = compareDocumentFields(
    { payload: { bytesValue: bytesHelloStd } },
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

  // Protobuf omits zero latitude/longitude fields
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
    {
      answers: {
        arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] },
      },
    },
    {
      answers: {
        arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] },
      },
    }
  );
  assert.equal(eq.equal, true);

  const swapped = compareDocumentFields(
    {
      answers: {
        arrayValue: { values: [{ stringValue: 'A' }, { stringValue: 'B' }] },
      },
    },
    {
      answers: {
        arrayValue: { values: [{ stringValue: 'B' }, { stringValue: 'A' }] },
      },
    }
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

test('11. Canonicalize empty mapValue ({} and { fields: {} }) and preserve it', () => {
  const m1 = canonicalizeFirestoreValue({ mapValue: {} });
  const m2 = canonicalizeFirestoreValue({ mapValue: { fields: {} } });
  assert.deepEqual(m1, { $t: 'map', v: [] });
  assert.deepEqual(m1, m2);

  // Distinct from missing field and distinct from empty array
  assert.equal(compareDocumentFields({ extra: { mapValue: {} } }, {}).equal, false);
  assert.equal(
    compareDocumentFields({ extra: { mapValue: {} } }, { extra: { arrayValue: {} } }).equal,
    false
  );
});

test('12. Canonicalize empty arrayValue ({} and { values: [] }) and preserve it', () => {
  const a1 = canonicalizeFirestoreValue({ arrayValue: {} });
  const a2 = canonicalizeFirestoreValue({ arrayValue: { values: [] } });
  assert.deepEqual(a1, { $t: 'array', v: [] });
  assert.deepEqual(a1, a2);

  assert.equal(compareDocumentFields({ items: { arrayValue: {} } }, {}).equal, false);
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

  // Also ensure top-level empty document fields canonicalize cleanly
  assert.deepEqual(canonicalizeFieldsMap(undefined), { $t: 'map', v: [] });
  assert.deepEqual(canonicalizeFieldsMap({}), { $t: 'map', v: [] });
});

// ============================================================================
// TESTS 14–18: DOCUMENT & COLLECTION DISCREPANCY DETECTION
// ============================================================================

test('14, 15, 16. Detect MISSING document, EXTRA document, and CONTENT_MISMATCH without leaking values/PII', async () => {
  const audit = createTempAuditDir();
  const secretQuestionText = 'SENSITIVE_EXAM_QUESTION_SECRET_9911';
  const secretStudentEmail = 'student.private.pii@example.com';

  const mock = createMockDualFirestore({
    sourceCollections: {
      questions: [
        {
          id: 'q1',
          fields: { prompt: { stringValue: secretQuestionText }, points: { integerValue: '5' } },
          createTime: '2026-01-01T00:00:00Z',
          updateTime: '2026-01-02T00:00:00Z',
        },
        {
          id: 'q2_missing_in_dest',
          fields: { prompt: { stringValue: secretQuestionText } },
        },
        {
          id: 'q3_mismatch',
          fields: {
            prompt: { stringValue: secretQuestionText },
            authorEmail: { stringValue: secretStudentEmail },
            points: { integerValue: '10' },
          },
        },
      ],
    },
    destCollections: {
      questions: [
        // q1 has different createTime/updateTime (must still MATCH!)
        {
          id: 'q1',
          fields: { prompt: { stringValue: secretQuestionText }, points: { integerValue: '5' } },
          createTime: '2026-12-08T01:00:00Z',
          updateTime: '2026-12-08T01:00:00Z',
        },
        // q2_missing_in_dest absent -> MISSING
        // q3_mismatch has altered points -> CONTENT_MISMATCH
        {
          id: 'q3_mismatch',
          fields: {
            prompt: { stringValue: secretQuestionText },
            authorEmail: { stringValue: secretStudentEmail },
            points: { integerValue: '99' },
          },
        },
        // q4_extra_in_dest -> EXTRA
        {
          id: 'q4_extra_in_dest',
          fields: { prompt: { stringValue: 'extra' } },
        },
      ],
    },
  });

  try {
    const res = await runReconciliation({
      confirmSource: LOCKED_SOURCE_PROJECT,
      confirmDestination: LOCKED_DEST_PROJECT,
      snapshotPath: audit.snapshotPath,
      manifestPath: audit.manifestPath,
      expectedSnapshotSha256: audit.snapshotSha256,
      reportJsonPath: audit.reportJsonPath,
      reportMdPath: audit.reportMdPath,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'ya29.SECRET_ACCESS_TOKEN_MUST_NEVER_APPEAR',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(res.status, 'FAIL');
    assert.equal(res.ok, false);
    assert.equal(res.report.summary.matchedDocumentCount, 1);
    assert.equal(res.report.summary.missingDocumentCount, 1);
    assert.equal(res.report.summary.extraDocumentCount, 1);
    assert.equal(res.report.summary.contentMismatchDocumentCount, 1);

    const byId = new Map(res.report.discrepancies.map((d) => [d.documentId, d]));
    assert.equal(byId.get('q2_missing_in_dest').mismatchType, 'MISSING');
    assert.equal(byId.get('q4_extra_in_dest').mismatchType, 'EXTRA');
    assert.equal(byId.get('q3_mismatch').mismatchType, 'CONTENT_MISMATCH');
    assert.deepEqual(byId.get('q3_mismatch').differingFieldPaths, ['points']);

    // Verify reports written locally contain ZERO sensitive content, PII, or access tokens
    const jsonRaw = fs.readFileSync(audit.reportJsonPath, 'utf-8');
    const mdRaw = fs.readFileSync(audit.reportMdPath, 'utf-8');
    for (const content of [jsonRaw, mdRaw]) {
      assert.equal(content.includes(secretQuestionText), false);
      assert.equal(content.includes(secretStudentEmail), false);
      assert.equal(content.includes('SECRET_ACCESS_TOKEN_MUST_NEVER_APPEAR'), false);
    }
  } finally {
    audit.cleanup();
  }
});

test('17 & 18. Detect MISSING collection and EXTRA collection', async () => {
  const mock = createMockDualFirestore({
    sourceCollections: {
      admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
      only_in_source: [{ id: 's1', fields: { ok: { booleanValue: true } } }],
    },
    destCollections: {
      admins: [{ id: 'a1', fields: { role: { stringValue: 'admin' } } }],
      only_in_dest: [{ id: 'd1', fields: { ok: { booleanValue: true } } }],
    },
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    logger: silentLogger,
  });

  assert.equal(res.status, 'FAIL');
  assert.deepEqual(res.report.missingCollections, ['only_in_source']);
  assert.deepEqual(res.report.extraCollections, ['only_in_dest']);
  assert.equal(res.report.summary.missingCollectionCount, 1);
  assert.equal(res.report.summary.extraCollectionCount, 1);
  assert.equal(res.report.summary.missingDocumentCount, 1);
  assert.equal(res.report.summary.extraDocumentCount, 1);
  assert.equal(res.report.summary.matchedDocumentCount, 1);
});

// ============================================================================
// TESTS 19–25: PAGINATION, RETRY, FAIL-CLOSED, SOURCE REFS, READ-ONLY GUARD
// ============================================================================

test('19. API pagination reads all collection pages AND all document pages until nextPageToken is exhausted', async () => {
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

  const mock = createMockDualFirestore({
    sourceCollections: cols,
    destCollections: cols,
    collectionPageSize: 1, // Forces 3 pages for :listCollectionIds
    docPageSize: 2, // Forces multi-page document listing for every collection
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    collectionPageSize: 1,
    documentPageSize: 2,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    logger: silentLogger,
  });

  assert.equal(res.status, 'PASS');
  assert.equal(res.report.summary.sourceCollectionCount, 3);
  assert.equal(res.report.summary.destinationCollectionCount, 3);
  assert.equal(res.report.summary.matchedDocumentCount, 12);
  const colA = res.report.collections.find((c) => c.collection === 'col_a');
  assert.equal(colA.sourcePagesRead, 3);
  assert.equal(colA.destinationPagesRead, 3);
});

test('20. API 429 retries with bounded backoff and succeeds', async () => {
  let hits = 0;
  const sleeps = [];
  const mock = createMockDualFirestore({
    sourceCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
    destCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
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

  assert.equal(res.status, 'PASS');
  assert.equal(sleeps.length, 2);
  assert.ok(sleeps.every((ms) => ms > 0 && ms <= 2000));
});

test('21. API 500 retries with bounded backoff; succeeds when recovered and returns INCOMPLETE when retries exhausted', async () => {
  // 21a. Transient 500 recovers on 2nd retry
  let getHits = 0;
  const mockRecover = createMockDualFirestore({
    sourceCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
    destCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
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
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mockRecover.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    backoffBaseMs: 10,
    maxRetries: 2,
    logger: silentLogger,
  });
  assert.equal(recovered.status, 'PASS');

  // 21b. Persistent 500 exhausts bounded retries -> INCOMPLETE (never PASS)
  let persistentHits = 0;
  const mockPersistent = createMockDualFirestore({
    sourceCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
    destCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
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
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mockPersistent.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    backoffBaseMs: 10,
    maxRetries: 2,
    logger: silentLogger,
  });
  assert.equal(failed.status, 'INCOMPLETE');
  assert.equal(failed.ok, false);
  assert.equal(persistentHits, 3); // 1 initial + 2 retries = 3 bounded attempts
  assert.equal(failed.report.summary.apiErrorCount, 1);
});

test('22. API 403 fails closed immediately (0 retries, distinct AUTH_ERROR, status INCOMPLETE)', async () => {
  let forbiddenHits = 0;
  let sleepCalls = 0;
  const mock = createMockDualFirestore({
    sourceCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
    destCollections: { admins: [{ id: 'a1', fields: { k: { stringValue: 'v' } } }] },
    onRequest: (req) => {
      if (req.method === 'GET' && req.url.startsWith(DST_BASE_URL)) {
        forbiddenHits += 1;
        return { status: 403, json: { error: { code: 403, message: 'PERMISSION_DENIED' } } };
      }
      return null;
    },
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {
      sleepCalls += 1;
    },
    maxRetries: 5,
    logger: silentLogger,
  });

  assert.equal(res.status, 'INCOMPLETE');
  assert.equal(res.ok, false);
  assert.equal(forbiddenHits, 1);
  assert.equal(sleepCalls, 0);
  assert.equal(res.report.apiErrors.length, 1);
  assert.equal(res.report.apiErrors[0].category, 'AUTH_ERROR');
  assert.equal(res.report.apiErrors[0].httpStatus, 403);
});

test('23. Single-page and empty collection responses without nextPageToken complete cleanly', async () => {
  const mock = createMockDualFirestore({
    sourceCollections: { empty_col: [], single_col: [{ id: 'd1', fields: {} }] },
    destCollections: { empty_col: [], single_col: [{ id: 'd1', fields: {} }] },
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    logger: silentLogger,
  });

  assert.equal(res.status, 'PASS');
  assert.equal(res.report.summary.sourceCollectionCount, 2);
  assert.equal(res.report.summary.matchedDocumentCount, 1);
  const emptyReport = res.report.collections.find((c) => c.collection === 'empty_col');
  assert.equal(emptyReport.sourceCount, 0);
  assert.equal(emptyReport.destinationCount, 0);
  assert.equal(emptyReport.sourcePagesRead, 1);
  assert.equal(emptyReport.destinationPagesRead, 1);
  assert.equal(emptyReport.status, 'PASS');
});

test('24. Detects referenceValue pointing to old source project as separate warning without false failure', async () => {
  const oldRef = `${LOCKED_SOURCE_PREFIX}classes/class_legacy`;
  const fieldsWithOldRef = {
    linkedClass: { referenceValue: oldRef },
    nested: {
      mapValue: {
        fields: {
          refs: { arrayValue: { values: [{ referenceValue: oldRef }] } },
        },
      },
    },
  };

  assert.deepEqual(findSourceReferencePaths(fieldsWithOldRef), ['linkedClass', 'nested.refs[0]']);

  const mock = createMockDualFirestore({
    sourceCollections: { assignments: [{ id: 'asg_1', fields: fieldsWithOldRef }] },
    destCollections: { assignments: [{ id: 'asg_1', fields: fieldsWithOldRef }] },
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    logger: silentLogger,
  });

  // Content matches verbatim -> PASS, while warnings are explicitly surfaced
  assert.equal(res.status, 'PASS');
  assert.equal(res.report.summary.sourceReferenceWarningCount, 4); // 2 on source + 2 on dest
  const md = renderMarkdownReport(res.report);
  assert.ok(md.includes('linkedClass'));
  assert.ok(md.includes('nested.refs[0]'));
});

test('25. Strictly forbids ANY HTTP write request, write RPC, untrusted host, or unlocked project/database', async () => {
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
    ['https://evil.example.com/v1/projects/smart-exam-84736/databases/(default)/documents/admins', { method: 'GET' }],
  ];

  for (const [url, init] of forbiddenCases) {
    assert.throws(
      () => assertReadOnlyRequest(url, init),
      (err) => err instanceof VerificationError,
      `Expected read-only guard to block ${init.method || 'GET'} ${url}`
    );
  }

  // Also verify an end-to-end reconciliation run issues ONLY GET and read-only :listCollectionIds POST
  const mock = createMockDualFirestore({
    sourceCollections: { admins: [{ id: 'a1', fields: { ok: { booleanValue: true } } }] },
    destCollections: { admins: [{ id: 'a1', fields: { ok: { booleanValue: true } } }] },
  });

  await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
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
});

// ============================================================================
// ADDITIONAL SAFETY TESTS: DUPLICATES, ADC WINDOWS/LINUX, CLI LOCK, PREFLIGHT
// ============================================================================

test('26. Duplicate document IDs in API responses force fail-closed INCOMPLETE status', async () => {
  const mock = createMockDualFirestore({
    sourceCollections: {
      admins: [
        { id: 'dup1', fields: { v: { integerValue: '1' } } },
        { id: 'dup1', fields: { v: { integerValue: '1' } } },
      ],
    },
    destCollections: {
      admins: [{ id: 'dup1', fields: { v: { integerValue: '1' } } }],
    },
  });

  const res = await runReconciliation({
    confirmSource: LOCKED_SOURCE_PROJECT,
    confirmDestination: LOCKED_DEST_PROJECT,
    skipPreflight: true,
    writeReports: false,
    fetchImpl: mock.mockFetch,
    getAccessToken: async () => 'fake-token',
    sleepImpl: async () => {},
    logger: silentLogger,
  });

  assert.equal(res.status, 'INCOMPLETE');
  assert.ok(res.report.apiErrors.some((e) => e.code === 'DUPLICATE_DOC_ID'));
});

test('27. Windows/Linux ADC provider uses fixed safe commands, caches token, and never leaks tokens', async () => {
  const calls = [];
  let fakeNow = 1_700_000_000_000;

  const winProvider = createAdcTokenProvider({
    platform: 'win32',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
    nowImpl: () => fakeNow,
    execFileImpl: async (file, args, opts) => {
      calls.push({ file, args, opts });
      return { stdout: 'ya29.win-verify-token\r\n' };
    },
  });

  assert.equal(await winProvider(), 'ya29.win-verify-token');
  assert.equal(await winProvider(), 'ya29.win-verify-token');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].file, 'C:\\Windows\\System32\\cmd.exe');
  assert.deepEqual(calls[0].args, [...ADC_WINDOWS_CMD_ARGS]);
  assert.equal(calls[0].opts.timeout, ADC_TOKEN_TIMEOUT_MS);
  assert.equal(calls[0].opts.shell, undefined);

  fakeNow += ADC_TOKEN_CACHE_TTL_MS;
  await winProvider();
  assert.equal(calls.length, 2);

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
});

test('28. CLI hard-locks identities, rejects override flags, validates confirmations, and preflight probes both DBs', async () => {
  assert.equal(EXPECTED_TOTAL_COLLECTIONS, 25);
  assert.equal(EXPECTED_TOTAL_DOCUMENTS, 565);
  assert.equal(Object.keys(EXPECTED_COLLECTION_COUNTS).length, 25);

  // Reject identity overrides
  for (const badFlag of ['--source-project', '--source-database', '--dest-project', '--dest-database']) {
    assert.throws(
      () => parseCliArgs(['--preflight', badFlag, 'other']),
      (err) => err instanceof VerificationError && err.code === 'IDENTITY_OVERRIDE_FORBIDDEN'
    );
  }

  // Execute requires exact dual confirmations
  assert.throws(
    () => parseCliArgs(['--execute', '--confirm-destination', LOCKED_DEST_PROJECT]),
    (err) => err instanceof VerificationError && err.code === 'MISSING_SOURCE_CONFIRMATION'
  );
  assert.throws(
    () => parseCliArgs(['--execute', '--confirm-source', LOCKED_SOURCE_PROJECT]),
    (err) => err instanceof VerificationError && err.code === 'MISSING_DESTINATION_CONFIRMATION'
  );

  const validExec = parseCliArgs([
    '--execute',
    '--confirm-source',
    LOCKED_SOURCE_PROJECT,
    '--confirm-destination',
    LOCKED_DEST_PROJECT,
  ]);
  assert.equal(validExec.execute, true);

  // Preflight passes cleanly against offline mock
  const audit = createTempAuditDir();
  const mock = createMockDualFirestore({
    sourceCollections: { admins: [] },
    destCollections: { admins: [] },
  });
  try {
    const pf = await runPreflight({
      snapshotPath: audit.snapshotPath,
      manifestPath: audit.manifestPath,
      expectedSnapshotSha256: audit.snapshotSha256,
      fetchImpl: mock.mockFetch,
      getAccessToken: async () => 'ya29.mock-preflight-token',
      sleepImpl: async () => {},
    });
    assert.equal(pf.ok, true);
    assert.equal(pf.sourceReadAccess.ok, true);
    assert.equal(pf.destinationReadAccess.ok, true);
    assert.equal(JSON.stringify(pf).includes('ya29.mock-preflight-token'), false);
  } finally {
    audit.cleanup();
  }
});
