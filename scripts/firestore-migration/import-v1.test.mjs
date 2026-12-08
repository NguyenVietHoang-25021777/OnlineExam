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
  assertLockedExecuteIdentities,
  buildCommitBatches,
  buildDocumentsPrefix,
  computeCanonicalFieldsHash,
  createAdcTokenProvider,
  EXPECTED_COLLECTIONS_MAP,
  EXPECTED_DEST_DATABASE,
  EXPECTED_DEST_PROJECT,
  EXPECTED_SOURCE_DATABASE,
  EXPECTED_SOURCE_PROJECT,
  EXPECTED_TOTAL_COLLECTIONS,
  EXPECTED_TOTAL_DOCUMENTS,
  MAX_BATCH_BYTES,
  MAX_BATCH_DOCS,
  MigrationHardStopError,
  parseCliArgs,
  runMigration,
  sha256HexUpper,
  WAVES,
} from './import-v1.mjs';

const SOURCE_PREFIX = buildDocumentsPrefix(EXPECTED_SOURCE_PROJECT, EXPECTED_SOURCE_DATABASE);
const DEST_PREFIX = buildDocumentsPrefix(EXPECTED_DEST_PROJECT, EXPECTED_DEST_DATABASE);

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

/**
 * Helper to create a temporary offline fixture workspace (outside repo root).
 */
