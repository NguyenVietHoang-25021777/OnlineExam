/**
 * Unified, environment-first Firebase configuration resolver shared across
 * the Vite frontend (`src/firebase/config.ts`), Express/Vercel backend (`server.ts`),
 * server-authoritative Firestore Admin REST client (`src/utils/firestoreAdminClient.ts`),
 * and operational verification scripts (`scripts/*`).
 *
 * Security & consistency guarantees:
 * 1. Environment variables ALWAYS take precedence over `firebase-applet-config.json`.
 * 2. Production runtimes (`NODE_ENV=production`, `VERCEL=1`, `VERCEL_ENV=production|preview`,
 *    or Vite `import.meta.env.PROD`) NEVER fall back to `firebase-applet-config.json` and
 *    NEVER fall back to the legacy source project (`noted-coast-bv4kj`) or legacy database.
 * 3. Missing required configuration fails closed with an explicit error code instead of
 *    silently selecting another project.
 * 4. Split-brain protection: if both server (`FIREBASE_*`) and public (`VITE_FIREBASE_*`)
 *    values are provided and disagree, resolution fails closed (`FIREBASE_CONFIG_SPLIT_BRAIN`).
 * 5. No partial JSON mixing in local dev: when an env `projectId` differs from the local JSON
 *    `projectId`, fields are NEVER borrowed from the mismatched JSON file.
 * 6. Pure module (zero Node `fs`/`path` imports) so both browser bundles and Node ESM can import it.
 */

export const DEFAULT_FIRESTORE_DATABASE_ID = '(default)';
export const TARGET_PRODUCTION_PROJECT_ID = 'smart-exam-84736';
export const LEGACY_SOURCE_PROJECT_ID = 'noted-coast-bv4kj';
export const LEGACY_SOURCE_DATABASE_ID = 'ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e';

export type FirebaseConfigSource = 'env' | 'env+local-json' | 'local-json' | 'unconfigured';

export type FirebaseConfigErrorCode =
  | 'FIREBASE_CLIENT_CONFIG_MISSING'
  | 'FIREBASE_SERVER_CONFIG_MISSING'
  | 'FIREBASE_CONFIG_SPLIT_BRAIN'
  | 'FIREBASE_LEGACY_SOURCE_FORBIDDEN';

export class FirebaseConfigError extends Error {
  public readonly code: FirebaseConfigErrorCode;

  constructor(code: FirebaseConfigErrorCode, message: string) {
    super(message);
    this.name = 'FirebaseConfigError';
    this.code = code;
  }
}

export interface LocalFirebaseJsonConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

export interface ResolvedClientFirebaseConfig {
  projectId: string;
  apiKey: string;
  authDomain: string;
  appId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId: string;
  firestoreDatabaseId: string;
  source: FirebaseConfigSource;
}

export interface ResolvedServerFirestoreTarget {
  ok: boolean;
  projectId: string;
  databaseId: string;
  source: FirebaseConfigSource;
  errorCode?: FirebaseConfigErrorCode;
  error?: string;
}

