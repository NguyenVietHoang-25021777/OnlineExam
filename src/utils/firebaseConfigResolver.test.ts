/**
 * Unit & security boundary tests for unified Firebase configuration resolution (Phase 5.5A).
 *
 * Verifies:
 * 1. Environment variables strictly take precedence over firebase-applet-config.json.
 * 2. Target project `smart-exam-84736` and database `(default)` resolve consistently across
 *    frontend (`resolveClientFirebaseConfig`), server REST (`resolveServerFirebaseConfig`),
 *    and server-authoritative Firestore Admin client (`parseServiceAccountFromEnv`).
 * 3. Zero fallback to legacy source project (`noted-coast-bv4kj`) or legacy database in production.
 * 4. Anti-split-brain enforcement across frontend/backend and service account config.
 * 5. Fail-closed behavior on missing or mismatched config.
 * 6. Local development fallback remains intact when non-production and env vars are unset.
 * 7. Existing server API authorization & fail-closed persistence boundaries remain intact.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_FIRESTORE_DATABASE_ID,
  FirebaseConfigError,
  LEGACY_SOURCE_DATABASE_ID,
  LEGACY_SOURCE_PROJECT_ID,
  resolveClientFirebaseConfig,
  resolveServerFirebaseConfig,
  resolveServerFirestoreTarget,
  TARGET_PRODUCTION_PROJECT_ID,
  type LocalFirebaseJsonConfig,
} from './firebaseConfigResolver.js';
import { loadServerFirebaseConfig } from './serverFirebaseConfig.js';
import {
  parseServiceAccountFromEnv,
  persistFinalizedAttemptFailClosed,
} from './firestoreAdminClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

const LEGACY_LOCAL_JSON: LocalFirebaseJsonConfig = {
  projectId: LEGACY_SOURCE_PROJECT_ID,
  appId: '1:111111111111:web:legacyappid',
  apiKey: 'AIzaSyLegacyLocalJsonApiKeyExample',
  authDomain: 'noted-coast-bv4kj.firebaseapp.com',
  firestoreDatabaseId: LEGACY_SOURCE_DATABASE_ID,
  storageBucket: 'noted-coast-bv4kj.firebasestorage.app',
  messagingSenderId: '111111111111',
  measurementId: '',
};

const TARGET_PROD_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  VERCEL: '1',
  VITE_FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
  VITE_FIREBASE_FIRESTORE_DATABASE_ID: DEFAULT_FIRESTORE_DATABASE_ID,
  VITE_FIREBASE_API_KEY: 'AIzaSyTargetSmartExamWebKeyExample',
  VITE_FIREBASE_AUTH_DOMAIN: 'smart-exam-84736.firebaseapp.com',
  VITE_FIREBASE_STORAGE_BUCKET: 'smart-exam-84736.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '999999999999',
  VITE_FIREBASE_APP_ID: '1:999999999999:web:targetsmartexam',
  FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
  FIREBASE_FIRESTORE_DATABASE_ID: DEFAULT_FIRESTORE_DATABASE_ID,
  FIREBASE_API_KEY: 'AIzaSyTargetSmartExamWebKeyExample',
};

// 1. Production env config takes precedence over local JSON and resolves smart-exam-84736 / (default)
{
  const clientCfg = resolveClientFirebaseConfig({
    env: TARGET_PROD_ENV,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: true,
  });
  assert.equal(clientCfg.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(clientCfg.firestoreDatabaseId, DEFAULT_FIRESTORE_DATABASE_ID);
  assert.equal(clientCfg.apiKey, TARGET_PROD_ENV.VITE_FIREBASE_API_KEY);
  assert.equal(clientCfg.authDomain, 'smart-exam-84736.firebaseapp.com');
  assert.equal(clientCfg.storageBucket, 'smart-exam-84736.firebasestorage.app');
  assert.equal(clientCfg.appId, TARGET_PROD_ENV.VITE_FIREBASE_APP_ID);
  assert.equal(clientCfg.source, 'env');

  const serverCfg = resolveServerFirebaseConfig({
    env: TARGET_PROD_ENV,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: true,
  });
  assert.equal(serverCfg.ok, true);
  assert.equal(serverCfg.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(serverCfg.databaseId, DEFAULT_FIRESTORE_DATABASE_ID);
  assert.equal(serverCfg.apiKey, TARGET_PROD_ENV.FIREBASE_API_KEY);
  assert.equal(
    serverCfg.baseDocUrl,
    'https://firestore.googleapis.com/v1/projects/smart-exam-84736/databases/(default)/documents'
  );
  assert.equal(serverCfg.source, 'env');

  // Frontend and backend resolve to the exact same project and database
  assert.equal(clientCfg.projectId, serverCfg.projectId);
  assert.equal(clientCfg.firestoreDatabaseId, serverCfg.databaseId);
}

// 2. Omitting database ID in env defaults to (default) — NEVER borrows legacy JSON database ID
{
  const envWithoutDb = { ...TARGET_PROD_ENV };
  delete envWithoutDb.VITE_FIREBASE_FIRESTORE_DATABASE_ID;
  delete envWithoutDb.FIREBASE_FIRESTORE_DATABASE_ID;

  const clientProd = resolveClientFirebaseConfig({
    env: envWithoutDb,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: true,
  });
  assert.equal(clientProd.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(clientProd.firestoreDatabaseId, '(default)');

  const serverProd = resolveServerFirebaseConfig({
    env: envWithoutDb,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: true,
  });
  assert.equal(serverProd.ok, true);
  assert.equal(serverProd.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(serverProd.databaseId, '(default)');

  // Even in local dev, switching project via env MUST NOT borrow legacy JSON's firestoreDatabaseId
  const devEnvWithoutDb = { ...envWithoutDb, NODE_ENV: 'development', VERCEL: '' };
  const clientDev = resolveClientFirebaseConfig({
    env: devEnvWithoutDb,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: false,
  });
  assert.equal(clientDev.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(clientDev.firestoreDatabaseId, '(default)');
  assert.equal(clientDev.source, 'env');

  const serverDev = resolveServerFirebaseConfig({
    env: devEnvWithoutDb,
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: false,
  });
  assert.equal(serverDev.ok, true);
  assert.equal(serverDev.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(serverDev.databaseId, '(default)');
  assert.equal(serverDev.source, 'env');
}

// 3. Production with missing env vars MUST fail closed — ZERO fallback to JSON or noted-coast-bv4kj
{
  assert.throws(
    () =>
      resolveClientFirebaseConfig({
        env: {},
        localJsonConfig: LEGACY_LOCAL_JSON,
        isProduction: true,
      }),
    (err: unknown) =>
      err instanceof FirebaseConfigError && err.code === 'FIREBASE_CLIENT_CONFIG_MISSING'
  );

  const missingServerProd = resolveServerFirebaseConfig({
    env: { NODE_ENV: 'production' },
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: true,
  });
  assert.equal(missingServerProd.ok, false);
  assert.equal(missingServerProd.errorCode, 'FIREBASE_SERVER_CONFIG_MISSING');
  assert.equal(missingServerProd.projectId, '');
  assert.equal(missingServerProd.databaseId, '');
  assert.equal(missingServerProd.baseDocUrl, '');

  // Node loader in Vercel runtime ignores on-disk firebase-applet-config.json completely
  const vercelLoaded = loadServerFirebaseConfig({
    env: { VERCEL: '1' },
  });
  assert.equal(vercelLoaded.ok, false);
  assert.equal(vercelLoaded.errorCode, 'FIREBASE_SERVER_CONFIG_MISSING');
  assert.notEqual(vercelLoaded.projectId, LEGACY_SOURCE_PROJECT_ID);
}

// 4. Production explicitly forbids legacy source project/database (noted-coast-bv4kj / ai-studio-...)
{
  assert.throws(
    () =>
      resolveClientFirebaseConfig({
        env: {
          ...TARGET_PROD_ENV,
          VITE_FIREBASE_PROJECT_ID: LEGACY_SOURCE_PROJECT_ID,
        },
        localJsonConfig: null,
        isProduction: true,
      }),
    (err: unknown) =>
      err instanceof FirebaseConfigError && err.code === 'FIREBASE_LEGACY_SOURCE_FORBIDDEN'
  );

  assert.throws(
    () =>
      resolveClientFirebaseConfig({
        env: {
          ...TARGET_PROD_ENV,
          VITE_FIREBASE_FIRESTORE_DATABASE_ID: LEGACY_SOURCE_DATABASE_ID,
        },
        localJsonConfig: null,
        isProduction: true,
      }),
    (err: unknown) =>
      err instanceof FirebaseConfigError && err.code === 'FIREBASE_LEGACY_SOURCE_FORBIDDEN'
  );

  const legacyServerProj = resolveServerFirebaseConfig({
    env: {
      NODE_ENV: 'production',
      FIREBASE_PROJECT_ID: LEGACY_SOURCE_PROJECT_ID,
      FIREBASE_API_KEY: 'AIzaSyExampleKey',
    },
    isProduction: true,
  });
  assert.equal(legacyServerProj.ok, false);
  assert.equal(legacyServerProj.errorCode, 'FIREBASE_LEGACY_SOURCE_FORBIDDEN');

  const legacyServerDb = resolveServerFirebaseConfig({
    env: {
      NODE_ENV: 'production',
      FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
      FIREBASE_FIRESTORE_DATABASE_ID: LEGACY_SOURCE_DATABASE_ID,
      FIREBASE_API_KEY: 'AIzaSyExampleKey',
    },
    isProduction: true,
  });
  assert.equal(legacyServerDb.ok, false);
  assert.equal(legacyServerDb.errorCode, 'FIREBASE_LEGACY_SOURCE_FORBIDDEN');
}

// 5. Anti-split-brain enforcement: server vs frontend env mismatches MUST fail closed
{
  // Mismatched projectId between FIREBASE_PROJECT_ID and VITE_FIREBASE_PROJECT_ID
  const splitProj = resolveServerFirebaseConfig({
    env: {
      ...TARGET_PROD_ENV,
      FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
      VITE_FIREBASE_PROJECT_ID: 'different-project-id',
    },
    isProduction: true,
  });
  assert.equal(splitProj.ok, false);
  assert.equal(splitProj.errorCode, 'FIREBASE_CONFIG_SPLIT_BRAIN');

  // Mismatched databaseId between FIREBASE_FIRESTORE_DATABASE_ID and VITE_FIREBASE_FIRESTORE_DATABASE_ID
  const splitDb = resolveServerFirebaseConfig({
    env: {
      ...TARGET_PROD_ENV,
      FIREBASE_FIRESTORE_DATABASE_ID: '(default)',
      VITE_FIREBASE_FIRESTORE_DATABASE_ID: 'other-db',
    },
    isProduction: true,
  });
  assert.equal(splitDb.ok, false);
  assert.equal(splitDb.errorCode, 'FIREBASE_CONFIG_SPLIT_BRAIN');

  // Mismatched database aliases on server (FIREBASE_FIRESTORE_DATABASE_ID vs FIREBASE_DATABASE_ID)
  const splitAlias = resolveServerFirestoreTarget({
    env: {
      FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
      FIREBASE_FIRESTORE_DATABASE_ID: '(default)',
      FIREBASE_DATABASE_ID: 'conflicting-db',
    },
    isProduction: true,
  });
  assert.equal(splitAlias.ok, false);
  assert.equal(splitAlias.errorCode, 'FIREBASE_CONFIG_SPLIT_BRAIN');

  // Mismatched API key between FIREBASE_API_KEY and VITE_FIREBASE_API_KEY
  const splitKey = resolveServerFirebaseConfig({
    env: {
      ...TARGET_PROD_ENV,
      FIREBASE_API_KEY: 'AIzaSyServerKeyA',
      VITE_FIREBASE_API_KEY: 'AIzaSyClientKeyB',
    },
    isProduction: true,
  });
  assert.equal(splitKey.ok, false);
  assert.equal(splitKey.errorCode, 'FIREBASE_CONFIG_SPLIT_BRAIN');

  // Partial project switch in local dev (env project differs from JSON without full client env) -> fail closed
  assert.throws(
    () =>
      resolveClientFirebaseConfig({
        env: { VITE_FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID },
        localJsonConfig: LEGACY_LOCAL_JSON,
        isProduction: false,
      }),
    (err: unknown) =>
      err instanceof FirebaseConfigError && err.code === 'FIREBASE_CLIENT_CONFIG_MISSING'
  );
}

// 6. firestoreAdminClient uses unified target resolution, rejects split-brain / legacy prod, and fails closed
{
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  // Target project service account resolves to smart-exam-84736 / (default) even when on-disk JSON is legacy
  const targetSaJson = JSON.stringify({
    project_id: TARGET_PRODUCTION_PROJECT_ID,
    client_email: 'sa@smart-exam-84736.iam.gserviceaccount.com',
    private_key: privateKey,
  });
  const parsedTarget = parseServiceAccountFromEnv({
    NODE_ENV: 'production',
    VERCEL: '1',
    FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
    FIREBASE_SERVICE_ACCOUNT_JSON: targetSaJson,
  });
  assert.ok(parsedTarget);
  assert.equal(parsedTarget.projectId, TARGET_PRODUCTION_PROJECT_ID);
  assert.equal(parsedTarget.databaseId, '(default)');

  // Split-brain between service account project_id and FIREBASE_PROJECT_ID -> fails closed (null)
  const parsedSplit = parseServiceAccountFromEnv({
    NODE_ENV: 'production',
    FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID,
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      project_id: 'other-project',
      client_email: 'sa@other-project.iam.gserviceaccount.com',
      private_key: privateKey,
    }),
  });
  assert.equal(parsedSplit, null);

  // Legacy source project service account in production -> fails closed (null)
  const parsedLegacyProd = parseServiceAccountFromEnv({
    NODE_ENV: 'production',
    VERCEL: '1',
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      project_id: LEGACY_SOURCE_PROJECT_ID,
      client_email: 'sa@noted-coast-bv4kj.iam.gserviceaccount.com',
      private_key: privateKey,
    }),
  });
  assert.equal(parsedLegacyProd, null);

  // Split email/key in production without FIREBASE_PROJECT_ID -> fails closed (null, no JSON fallback)
  const parsedNoProjProd = parseServiceAccountFromEnv({
    NODE_ENV: 'production',
    FIREBASE_CLIENT_EMAIL: 'sa@smart-exam-84736.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: privateKey,
  });
  assert.equal(parsedNoProjProd, null);

  // Authoritative attempt persistence continues failing closed (HTTP 503) when credentials are absent
  const failClosedDecision = await persistFinalizedAttemptFailClosed({
    attemptId: 'att_test_1',
    finalizedAttempt: { id: 'att_test_1', score: 9 },
    env: { NODE_ENV: 'production', FIREBASE_PROJECT_ID: TARGET_PRODUCTION_PROJECT_ID },
  });
  assert.equal(failClosedDecision.ok, false);
  assert.equal(failClosedDecision.statusCode, 503);
  assert.equal(failClosedDecision.serverPersisted, false);
}

// 7. Local dev fallback works cleanly when non-production & env vars are unset, and fails closed when JSON is missing
{
  const devClient = resolveClientFirebaseConfig({
    env: {},
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: false,
  });
  assert.equal(devClient.projectId, LEGACY_SOURCE_PROJECT_ID);
  assert.equal(devClient.firestoreDatabaseId, LEGACY_SOURCE_DATABASE_ID);
  assert.equal(devClient.source, 'local-json');

  const devServer = resolveServerFirebaseConfig({
    env: {},
    localJsonConfig: LEGACY_LOCAL_JSON,
    isProduction: false,
  });
  assert.equal(devServer.ok, true);
  assert.equal(devServer.projectId, LEGACY_SOURCE_PROJECT_ID);
  assert.equal(devServer.databaseId, LEGACY_SOURCE_DATABASE_ID);
  assert.equal(devServer.source, 'local-json');

  // Local dev with NO env AND NO local JSON -> fails closed (never falls back to hardcoded noted-coast-bv4kj)
  const noConfigDev = resolveServerFirebaseConfig({
    env: {},
    localJsonConfig: null,
    isProduction: false,
  });
  assert.equal(noConfigDev.ok, false);
  assert.equal(noConfigDev.errorCode, 'FIREBASE_SERVER_CONFIG_MISSING');
  assert.equal(noConfigDev.projectId, '');
}

// 8. Static wiring & security boundary regression assertions
{
  const serverSource = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf-8');
  assert.equal(
    serverSource.includes("'noted-coast-bv4kj'"),
    false,
    'server.ts must NOT contain hardcoded noted-coast-bv4kj fallback'
  );
  assert.ok(serverSource.includes('loadServerFirebaseConfig('));
  assert.ok(serverSource.includes("if (!serverFirebaseConfig.ok)"));
  assert.ok(serverSource.includes('requireAdminCaller(req, res)'));
  assert.ok(serverSource.includes('authorizeAttemptFinalization('));
  assert.ok(serverSource.includes('persistFinalizedAttemptUnified('));
  assert.ok(serverSource.includes("app.post('/api/correction/workspaces/:workspaceId/annotations/:questionDocId'"));
  assert.ok(serverSource.includes('return res.status(410).json('));
  assert.equal(serverSource.includes('executeAuthoritativeAnnotationSave('), false);

  const clientCfgSource = fs.readFileSync(
    path.join(rootDir, 'src', 'firebase', 'config.ts'),
    'utf-8'
  );
  assert.ok(clientCfgSource.includes('resolveClientFirebaseConfig('));
  assert.ok(clientCfgSource.includes('isProdBuild ? null : localFirebaseJsonConfig'));
  assert.equal(clientCfgSource.includes('SERVICE_ACCOUNT'), false);
  assert.equal(clientCfgSource.includes('PRIVATE_KEY'), false);

  const secViewSource = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'views', 'SecurityPermissionsView.tsx'),
    'utf-8'
  );
  assert.equal(
    secViewSource.includes('noted-coast-bv4kj'),
    false,
    'SecurityPermissionsView must display resolved projectId instead of hardcoded noted-coast-bv4kj'
  );

  const adminClientSource = fs.readFileSync(
    path.join(rootDir, 'src', 'utils', 'firestoreAdminClient.ts'),
    'utf-8'
  );
  assert.ok(adminClientSource.includes('loadServerFirestoreTarget('));
  assert.equal(adminClientSource.includes('readDefaultProjectConfig'), false);
}

console.log('ALL FIREBASE CONFIG RESOLUTION TESTS PASSED');