function createTempFixture({
  collectionsData,
  wavesOverride,
  corruptManifestSha = false,
}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartexam-mig-test-'));
  const snapshotPath = path.join(dir, 'snapshot.json');
  const manifestPath = path.join(dir, 'manifest.json');
  const checkpointPath = path.join(dir, 'checkpoint.json');

  const snapshotObj = {
    source: {
      projectId: EXPECTED_SOURCE_PROJECT,
      databaseId: EXPECTED_SOURCE_DATABASE,
    },
    collections: collectionsData,
  };

  const snapshotText = JSON.stringify(snapshotObj, null, 2);
  fs.writeFileSync(snapshotPath, snapshotText, 'utf-8');
  const snapshotSha256 = sha256HexUpper(Buffer.from(snapshotText, 'utf-8'));

  const totalDocs = Object.values(collectionsData).reduce((sum, arr) => sum + arr.length, 0);
  const manifestObj = {
    source: {
      projectId: EXPECTED_SOURCE_PROJECT,
      databaseId: EXPECTED_SOURCE_DATABASE,
    },
    destination: {
      projectId: EXPECTED_DEST_PROJECT,
      databaseId: EXPECTED_DEST_DATABASE,
    },
    snapshotSha256: corruptManifestSha ? '0'.repeat(64) : snapshotSha256,
    totalCollections: Object.keys(collectionsData).length,
    totalDocuments: totalDocs,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifestObj, null, 2), 'utf-8');

  return {
    dir,
    snapshotPath,
    manifestPath,
    checkpointPath,
    snapshotSha256,
    waves: wavesOverride,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

/**
 * Builds an in-memory mock Firestore REST v1 fetch implementation.
 * Strictly offline — zero real network traffic.
 */
function createMockFirestoreServer({
  initialDocs = new Map(),
  onCommitAttempt = null,
  onGetAttempt = null,
} = {}) {
  /** @type {Map<string, { name: string, fields: Record<string, any>, createTime: string, updateTime: string }>} */
  const store = new Map(initialDocs);
  const commitRequests = [];
  const getRequests = [];
  let listCalls = 0;

  async function mockFetch(url, init = {}) {
    const method = (init.method || 'GET').toUpperCase();
    const urlStr = String(url);

    // 1. :listCollectionIds
    if (method === 'POST' && urlStr.endsWith(':listCollectionIds')) {
      listCalls += 1;
      const colSet = new Set();
      for (const docName of store.keys()) {
        const rel = docName.slice(DEST_PREFIX.length);
        const col = rel.split('/')[0];
        if (col) colSet.add(col);
      }
      return new Response(JSON.stringify({ collectionIds: Array.from(colSet).sort() }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. :commit
    if (method === 'POST' && urlStr.endsWith(':commit')) {
      const bodyStr = String(init.body || '');
      const parsed = JSON.parse(bodyStr);
      const attemptNo = commitRequests.length + 1;
      commitRequests.push({
        attemptNo,
        url: urlStr,
        byteLength: Buffer.byteLength(bodyStr, 'utf-8'),
        writes: parsed.writes,
      });

      if (onCommitAttempt) {
        const custom = await onCommitAttempt({ attemptNo, parsed, store });
        if (custom !== undefined) {
          if (custom instanceof Error) throw custom;
          return custom;
        }
      }

      // Enforce currentDocument.exists === false atomically like real Firestore
      for (const w of parsed.writes) {
        if (w?.currentDocument?.exists === false && store.has(w.update.name)) {
          return new Response(
            JSON.stringify({ error: { code: 409, status: 'ALREADY_EXISTS', message: 'Document already exists' } }),
            { status: 409, headers: { 'Content-Type': 'application/json' } }
          );
        }
      }

      const now = new Date().toISOString();
      const writeResults = [];
      for (const w of parsed.writes) {
        store.set(w.update.name, {
          name: w.update.name,
          fields: structuredClone(w.update.fields || {}),
          createTime: now,
          updateTime: now,
        });
        writeResults.push({ updateTime: now });
      }
      return new Response(JSON.stringify({ writeResults, commitTime: now }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 3. GET single document
    if (method === 'GET' && urlStr.includes('/documents/')) {
      const idx = urlStr.indexOf('/documents/');
      const relEncoded = urlStr.slice(idx + '/documents/'.length);
      const rel = relEncoded.split('/').map(decodeURIComponent).join('/');
      const fullName = `${DEST_PREFIX}${rel}`;
      getRequests.push({ url: urlStr, fullName });

      if (onGetAttempt) {
        const custom = await onGetAttempt({ fullName, store });
        if (custom !== undefined) {
          if (custom instanceof Error) throw custom;
          return custom;
        }
      }

      if (!store.has(fullName)) {
        return new Response(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND' } }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(store.get(fullName)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    throw new Error(`Unexpected mock fetch: ${method} ${urlStr}`);
  }

  return {
    store,
    commitRequests,
    getRequests,
    getListCalls: () => listCalls,
    mockFetch,
  };
}

function makeSourceDoc(collectionId, docId, fields) {
  return {
    name: `${SOURCE_PREFIX}${collectionId}/${docId}`,
    fields,
    createTime: '2026-01-01T00:00:00.000000Z',
    updateTime: '2026-01-02T00:00:00.000000Z',
  };
}

test('1. Exact 8-wave plan invariants (25 collections, 565 total documents)', () => {
  assert.equal(WAVES.length, 8);
  assert.equal(EXPECTED_TOTAL_COLLECTIONS, 25);
  assert.equal(EXPECTED_TOTAL_DOCUMENTS, 565);

  // Separate collections preserved (never merged)
  assert.equal(EXPECTED_COLLECTIONS_MAP.get('uploaded_files')?.expectedCount, 48);
  assert.equal(EXPECTED_COLLECTIONS_MAP.get('uploadedFiles')?.expectedCount, 42);
  assert.equal(EXPECTED_COLLECTIONS_MAP.get('answer_keys')?.expectedCount, 64);
  assert.equal(EXPECTED_COLLECTIONS_MAP.get('exam_answer_keys')?.expectedCount, 3);
});

test('2. Batching enforces <= 50 docs AND <= 4 MiB byte cap, and ALWAYS sets currentDocument.exists=false', () => {
  // 2a. 120 small docs -> 50 + 50 + 20
  const smallDocs = Array.from({ length: 120 }, (_, i) => ({
    collectionId: 'students',
    docId: `stu_${String(i).padStart(3, '0')}`,
    docKey: `students/stu_${String(i).padStart(3, '0')}`,
    destinationName: `${DEST_PREFIX}students/stu_${String(i).padStart(3, '0')}`,
    fields: { idx: { integerValue: String(i) } },
  }));
  const smallBatches = buildCommitBatches(smallDocs);
  assert.deepEqual(
    smallBatches.map((b) => b.docs.length),
    [50, 50, 20]
  );
  for (const b of smallBatches) {
    assert.ok(b.docs.length <= MAX_BATCH_DOCS);
    assert.ok(b.byteLength <= MAX_BATCH_BYTES);
    for (const w of b.writes) {
      assert.deepEqual(w.currentDocument, { exists: false });
    }
  }

  // 2b. Large docs (~900 KiB each x 6 = ~5.4 MiB) -> splits cleanly under 4 MiB
  const bigStr = 'A'.repeat(900 * 1024);
  const largeDocs = Array.from({ length: 6 }, (_, i) => ({
    collectionId: 'questions',
    docId: `q_${i}`,
    docKey: `questions/q_${i}`,
    destinationName: `${DEST_PREFIX}questions/q_${i}`,
    fields: { body: { stringValue: bigStr } },
  }));
  const largeBatches = buildCommitBatches(largeDocs);
  assert.ok(largeBatches.length >= 2, 'Large docs must split into multiple batches under 4 MiB');
  let totalLarge = 0;
  for (const b of largeBatches) {
    totalLarge += b.docs.length;
    assert.ok(b.docs.length <= MAX_BATCH_DOCS);
    assert.ok(b.byteLength <= MAX_BATCH_BYTES, `Batch exceeded 4 MiB: ${b.byteLength}`);
    for (const w of b.writes) {
      assert.deepEqual(w.currentDocument, { exists: false });
    }
  }
  assert.equal(totalLarge, 6);

  // 2c. Single doc > 4 MiB hard-stops
  const oversized = [
    {
      collectionId: 'questions',
      docId: 'huge',
      docKey: 'questions/huge',
      destinationName: `${DEST_PREFIX}questions/huge`,
      fields: { body: { stringValue: 'X'.repeat(MAX_BATCH_BYTES + 1024) } },
    },
  ];
  assert.throws(
    () => buildCommitBatches(oversized),
    (err) => err instanceof MigrationHardStopError && err.code === 'SINGLE_DOC_EXCEEDS_BATCH_BYTE_LIMIT'
  );
});

test('3. Timeout with partial/committed server state reconciles via GET without duplicates or overwrites', async () => {
  const wavesOverride = [
    { wave: 1, collections: [{ name: 'admins', expectedCount: 3 }] },
  ];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [
        makeSourceDoc('admins', 'u_c', { role: { stringValue: 'admin' }, seq: { integerValue: '3' } }),
        makeSourceDoc('admins', 'u_a', { role: { stringValue: 'admin' }, seq: { integerValue: '1' } }),
        makeSourceDoc('admins', 'u_b', { role: { stringValue: 'admin' }, seq: { integerValue: '2' } }),
      ],
    },
  });

  try {
    const server = createMockFirestoreServer({
      onCommitAttempt: ({ attemptNo, parsed, store }) => {
        // First commit attempt: simulate first 2 docs actually landed on server, then connection timed out!
        if (attemptNo === 1) {
          const now = '2026-03-01T12:00:00Z';
          for (const w of parsed.writes.slice(0, 2)) {
            store.set(w.update.name, {
              name: w.update.name,
              fields: structuredClone(w.update.fields),
              createTime: now,
              updateTime: now,
            });
          }
          const timeoutErr = new Error('Simulated timeout after partial commit');
          timeoutErr.name = 'AbortError';
          return timeoutErr;
        }
        return undefined;
      },
    });

    const result = await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      execute: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => 'fake-test-token-never-logged',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(result.ok, true);
    assert.equal(server.store.size, 3);
    assert.equal(server.commitRequests.length, 2);

    // First commit sent all 3 sorted stably: u_a, u_b, u_c
    assert.deepEqual(
      server.commitRequests[0].writes.map((w) => w.update.name),
      [`${DEST_PREFIX}admins/u_a`, `${DEST_PREFIX}admins/u_b`, `${DEST_PREFIX}admins/u_c`]
    );
    // Reconciliation performed GET on all 3 docs
    assert.equal(server.getRequests.length, 3);
    // Second commit ONLY retried u_c (the single 404 doc) — u_a and u_b were NOT retried or overwritten!
    assert.deepEqual(
      server.commitRequests[1].writes.map((w) => w.update.name),
      [`${DEST_PREFIX}admins/u_c`]
    );
    assert.deepEqual(server.commitRequests[1].writes[0].currentDocument, { exists: false });

    const colSummary = result.summary.wavesReport[0].collections[0];
    assert.equal(colSummary.reconciledExisting, 2);
    assert.equal(colSummary.committedNow, 1);
    assert.equal(colSummary.verifiedTotal, 3);
  } finally {
    fixture.cleanup();
  }
});

test('4. Resume skips previously verified documents and never re-writes them', async () => {
  const wavesOverride = [
    { wave: 1, collections: [{ name: 'admins', expectedCount: 2 }] },
    { wave: 2, collections: [{ name: 'subjects', expectedCount: 2 }] },
  ];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [
        makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } }),
        makeSourceDoc('admins', 'a2', { uid: { stringValue: 'a2' } }),
      ],
      subjects: [
        makeSourceDoc('subjects', 's1', { name: { stringValue: 'Math' } }),
        makeSourceDoc('subjects', 's2', { name: { stringValue: 'Physics' } }),
      ],
    },
  });

  try {
    const server = createMockFirestoreServer();

    // Run Wave 1
    await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      selectedWaves: [1],
      execute: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => 'fake-test-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(server.commitRequests.length, 1);
    assert.equal(server.getListCalls(), 1);

    // Calling without --resume must hard-stop
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          waves: wavesOverride,
          selectedWaves: [1, 2],
          execute: true,
          resume: false,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: server.mockFetch,
          getAccessToken: async () => 'fake-test-token',
          sleepImpl: async () => {},
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'CHECKPOINT_EXISTS_WITHOUT_RESUME'
    );

    // Now run Wave 1 + Wave 2 with --resume
    const resumed = await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      selectedWaves: [1, 2],
      execute: true,
      resume: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => 'fake-test-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(resumed.ok, true);
    // Only 1 new commit (for Wave 2 subjects); Wave 1 admins were NOT re-committed
    assert.equal(server.commitRequests.length, 2);
    assert.deepEqual(
      server.commitRequests[1].writes.map((w) => w.update.name),
      [`${DEST_PREFIX}subjects/s1`, `${DEST_PREFIX}subjects/s2`]
    );
    assert.equal(resumed.summary.wavesReport[0].collections[0].skippedAlreadyVerified, 2);
    assert.equal(resumed.summary.wavesReport[0].collections[0].committedNow, 0);
    assert.equal(resumed.summary.wavesReport[1].collections[0].committedNow, 2);
  } finally {
    fixture.cleanup();
  }
});