export interface ResolvedServerFirebaseConfig extends ResolvedServerFirestoreTarget {
  apiKey: string;
  baseDocUrl: string;
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeStorageBucket(bucket: string, projectId: string): string {
  const raw = bucket || (projectId ? `${projectId}.firebasestorage.app` : '');
  return raw.replace(/^gs:\/\//i, '').trim();
}

export function isProductionRuntime(
  env: Record<string, string | boolean | undefined> = {}
): boolean {
  const vercelFlag = String(env.VERCEL ?? '').trim().toLowerCase();
  if (vercelFlag === '1' || vercelFlag === 'true') {
    return true;
  }
  const vercelEnv = String(env.VERCEL_ENV ?? '').trim().toLowerCase();
  if (vercelEnv === 'production' || vercelEnv === 'preview') {
    return true;
  }
  const nodeEnv = String(env.NODE_ENV ?? '').trim().toLowerCase();
  if (nodeEnv === 'production') {
    return true;
  }
  if (env.PROD === true || String(env.PROD ?? '').trim().toLowerCase() === 'true') {
    return true;
  }
  return false;
}

function resolveDistinctEnvPair(
  primaryName: string,
  primaryVal: string,
  secondaryName: string,
  secondaryVal: string
): { value: string; conflict?: string } {
  if (primaryVal && secondaryVal && primaryVal !== secondaryVal) {
    return {
      value: '',
      conflict: `Configuration split-brain detected: ${primaryName} ("${primaryVal}") does not match ${secondaryName} ("${secondaryVal}").`,
    };
  }
  return { value: primaryVal || secondaryVal };
}

function resolveServerDatabaseAliases(
  env: Record<string, string | boolean | undefined>
): { serverDb: string; viteDb: string; conflict?: string } {
  const serverCandidates: Array<[string, string]> = [
    ['FIREBASE_FIRESTORE_DATABASE_ID', clean(env.FIREBASE_FIRESTORE_DATABASE_ID)],
    ['FIRESTORE_DATABASE_ID', clean(env.FIRESTORE_DATABASE_ID)],
    ['FIREBASE_DATABASE_ID', clean(env.FIREBASE_DATABASE_ID)],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  for (let i = 1; i < serverCandidates.length; i++) {
    if (serverCandidates[i][1] !== serverCandidates[0][1]) {
      return {
        serverDb: '',
        viteDb: '',
        conflict: `Configuration split-brain detected: ${serverCandidates[0][0]} ("${serverCandidates[0][1]}") does not match ${serverCandidates[i][0]} ("${serverCandidates[i][1]}").`,
      };
    }
  }

  const viteCandidates: Array<[string, string]> = [
    ['VITE_FIREBASE_FIRESTORE_DATABASE_ID', clean(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID)],
    ['VITE_FIRESTORE_DATABASE_ID', clean(env.VITE_FIRESTORE_DATABASE_ID)],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  for (let i = 1; i < viteCandidates.length; i++) {
    if (viteCandidates[i][1] !== viteCandidates[0][1]) {
      return {
        serverDb: '',
        viteDb: '',
        conflict: `Configuration split-brain detected: ${viteCandidates[0][0]} ("${viteCandidates[0][1]}") does not match ${viteCandidates[i][0]} ("${viteCandidates[i][1]}").`,
      };
    }
  }

  const serverDb = serverCandidates[0]?.[1] || '';
  const viteDb = viteCandidates[0]?.[1] || '';
  if (serverDb && viteDb && serverDb !== viteDb) {
    return {
      serverDb: '',
      viteDb: '',
      conflict: `Configuration split-brain detected: ${serverCandidates[0][0]} ("${serverDb}") does not match ${viteCandidates[0][0]} ("${viteDb}").`,
    };
  }

  return { serverDb, viteDb };
}

/**
 * Resolves the browser/Vite Firebase Web SDK configuration.
 * Throws `FirebaseConfigError` (fail-closed) when required configuration is missing
 * or when production points to the legacy source project/database.
 */
export function resolveClientFirebaseConfig(params: {
  env?: Record<string, string | boolean | undefined>;
  localJsonConfig?: LocalFirebaseJsonConfig | null;
  isProduction?: boolean;
}): ResolvedClientFirebaseConfig {
  const env = params.env || {};
  const prod =
    typeof params.isProduction === 'boolean' ? params.isProduction : isProductionRuntime(env);

  const envProjectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const envApiKey = clean(env.VITE_FIREBASE_API_KEY);
  const envAuthDomain = clean(env.VITE_FIREBASE_AUTH_DOMAIN);
  const envAppId = clean(env.VITE_FIREBASE_APP_ID);
  const envStorageBucket = clean(env.VITE_FIREBASE_STORAGE_BUCKET);
  const envMessagingSenderId = clean(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const envMeasurementId = clean(env.VITE_FIREBASE_MEASUREMENT_ID);

  const dbPrimary = clean(env.VITE_FIREBASE_FIRESTORE_DATABASE_ID);
  const dbAlias = clean(env.VITE_FIRESTORE_DATABASE_ID);
  if (dbPrimary && dbAlias && dbPrimary !== dbAlias) {
    throw new FirebaseConfigError(
      'FIREBASE_CONFIG_SPLIT_BRAIN',
      `VITE_FIREBASE_FIRESTORE_DATABASE_ID ("${dbPrimary}") does not match VITE_FIRESTORE_DATABASE_ID ("${dbAlias}").`
    );
  }
  const envDatabaseId = dbPrimary || dbAlias;

  const hasAnyEnv = Boolean(
    envProjectId ||
      envApiKey ||
      envAuthDomain ||
      envAppId ||
      envStorageBucket ||
      envMessagingSenderId ||
      envMeasurementId ||
      envDatabaseId
  );

  // Production: strictly environment-driven. Never falls back to firebase-applet-config.json.
  if (prod) {
    const missing: string[] = [];
    if (!envProjectId) missing.push('VITE_FIREBASE_PROJECT_ID');
    if (!envApiKey) missing.push('VITE_FIREBASE_API_KEY');
    if (!envAuthDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
    if (!envAppId) missing.push('VITE_FIREBASE_APP_ID');

    if (missing.length > 0) {
      throw new FirebaseConfigError(
        'FIREBASE_CLIENT_CONFIG_MISSING',
        `Missing required production Firebase client environment variables: ${missing.join(', ')}. Refusing to fall back to firebase-applet-config.json.`
      );
    }

    const databaseId = envDatabaseId || DEFAULT_FIRESTORE_DATABASE_ID;
    if (envProjectId === LEGACY_SOURCE_PROJECT_ID || databaseId === LEGACY_SOURCE_DATABASE_ID) {
      throw new FirebaseConfigError(
        'FIREBASE_LEGACY_SOURCE_FORBIDDEN',
        `Refusing to initialize production client against legacy Firebase source project/database (${envProjectId}/${databaseId}). Configure target project "${TARGET_PRODUCTION_PROJECT_ID}" and database "${DEFAULT_FIRESTORE_DATABASE_ID}".`
      );
    }

    return {
      projectId: envProjectId,
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      appId: envAppId,
      storageBucket: normalizeStorageBucket(envStorageBucket, envProjectId),
      messagingSenderId: envMessagingSenderId,
      measurementId: envMeasurementId,
      firestoreDatabaseId: databaseId,
      source: 'env',
    };
  }

  // Local development: env takes precedence; never mix fields from a mismatched local JSON project.
  const localJson = params.localJsonConfig || null;
  const localProjectId = clean(localJson?.projectId);
  const envSwitchesProject = Boolean(envProjectId && envProjectId !== localProjectId);

  if (envSwitchesProject) {
    const missing: string[] = [];
    if (!envApiKey) missing.push('VITE_FIREBASE_API_KEY');
    if (!envAuthDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
    if (!envAppId) missing.push('VITE_FIREBASE_APP_ID');
    if (missing.length > 0) {
      throw new FirebaseConfigError(
        'FIREBASE_CLIENT_CONFIG_MISSING',
        `VITE_FIREBASE_PROJECT_ID ("${envProjectId}") differs from local firebase-applet-config.json ("${localProjectId || 'none'}"), so JSON fallback is disabled. Set: ${missing.join(', ')}.`
      );
    }
    return {
      projectId: envProjectId,
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      appId: envAppId,
      storageBucket: normalizeStorageBucket(envStorageBucket, envProjectId),
      messagingSenderId: envMessagingSenderId,
      measurementId: envMeasurementId,
      firestoreDatabaseId: envDatabaseId || DEFAULT_FIRESTORE_DATABASE_ID,
      source: 'env',
    };
  }

  const projectId = envProjectId || localProjectId;
  const apiKey = envApiKey || clean(localJson?.apiKey);
  const authDomain = envAuthDomain || clean(localJson?.authDomain);
  const appId = envAppId || clean(localJson?.appId);
  const storageBucket = normalizeStorageBucket(
    envStorageBucket || clean(localJson?.storageBucket),
    projectId
  );
  const messagingSenderId = envMessagingSenderId || clean(localJson?.messagingSenderId);
  const measurementId = envMeasurementId || clean(localJson?.measurementId);
  const firestoreDatabaseId =
    envDatabaseId || clean(localJson?.firestoreDatabaseId) || DEFAULT_FIRESTORE_DATABASE_ID;

  const missing: string[] = [];
  if (!projectId) missing.push('VITE_FIREBASE_PROJECT_ID');
  if (!apiKey) missing.push('VITE_FIREBASE_API_KEY');
  if (!authDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!appId) missing.push('VITE_FIREBASE_APP_ID');

  if (missing.length > 0) {
    throw new FirebaseConfigError(
      'FIREBASE_CLIENT_CONFIG_MISSING',
      `Firebase client configuration is incomplete (missing: ${missing.join(', ')}). Provide VITE_FIREBASE_* environment variables or a valid local firebase-applet-config.json.`
    );
  }

  return {
    projectId,
    apiKey,
    authDomain,
    appId,
    storageBucket,
    messagingSenderId,
    measurementId,
    firestoreDatabaseId,
    source: hasAnyEnv ? (localJson ? 'env+local-json' : 'env') : 'local-json',
  };
}

/**
 * Resolves the authoritative server-side Firestore target (`projectId` + `databaseId`).
 * Used by both `resolveServerFirebaseConfig()` (server.ts) and `firestoreAdminClient.ts`
 * so all server Firestore REST calls always target the exact same project and database.
 */
export function resolveServerFirestoreTarget(params: {
  env?: Record<string, string | boolean | undefined>;
  localJsonConfig?: LocalFirebaseJsonConfig | null;
  isProduction?: boolean;
  /** Optional project_id embedded inside FIREBASE_SERVICE_ACCOUNT_JSON */
  serviceAccountProjectId?: string;
}): ResolvedServerFirestoreTarget {
  const env = params.env || {};
  const prod =
    typeof params.isProduction === 'boolean' ? params.isProduction : isProductionRuntime(env);

  const serverProjectId = clean(env.FIREBASE_PROJECT_ID);
  const viteProjectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const projectPair = resolveDistinctEnvPair(
    'FIREBASE_PROJECT_ID',
    serverProjectId,
    'VITE_FIREBASE_PROJECT_ID',
    viteProjectId
  );
  if (projectPair.conflict) {
    return {
      ok: false,
      projectId: '',
      databaseId: '',
      source: 'unconfigured',
      errorCode: 'FIREBASE_CONFIG_SPLIT_BRAIN',
      error: projectPair.conflict,
    };
  }

  const dbCheck = resolveServerDatabaseAliases(env);
  if (dbCheck.conflict) {
    return {
      ok: false,
      projectId: '',
      databaseId: '',
      source: 'unconfigured',
      errorCode: 'FIREBASE_CONFIG_SPLIT_BRAIN',
      error: dbCheck.conflict,
    };
  }

  const envProjectId = projectPair.value;
  const envDatabaseId = dbCheck.serverDb || dbCheck.viteDb;
  const saProjectId = clean(params.serviceAccountProjectId);

  // If a service account JSON specifies project_id and env specifies projectId, they MUST match.
  if (saProjectId && envProjectId && saProjectId !== envProjectId) {
    return {
      ok: false,
      projectId: '',
      databaseId: '',
      source: 'unconfigured',
      errorCode: 'FIREBASE_CONFIG_SPLIT_BRAIN',
      error: `Configuration split-brain detected: service account project_id ("${saProjectId}") does not match configured Firebase project ID ("${envProjectId}").`,
    };
  }

  const effectiveEnvProjectId = envProjectId || saProjectId;

  // Production: strict env-only resolution, no JSON fallback, no legacy source fallback.
  if (prod) {
    if (!effectiveEnvProjectId) {
      return {
        ok: false,
        projectId: '',
        databaseId: '',
        source: 'unconfigured',
        errorCode: 'FIREBASE_SERVER_CONFIG_MISSING',
        error:
          'Missing required production Firebase project ID (set FIREBASE_PROJECT_ID and VITE_FIREBASE_PROJECT_ID). Refusing to fall back to firebase-applet-config.json or legacy source project.',
      };
    }

    const databaseId = envDatabaseId || DEFAULT_FIRESTORE_DATABASE_ID;
    if (
      effectiveEnvProjectId === LEGACY_SOURCE_PROJECT_ID ||
      databaseId === LEGACY_SOURCE_DATABASE_ID
    ) {
      return {
        ok: false,
        projectId: '',
        databaseId: '',
        source: 'unconfigured',
        errorCode: 'FIREBASE_LEGACY_SOURCE_FORBIDDEN',
        error: `Refusing to run production server against legacy Firebase source project/database (${effectiveEnvProjectId}/${databaseId}). Configure "${TARGET_PRODUCTION_PROJECT_ID}" / "${DEFAULT_FIRESTORE_DATABASE_ID}".`,
      };
    }

    return {
      ok: true,
      projectId: effectiveEnvProjectId,
      databaseId,
      source: 'env',
    };
  }

  // Local development: env takes precedence over firebase-applet-config.json.
  const localJson = params.localJsonConfig || null;
  const localProjectId = clean(localJson?.projectId);
  const localDatabaseId = clean(localJson?.firestoreDatabaseId);

  if (effectiveEnvProjectId) {
    // Only borrow local JSON's firestoreDatabaseId if env explicitly targets the SAME project as JSON.
    const databaseId =
      envDatabaseId ||
      (localProjectId && localProjectId === effectiveEnvProjectId && localDatabaseId
        ? localDatabaseId
        : DEFAULT_FIRESTORE_DATABASE_ID);
    return {
      ok: true,
      projectId: effectiveEnvProjectId,
      databaseId,
      source:
        !envDatabaseId && localProjectId === effectiveEnvProjectId && localDatabaseId
          ? 'env+local-json'
          : 'env',
    };
  }

  if (localProjectId) {
    return {
      ok: true,
      projectId: localProjectId,
      databaseId: envDatabaseId || localDatabaseId || DEFAULT_FIRESTORE_DATABASE_ID,
      source: envDatabaseId ? 'env+local-json' : 'local-json',
    };
  }

  return {
    ok: false,
    projectId: '',
    databaseId: '',
    source: 'unconfigured',
    errorCode: 'FIREBASE_SERVER_CONFIG_MISSING',
    error:
      'Firebase server project ID is not configured. Set FIREBASE_PROJECT_ID (or provide a local firebase-applet-config.json for development).',
  };
}

/**
 * Resolves the full server-side Firebase REST configuration (`projectId`, `databaseId`, `apiKey`, `baseDocUrl`).
 * Fails closed (`ok: false`) on missing configuration, split-brain mismatch, or legacy source in production.
 */
export function resolveServerFirebaseConfig(params: {
  env?: Record<string, string | boolean | undefined>;
  localJsonConfig?: LocalFirebaseJsonConfig | null;
  isProduction?: boolean;
}): ResolvedServerFirebaseConfig {
  const env = params.env || {};
  const prod =
    typeof params.isProduction === 'boolean' ? params.isProduction : isProductionRuntime(env);

  const target = resolveServerFirestoreTarget({
    env,
    localJsonConfig: params.localJsonConfig,
    isProduction: prod,
  });

  if (!target.ok) {
    return {
      ...target,
      apiKey: '',
      baseDocUrl: '',
    };
  }

  const serverApiKey = clean(env.FIREBASE_API_KEY);
  const viteApiKey = clean(env.VITE_FIREBASE_API_KEY);
  const apiKeyPair = resolveDistinctEnvPair(
    'FIREBASE_API_KEY',
    serverApiKey,
    'VITE_FIREBASE_API_KEY',
    viteApiKey
  );
  if (apiKeyPair.conflict) {
    return {
      ok: false,
      projectId: '',
      databaseId: '',
      apiKey: '',
      baseDocUrl: '',
      source: 'unconfigured',
      errorCode: 'FIREBASE_CONFIG_SPLIT_BRAIN',
      error: apiKeyPair.conflict,
    };
  }

  const localJson = params.localJsonConfig || null;
  const localProjectId = clean(localJson?.projectId);
  const canBorrowLocalApiKey =
    !prod && Boolean(localJson) && (!localProjectId || localProjectId === target.projectId);

  const apiKey = apiKeyPair.value || (canBorrowLocalApiKey ? clean(localJson?.apiKey) : '');
  if (!apiKey) {
    return {
      ok: false,
      projectId: '',
      databaseId: '',
      apiKey: '',
      baseDocUrl: '',
      source: 'unconfigured',
      errorCode: 'FIREBASE_SERVER_CONFIG_MISSING',
      error: prod
        ? 'Missing required production Firebase Web API key (set FIREBASE_API_KEY and VITE_FIREBASE_API_KEY). Refusing to fall back to firebase-applet-config.json.'
        : 'Firebase API key is missing for the resolved project. Set FIREBASE_API_KEY (or VITE_FIREBASE_API_KEY).',
    };
  }

  const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId
  )}/databases/${encodeURIComponent(target.databaseId)}/documents`;

  return {
    ok: true,
    projectId: target.projectId,
    databaseId: target.databaseId,
    apiKey,
    baseDocUrl,
    source: target.source,
  };
}