test('5. Hash mismatch on existing destination document triggers immediate HARD STOP without overwriting', async () => {
  const wavesOverride = [
    { wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] },
    { wave: 2, collections: [{ name: 'subjects', expectedCount: 1 }] },
  ];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
      subjects: [makeSourceDoc('subjects', 's1', { name: { stringValue: 'Math' } })],
    },
  });

  try {
    // Seed Wave 1 as already completed in checkpoint, then pre-insert a DIFFERENT subjects/s1 on destination
    const server = createMockFirestoreServer();
    await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      selectedWaves: [1],
      execute: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => 'fake-test-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    // Inject conflicting doc at destination subjects/s1
    const conflictName = `${DEST_PREFIX}subjects/s1`;
    server.store.set(conflictName, {
      name: conflictName,
      fields: { name: { stringValue: 'TAMPERED_CONTENT' } },
      createTime: '2026-03-01T00:00:00Z',
      updateTime: '2026-03-01T00:00:00Z',
    });

    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          waves: wavesOverride,
          selectedWaves: [2],
          execute: true,
          resume: true,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: server.mockFetch,
          getAccessToken: async () => 'fake-test-token',
          sleepImpl: async () => {},
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'HASH_MISMATCH_ON_EXISTING_DOCUMENT'
    );

    // Existing conflicting doc must remain UNTOUCHED (never overwritten)
    assert.equal(server.store.get(conflictName).fields.name.stringValue, 'TAMPERED_CONTENT');
  } finally {
    fixture.cleanup();
  }
});

test('6. Preserves stringValue verbatim (legacy Firebase Storage URL) & enforces referenceValue prefix rules', async () => {
  const legacyUrl =
    'https://firebasestorage.googleapis.com/v0/b/noted-coast-bv4kj.firebasestorage.app/o/verify.pdf';
  const wavesOverride = [
    { wave: 4, collections: [{ name: 'uploaded_files', expectedCount: 1 }] },
  ];

  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      uploaded_files: [
        makeSourceDoc('uploaded_files', 'file_verify_1793518776553', {
          fileId: { stringValue: 'file_verify_1793518776553' },
          downloadUrl: { stringValue: legacyUrl },
          meta: {
            mapValue: {
              fields: {
                zKey: { timestampValue: '2026-01-01T10:00:00.000Z' },
                aKey: { integerValue: '42' },
              },
            },
          },
          optionalRef: {
            referenceValue: `${SOURCE_PREFIX}users/uid_1`,
          },
        }),
      ],
    },
  });

  try {
    const server = createMockFirestoreServer();
    const res = await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      selectedWaves: [4],
      execute: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => 'fake-test-token',
      sleepImpl: async () => {},
      logger: silentLogger,
    });

    assert.equal(res.ok, true);
    const saved = server.store.get(`${DEST_PREFIX}uploaded_files/file_verify_1793518776553`);
    // 1. Legacy Firebase Storage stringValue preserved byte-for-byte
    assert.equal(saved.fields.downloadUrl.stringValue, legacyUrl);
    // 2. Allowed source-prefix referenceValue rewritten cleanly to destination prefix
    assert.equal(saved.fields.optionalRef.referenceValue, `${DEST_PREFIX}users/uid_1`);
    // 3. System metadata createTime/updateTime/name NEVER injected into fields
    assert.equal('createTime' in saved.fields, false);
    assert.equal('updateTime' in saved.fields, false);
    assert.equal('name' in saved.fields, false);
    // 4. Canonical hash ignores map key order and timestampValue `.000Z` vs `Z`
    const srcHash = computeCanonicalFieldsHash(
      {
        downloadUrl: { stringValue: legacyUrl },
        meta: {
          mapValue: {
            fields: {
              zKey: { timestampValue: '2026-01-01T10:00:00.000Z' },
              aKey: { integerValue: '42' },
            },
          },
        },
        optionalRef: { referenceValue: `${SOURCE_PREFIX}users/uid_1` },
      },
      { sourcePrefix: SOURCE_PREFIX, destPrefix: DEST_PREFIX, mode: 'source' }
    ).sha256;
    const dstHash = computeCanonicalFieldsHash(
      {
        optionalRef: { referenceValue: `${DEST_PREFIX}users/uid_1` },
        meta: {
          mapValue: {
            fields: {
              aKey: { integerValue: '42' },
              zKey: { timestampValue: '2026-01-01T10:00:00Z' },
            },
          },
        },
        downloadUrl: { stringValue: legacyUrl },
      },
      { sourcePrefix: SOURCE_PREFIX, destPrefix: DEST_PREFIX, mode: 'destination' }
    ).sha256;
    assert.equal(srcHash, dstHash);
  } finally {
    fixture.cleanup();
  }

  // 6b. Disallowed referenceValue prefix MUST trigger hard stop
  const badRefFixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      uploaded_files: [
        makeSourceDoc('uploaded_files', 'bad_ref', {
          ref: { referenceValue: 'projects/other-project/databases/(default)/documents/users/x' },
        }),
      ],
    },
  });
  try {
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: badRefFixture.snapshotPath,
          manifestPath: badRefFixture.manifestPath,
          checkpointPath: badRefFixture.checkpointPath,
          expectedSnapshotSha256: badRefFixture.snapshotSha256,
          waves: wavesOverride,
          execute: false,
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'UNALLOWED_REFERENCE_VALUE'
    );
  } finally {
    badRefFixture.cleanup();
  }
});

test('7. Pre-flight safety gates: dry-run makes 0 network calls, non-empty destination stops, tampered SHA stops', async () => {
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    // 7a. Dry-run makes ZERO fetch or token calls
    let networkCalled = false;
    const dryRes = await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      waves: wavesOverride,
      execute: false,
      fetchImpl: async () => {
        networkCalled = true;
        throw new Error('fetch must not be called in dry-run');
      },
      getAccessToken: async () => {
        networkCalled = true;
        throw new Error('ADC must not be called in dry-run');
      },
      logger: silentLogger,
    });
    assert.equal(dryRes.ok, true);
    assert.equal(dryRes.dryRun, true);
    assert.equal(networkCalled, false);

    // 7b. Tampered snapshot SHA-256 hard-stops before any network call
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: 'F'.repeat(64),
          waves: wavesOverride,
          execute: false,
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'SNAPSHOT_SHA256_MISMATCH'
    );

    // 7c. Non-empty destination root hard-stops before any documents:commit
    const nonEmptyStore = new Map([
      [
        `${DEST_PREFIX}unexpected_col/doc1`,
        { name: `${DEST_PREFIX}unexpected_col/doc1`, fields: {}, createTime: '', updateTime: '' },
      ],
    ]);
    const nonEmptyServer = createMockFirestoreServer({ initialDocs: nonEmptyStore });
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          waves: wavesOverride,
          execute: true,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: nonEmptyServer.mockFetch,
          getAccessToken: async () => 'fake-test-token',
          sleepImpl: async () => {},
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'DESTINATION_NOT_EMPTY'
    );
    assert.equal(nonEmptyServer.commitRequests.length, 0);

    // 7d. Checkpoint inside repo root hard-stops
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: path.resolve(process.cwd(), 'checkpoint-inside-repo.json'),
          expectedSnapshotSha256: fixture.snapshotSha256,
          waves: wavesOverride,
          execute: false,
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'CHECKPOINT_INSIDE_GIT_REPO'
    );
  } finally {
    fixture.cleanup();
  }
});

// ============================================================================
// PHASE 5.4B — HARD-LOCKED EXECUTE TARGET IDENTITY TESTS
// ============================================================================

test('8. Phase 5.4B: Normal execution with exact four locked identities passes identity validation', async () => {
  // 8a. Direct guard passes with exact 4 locked identities + locked confirmation
  assert.doesNotThrow(() =>
    assertLockedExecuteIdentities({
      sourceProject: 'noted-coast-bv4kj',
      sourceDatabase: 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e',
      destProject: 'smart-exam-84736',
      destDatabase: '(default)',
      confirmDestination: 'smart-exam-84736',
    })
  );

  // 8b. CLI parser accepts --execute with --confirm-destination smart-exam-84736 and NO identity override flags
  const parsed = parseCliArgs([
    '--execute',
    '--confirm-destination',
    'smart-exam-84736',
    '--wave',
    '1',
  ]);
  assert.equal(parsed.execute, true);
  assert.equal(parsed.sourceProject, 'noted-coast-bv4kj');
  assert.equal(parsed.sourceDatabase, 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e');
  assert.equal(parsed.destProject, 'smart-exam-84736');
  assert.equal(parsed.destDatabase, '(default)');
  assert.equal(parsed.confirmDestination, 'smart-exam-84736');

  // 8c. Full offline mock runMigration passes with exact locked identities
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    const server = createMockFirestoreServer();
    let tokenCalls = 0;
    const res = await runMigration({
      snapshotPath: fixture.snapshotPath,
      manifestPath: fixture.manifestPath,
      checkpointPath: fixture.checkpointPath,
      expectedSnapshotSha256: fixture.snapshotSha256,
      sourceProject: EXPECTED_SOURCE_PROJECT,
      sourceDatabase: EXPECTED_SOURCE_DATABASE,
      destProject: EXPECTED_DEST_PROJECT,
      destDatabase: EXPECTED_DEST_DATABASE,
      waves: wavesOverride,
      execute: true,
      confirmDestination: EXPECTED_DEST_PROJECT,
      fetchImpl: server.mockFetch,
      getAccessToken: async () => {
        tokenCalls += 1;
        return 'fake-test-token';
      },
      sleepImpl: async () => {},
      logger: silentLogger,
    });
    assert.equal(res.ok, true);
    assert.equal(res.dryRun, false);
    assert.ok(tokenCalls > 0);
    assert.equal(server.store.size, 1);
    assert.equal(fs.existsSync(fixture.checkpointPath), true);
  } finally {
    fixture.cleanup();
  }
});

test('9. Phase 5.4B: Changing destination project to noted-coast-bv4kj hard-stops (API & CLI)', async () => {
  // 9a. CLI rejects --dest-project noted-coast-bv4kj in --execute mode (and even rejects matching value)
  assert.throws(
    () =>
      parseCliArgs([
        '--execute',
        '--dest-project',
        'noted-coast-bv4kj',
        '--confirm-destination',
        'smart-exam-84736',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );
  assert.throws(
    () =>
      parseCliArgs([
        '--dest-project',
        'smart-exam-84736',
        '--execute',
        '--confirm-destination',
        'smart-exam-84736',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );

  // 9b. Programmatic runMigration rejects destProject = noted-coast-bv4kj
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          destProject: 'noted-coast-bv4kj',
          waves: wavesOverride,
          execute: true,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: async () => {
            throw new Error('fetch must not be called');
          },
          getAccessToken: async () => {
            throw new Error('token must not be called');
          },
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'LOCKED_DEST_PROJECT_MISMATCH'
    );
  } finally {
    fixture.cleanup();
  }
});

test('10. Phase 5.4B: Changing destination database hard-stops (API & CLI)', async () => {
  // 10a. CLI rejects --dest-database in --execute mode
  assert.throws(
    () =>
      parseCliArgs([
        '--execute',
        '--dest-database',
        'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e',
        '--confirm-destination',
        'smart-exam-84736',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );

  // 10b. Programmatic runMigration rejects destDatabase override
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    for (const badDestDb of ['ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e', 'staging-db', '']) {
      await assert.rejects(
        () =>
          runMigration({
            snapshotPath: fixture.snapshotPath,
            manifestPath: fixture.manifestPath,
            checkpointPath: fixture.checkpointPath,
            expectedSnapshotSha256: fixture.snapshotSha256,
            destDatabase: badDestDb,
            waves: wavesOverride,
            execute: true,
            confirmDestination: EXPECTED_DEST_PROJECT,
            fetchImpl: async () => {
              throw new Error('fetch must not be called');
            },
            getAccessToken: async () => {
              throw new Error('token must not be called');
            },
            logger: silentLogger,
          }),
        (err) =>
          err instanceof MigrationHardStopError && err.code === 'LOCKED_DEST_DATABASE_MISMATCH'
      );
    }
  } finally {
    fixture.cleanup();
  }
});

test('11. Phase 5.4B: Changing source project or source database hard-stops (API & CLI)', async () => {
  // 11a. CLI rejects --source-project and --source-database in --execute mode
  assert.throws(
    () =>
      parseCliArgs([
        '--execute',
        '--source-project',
        'wrong-source-project',
        '--confirm-destination',
        'smart-exam-84736',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );
  assert.throws(
    () =>
      parseCliArgs([
        '--execute',
        '--source-database',
        '(default)',
        '--confirm-destination',
        'smart-exam-84736',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );

  // 11b. Programmatic runMigration rejects sourceProject and sourceDatabase mismatches
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          sourceProject: 'smart-exam-84736',
          waves: wavesOverride,
          execute: true,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: async () => {
            throw new Error('fetch must not be called');
          },
          getAccessToken: async () => {
            throw new Error('token must not be called');
          },
          logger: silentLogger,
        }),
      (err) =>
        err instanceof MigrationHardStopError && err.code === 'LOCKED_SOURCE_PROJECT_MISMATCH'
    );

    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          sourceDatabase: '(default)',
          waves: wavesOverride,
          execute: true,
          confirmDestination: EXPECTED_DEST_PROJECT,
          fetchImpl: async () => {
            throw new Error('fetch must not be called');
          },
          getAccessToken: async () => {
            throw new Error('token must not be called');
          },
          logger: silentLogger,
        }),
      (err) =>
        err instanceof MigrationHardStopError && err.code === 'LOCKED_SOURCE_DATABASE_MISMATCH'
    );
  } finally {
    fixture.cleanup();
  }
});

test('12. Phase 5.4B: Hard-stop occurs BEFORE token acquisition, BEFORE any HTTP request, and BEFORE any checkpoint creation/modification', async () => {
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  const mismatchCases = [
    {
      label: 'wrong sourceProject',
      overrides: { sourceProject: 'other-source' },
      expectedCode: 'LOCKED_SOURCE_PROJECT_MISMATCH',
    },
    {
      label: 'wrong sourceDatabase',
      overrides: { sourceDatabase: 'other-source-db' },
      expectedCode: 'LOCKED_SOURCE_DATABASE_MISMATCH',
    },
    {
      label: 'wrong destProject',
      overrides: { destProject: 'noted-coast-bv4kj' },
      expectedCode: 'LOCKED_DEST_PROJECT_MISMATCH',
    },
    {
      label: 'wrong destDatabase',
      overrides: { destDatabase: 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e' },
      expectedCode: 'LOCKED_DEST_DATABASE_MISMATCH',
    },
    {
      label: 'wrong confirmDestination',
      overrides: { confirmDestination: 'wrong-confirm' },
      expectedCode: 'MISSING_DESTINATION_CONFIRMATION',
    },
  ];

  try {
    // 12a. When checkpoint does not exist yet: must NOT be created
    for (const tc of mismatchCases) {
      let tokenCalls = 0;
      let fetchCalls = 0;

      assert.equal(fs.existsSync(fixture.checkpointPath), false, `pre-check failed for ${tc.label}`);

      await assert.rejects(
        () =>
          runMigration({
            snapshotPath: fixture.snapshotPath,
            manifestPath: fixture.manifestPath,
            checkpointPath: fixture.checkpointPath,
            expectedSnapshotSha256: fixture.snapshotSha256,
            waves: wavesOverride,
            execute: true,
            confirmDestination: EXPECTED_DEST_PROJECT,
            ...tc.overrides,
            getAccessToken: async () => {
              tokenCalls += 1;
              return 'should-never-be-called';
            },
            fetchImpl: async () => {
              fetchCalls += 1;
              throw new Error('fetch must never be called');
            },
            logger: silentLogger,
          }),
        (err) => err instanceof MigrationHardStopError && err.code === tc.expectedCode,
        `expected ${tc.expectedCode} for ${tc.label}`
      );

      assert.equal(tokenCalls, 0, `tokenCalls must be 0 for ${tc.label}`);
      assert.equal(fetchCalls, 0, `fetchCalls must be 0 for ${tc.label}`);
      assert.equal(
        fs.existsSync(fixture.checkpointPath),
        false,
        `checkpoint must not be created for ${tc.label}`
      );
    }

    // 12b. When a pre-existing checkpoint exists: its exact contents must remain untouched
    const sentinelCheckpoint = JSON.stringify({ sentinel: 'untouched-v1', verifiedDocuments: {} });
    fs.writeFileSync(fixture.checkpointPath, sentinelCheckpoint, 'utf-8');

    for (const tc of mismatchCases) {
      let tokenCalls = 0;
      let fetchCalls = 0;

      await assert.rejects(
        () =>
          runMigration({
            snapshotPath: fixture.snapshotPath,
            manifestPath: fixture.manifestPath,
            checkpointPath: fixture.checkpointPath,
            expectedSnapshotSha256: fixture.snapshotSha256,
            waves: wavesOverride,
            execute: true,
            resume: true,
            confirmDestination: EXPECTED_DEST_PROJECT,
            ...tc.overrides,
            getAccessToken: async () => {
              tokenCalls += 1;
              return 'should-never-be-called';
            },
            fetchImpl: async () => {
              fetchCalls += 1;
              throw new Error('fetch must never be called');
            },
            logger: silentLogger,
          }),
        (err) => err instanceof MigrationHardStopError && err.code === tc.expectedCode
      );

      assert.equal(tokenCalls, 0);
      assert.equal(fetchCalls, 0);
      assert.equal(fs.readFileSync(fixture.checkpointPath, 'utf-8'), sentinelCheckpoint);
    }
  } finally {
    fixture.cleanup();
  }
});

test('13. Phase 5.4B: Confirmation matching an incorrect overridden destination still hard-stops', async () => {
  // 13a. CLI attempt: --execute --dest-project noted-coast-bv4kj --confirm-destination noted-coast-bv4kj
  assert.throws(
    () =>
      parseCliArgs([
        '--execute',
        '--dest-project',
        'noted-coast-bv4kj',
        '--confirm-destination',
        'noted-coast-bv4kj',
        '--wave',
        '1',
      ]),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'IDENTITY_OVERRIDE_FORBIDDEN_IN_EXECUTE_MODE'
  );

  // 13b. Programmatic attempt: destProject === confirmDestination === 'noted-coast-bv4kj'
  const wavesOverride = [{ wave: 1, collections: [{ name: 'admins', expectedCount: 1 }] }];
  const fixture = createTempFixture({
    wavesOverride,
    collectionsData: {
      admins: [makeSourceDoc('admins', 'a1', { uid: { stringValue: 'a1' } })],
    },
  });

  try {
    let tokenCalls = 0;
    let fetchCalls = 0;

    await assert.rejects(
      () =>
        runMigration({
          snapshotPath: fixture.snapshotPath,
          manifestPath: fixture.manifestPath,
          checkpointPath: fixture.checkpointPath,
          expectedSnapshotSha256: fixture.snapshotSha256,
          destProject: 'noted-coast-bv4kj',
          confirmDestination: 'noted-coast-bv4kj',
          waves: wavesOverride,
          execute: true,
          getAccessToken: async () => {
            tokenCalls += 1;
            return 'should-never-be-called';
          },
          fetchImpl: async () => {
            fetchCalls += 1;
            throw new Error('fetch must never be called');
          },
          logger: silentLogger,
        }),
      (err) => err instanceof MigrationHardStopError && err.code === 'LOCKED_DEST_PROJECT_MISMATCH'
    );

    assert.equal(tokenCalls, 0);
    assert.equal(fetchCalls, 0);
    assert.equal(fs.existsSync(fixture.checkpointPath), false);
  } finally {
    fixture.cleanup();
  }
});

// ============================================================================
// PHASE 5.4D-FIX — WINDOWS & CROSS-PLATFORM ADC TOKEN PROVIDER TESTS (OFFLINE)
// ============================================================================

test('14. Phase 5.4D-FIX: Windows uses ComSpec or cmd.exe with exact fixed gcloud.cmd ADC args and shell disabled', async () => {
  const calls = [];
  const fakeExecFile = async (file, args, opts) => {
    calls.push({ file, args, opts });
    return { stdout: 'ya29.mock-windows-adc-token-001\r\n', stderr: '' };
  };

  // 14a. Uses process.env.ComSpec when present
  const winProviderWithComSpec = createAdcTokenProvider({
    platform: 'win32',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
    execFileImpl: fakeExecFile,
  });
  const token1 = await winProviderWithComSpec();
  assert.equal(token1, 'ya29.mock-windows-adc-token-001');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].file, 'C:\\Windows\\System32\\cmd.exe');
  assert.deepEqual(calls[0].args, [
    '/d',
    '/s',
    '/c',
    'gcloud.cmd',
    'auth',
    'application-default',
    'print-access-token',
    '--quiet',
  ]);
  assert.deepEqual(calls[0].args, [...ADC_WINDOWS_CMD_ARGS]);
  assert.equal(calls[0].opts.timeout, ADC_TOKEN_TIMEOUT_MS);
  assert.equal(calls[0].opts.windowsHide, true);
  assert.equal(calls[0].opts.shell, undefined);

  // 14b. Falls back to cmd.exe when ComSpec is absent or empty
  const winProviderFallback = createAdcTokenProvider({
    platform: 'win32',
    env: {},
    execFileImpl: fakeExecFile,
  });
  const token2 = await winProviderFallback();
  assert.equal(token2, 'ya29.mock-windows-adc-token-001');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].file, 'cmd.exe');
  assert.deepEqual(calls[1].args, [...ADC_WINDOWS_CMD_ARGS]);
  assert.equal(calls[1].opts.shell, undefined);
});

test('15. Phase 5.4D-FIX: Linux and macOS invoke gcloud directly without cmd.exe or shell', async () => {
  for (const plat of ['linux', 'darwin']) {
    const calls = [];
    const provider = createAdcTokenProvider({
      platform: plat,
      env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
      execFileImpl: async (file, args, opts) => {
        calls.push({ file, args, opts });
        return { stdout: `ya29.mock-${plat}-token\n`, stderr: '' };
      },
    });

    const token = await provider();
    assert.equal(token, `ya29.mock-${plat}-token`);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].file, 'gcloud');
    assert.deepEqual(calls[0].args, [
      'auth',
      'application-default',
      'print-access-token',
      '--quiet',
    ]);
    assert.deepEqual(calls[0].args, [...ADC_GCLOUD_ARGS]);
    assert.equal(calls[0].opts.timeout, 15_000);
    assert.equal(calls[0].opts.windowsHide, true);
    assert.equal(calls[0].opts.shell, undefined);
  }
});

test('16. Phase 5.4D-FIX: Valid token is cached until TTL expires and refreshed afterward', async () => {
  let fakeNow = 1_700_000_000_000;
  let execCount = 0;

  const provider = createAdcTokenProvider({
    platform: 'win32',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
    nowImpl: () => fakeNow,
    execFileImpl: async () => {
      execCount += 1;
      return { stdout: `ya29.cached-token-v${execCount}\r\n`, stderr: '' };
    },
  });

  const t1 = await provider();
  const t2 = await provider();
  fakeNow += ADC_TOKEN_CACHE_TTL_MS - 1;
  const t3 = await provider();

  assert.equal(t1, 'ya29.cached-token-v1');
  assert.equal(t2, 'ya29.cached-token-v1');
  assert.equal(t3, 'ya29.cached-token-v1');
  assert.equal(execCount, 1);

  // Advance past TTL -> must refresh
  fakeNow += 1;
  const t4 = await provider();
  assert.equal(t4, 'ya29.cached-token-v2');
  assert.equal(execCount, 2);
});

test('17. Phase 5.4D-FIX: Timeout, missing gcloud, and empty/malformed token hard-stop without leaking sensitive stdout', async () => {
  // 17a. Timeout hard-stops
  const timeoutProvider = createAdcTokenProvider({
    platform: 'win32',
    env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
    execFileImpl: async () => {
      const err = new Error('Command timed out');
      err.killed = true;
      err.signal = 'SIGTERM';
      throw err;
    },
  });
  await assert.rejects(
    () => timeoutProvider(),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'ADC_TOKEN_ACQUISITION_FAILED' &&
      /timed out/i.test(err.message)
  );

  // 17b. Missing gcloud / ENOENT hard-stops (Linux & Windows)
  const enoentLinuxProvider = createAdcTokenProvider({
    platform: 'linux',
    execFileImpl: async () => {
      const err = new Error('spawn gcloud ENOENT');
      err.code = 'ENOENT';
      throw err;
    },
  });
  await assert.rejects(
    () => enoentLinuxProvider(),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'ADC_TOKEN_ACQUISITION_FAILED' &&
      /ENOENT/.test(err.message)
  );

  const missingWinProvider = createAdcTokenProvider({
    platform: 'win32',
    env: {},
    execFileImpl: async () => {
      const err = new Error('Command failed');
      err.code = 1;
      err.stderr = "'gcloud.cmd' is not recognized as an internal or external command";
      throw err;
    },
  });
  await assert.rejects(
    () => missingWinProvider(),
    (err) =>
      err instanceof MigrationHardStopError &&
      err.code === 'ADC_TOKEN_ACQUISITION_FAILED' &&
      /exit code 1/.test(err.message)
  );

  // 17c. Empty, whitespace, multiline, or malformed stdout hard-stops AND never leaks stdout
  const secretSentinel = 'SECRET_MALFORMED_TOKEN_DO_NOT_LEAK_998877';
  const badOutputs = [
    '',
    '   \r\n  ',
    `${secretSentinel} extra-word`,
    `${secretSentinel}\nsecond-line`,
    `${secretSentinel}\x00nullbyte`,
  ];

  for (const badOut of badOutputs) {
    const malformedProvider = createAdcTokenProvider({
      platform: 'win32',
      env: { ComSpec: 'C:\\Windows\\System32\\cmd.exe' },
      execFileImpl: async () => ({ stdout: badOut, stderr: '' }),
    });

    await assert.rejects(
      () => malformedProvider(),
      (err) =>
        err instanceof MigrationHardStopError &&
        err.code === 'ADC_TOKEN_ACQUISITION_FAILED' &&
        !err.message.includes(secretSentinel) &&
        !(err.stack && err.stack.includes(secretSentinel))
    );
  }
});


