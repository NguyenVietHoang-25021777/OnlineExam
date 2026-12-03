/**
 * Zero-dependency server-side Firestore Admin REST client using Google OAuth2 Service Account JWTs.
 *
 * Enables 100% server-authoritative Firestore reads/writes (e.g., exam attempt finalization & answer-key lookup)
 * when `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`) is configured
 * as a server-only environment variable on Vercel/Node.
 *
 * Falls back gracefully (returns false / null) on Starter Tier when no service account is configured.
 * NEVER logs or exposes private keys or tokens.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface FirebaseServiceAccountConfig {
  projectId: string;
  databaseId: string;
  clientEmail: string;
  privateKey: string;
}

interface CachedAccessToken {
  accessToken: string;
  expiresAtMs: number;
  cacheKey: string;
}

let cachedToken: CachedAccessToken | null = null;

function readDefaultProjectConfig(): { projectId: string; databaseId: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      return {
        projectId: String(parsed.projectId || '').trim(),
        databaseId: String(parsed.firestoreDatabaseId || '(default)').trim(),
      };
    }
  } catch {
    // ignore fallback read errors
  }
  return { projectId: '', databaseId: '(default)' };
}

export function parseServiceAccountFromEnv(
  env: Record<string, string | undefined> = process.env
): FirebaseServiceAccountConfig | null {
  const defaults = readDefaultProjectConfig();
  const databaseId = (
    env.FIREBASE_FIRESTORE_DATABASE_ID ||
    env.FIREBASE_DATABASE_ID ||
    defaults.databaseId ||
    '(default)'
  ).trim();

  const rawJson = (env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf-8');
      const parsed = JSON.parse(decoded);
      const clientEmail = String(parsed.client_email || parsed.clientEmail || '').trim();
      const privateKey = String(parsed.private_key || parsed.privateKey || '').replace(/\\n/g, '\n').trim();
      const projectId = String(parsed.project_id || parsed.projectId || env.FIREBASE_PROJECT_ID || defaults.projectId || '').trim();
      if (
        clientEmail &&
        clientEmail.includes('@') &&
        privateKey &&
        privateKey.includes('BEGIN') &&
        privateKey.includes('PRIVATE KEY') &&
        projectId
      ) {
        return { projectId, databaseId, clientEmail, privateKey };
      }
    } catch {
      return null;
    }
  }

  const clientEmail = (env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const projectId = (env.FIREBASE_PROJECT_ID || defaults.projectId || '').trim();
  if (
    clientEmail &&
    clientEmail.includes('@') &&
    privateKey &&
    privateKey.includes('BEGIN') &&
    privateKey.includes('PRIVATE KEY') &&
    projectId
  ) {
    return { projectId, databaseId, clientEmail, privateKey };
  }

  return null;
}

export function isServerFirestoreAdminConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return parseServiceAccountFromEnv(env) !== null;
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf-8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function createServiceAccountJwt(
  cfg: FirebaseServiceAccountConfig,
  nowEpochSec: number = Math.floor(Date.now() / 1000)
): string {
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: cfg.clientEmail,
    sub: cfg.clientEmail,
    aud: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/datastore',
    iat: nowEpochSec,
    exp: nowEpochSec + 3600,
  };
  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(cfg.privateKey);
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

async function getServiceAccountAccessToken(cfg: FirebaseServiceAccountConfig): Promise<string> {
  const nowMs = Date.now();
  const cacheKey = `${cfg.projectId}:${cfg.clientEmail}`;
  if (cachedToken && cachedToken.cacheKey === cacheKey && cachedToken.expiresAtMs > nowMs + 5 * 60 * 1000) {
    return cachedToken.accessToken;
  }

  let assertion: string;
  try {
    assertion = createServiceAccountJwt(cfg, Math.floor(nowMs / 1000));
  } catch {
    throw new Error('Invalid Firebase Service Account private key format');
  }
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!resp.ok) {
    throw new Error(`OAuth2 token exchange failed (HTTP ${resp.status})`);
  }
  const data = (await resp.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('OAuth2 token response missing access_token');
  }
  const expiresInSec = Number(data.expires_in) || 3600;
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000,
    cacheKey,
  };
  return data.access_token;
}

export function toFirestoreRestValue(val: unknown): Record<string, any> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    return Number.isSafeInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { stringValue: Number.isFinite(val.getTime()) ? val.toISOString() : '' };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((item) => item !== undefined).map((item) => toFirestoreRestValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function toFirestoreRestDocument(data: Record<string, unknown>): { fields: Record<string, any> } {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = toFirestoreRestValue(v);
    }
  }
  return { fields };
}

export function fromFirestoreRestValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map(fromFirestoreRestValue)
      : [];
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreRestValue(v);
    }
    return out;
  }
  return null;
}

export function fromFirestoreRestDocument(docJson: any): Record<string, any> | null {
  if (!docJson || typeof docJson !== 'object' || !docJson.fields) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreRestValue(v);
  }
  return out;
}

export async function adminGetFirestoreDocument(
  collectionName: string,
  docId: string
): Promise<Record<string, any> | null> {
  const cfg = parseServiceAccountFromEnv();
  if (!cfg || !collectionName || !docId) return null;
  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.databaseId)}/documents/${encodeURIComponent(
      collectionName
    )}/${encodeURIComponent(docId)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return fromFirestoreRestDocument(json);
  } catch {
    return null;
  }
}

export async function adminUpsertFirestoreDocument(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  env: Record<string, string | undefined> = process.env
): Promise<{ persisted: boolean; statusCode?: number; error?: string; reasonCode?: string }> {
  const cfg = parseServiceAccountFromEnv(env);
  if (!cfg) {
    return {
      persisted: false,
      statusCode: 503,
      reasonCode: 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE',
      error: 'Trusted Firebase server credentials are not configured or invalid',
    };
  }
  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.databaseId)}/documents/${encodeURIComponent(
      collectionName
    )}/${encodeURIComponent(docId)}`;
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toFirestoreRestDocument(data)),
    });
    if (!resp.ok) {
      return {
        persisted: false,
        statusCode: 503,
        reasonCode: 'SERVER_GRADING_PERSISTENCE_FAILED',
        error: `Firestore Admin PATCH failed (HTTP ${resp.status})`,
      };
    }
    return { persisted: true, statusCode: resp.status };
  } catch {
    // Strictly sanitized error message — never leaks private keys, service account JSON, JWTs, or tokens
    return {
      persisted: false,
      statusCode: 503,
      reasonCode: 'SERVER_GRADING_PERSISTENCE_FAILED',
      error: 'Unable to authenticate or persist authoritative record via Firebase server credentials',
    };
  }
}

export interface AuthoritativePersistDecision {
  ok: boolean;
  statusCode: number;
  serverPersisted: boolean;
  reasonCode?: string;
  error?: string;
}

/**
 * Fail-closed persistence helper for authoritative exam attempt finalization.
 * Never activates client-side score fallback and never exposes credential details.
 */
export async function persistFinalizedAttemptFailClosed(params: {
  attemptId: string;
  finalizedAttempt: Record<string, unknown>;
  env?: Record<string, string | undefined>;
  upsertFn?: typeof adminUpsertFirestoreDocument;
}): Promise<AuthoritativePersistDecision> {
  const {
    attemptId,
    finalizedAttempt,
    env = process.env,
    upsertFn = adminUpsertFirestoreDocument,
  } = params;

  if (!isServerFirestoreAdminConfigured(env)) {
    return {
      ok: false,
      statusCode: 503,
      serverPersisted: false,
      reasonCode: 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE',
      error:
        'Máy chủ chấm điểm chưa được cấu hình thông tin xác thực lưu điểm an toàn. Bài làm của bạn vẫn được giữ nguyên — vui lòng liên hệ quản trị viên.',
    };
  }

  const writeResult = await upsertFn(
    'exam_attempts',
    attemptId,
    { ...finalizedAttempt, serverPersisted: true },
    env
  );
  if (!writeResult.persisted) {
    return {
      ok: false,
      statusCode: 503,
      serverPersisted: false,
      reasonCode: writeResult.reasonCode || 'SERVER_GRADING_PERSISTENCE_FAILED',
      error:
        'Không thể lưu kết quả chấm điểm lên cơ sở dữ liệu máy chủ. Bài làm của bạn vẫn được giữ nguyên — vui lòng thử nộp lại sau giây lát.',
    };
  }

  return {
    ok: true,
    statusCode: 200,
    serverPersisted: true,
  };
}

// ============================================================================
// SUBCOLLECTION & ATOMIC BATCH COMMIT HELPERS (SERVER-AUTHORITATIVE WRITES)
// ============================================================================

const SAFE_FIRESTORE_PATH_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function validateRelativeFirestorePath(
  relativePath: string,
  expectedParity: 'document' | 'collection'
): string[] | null {
  const cleaned = String(relativePath || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) return null;
  const segments = cleaned.split('/');
  if (expectedParity === 'document' && segments.length % 2 !== 0) return null;
  if (expectedParity === 'collection' && segments.length % 2 !== 1) return null;
  for (const seg of segments) {
    if (!SAFE_FIRESTORE_PATH_SEGMENT_RE.test(seg)) return null;
  }
  return segments;
}

function buildDocumentsBaseUrl(cfg: FirebaseServiceAccountConfig): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.databaseId)}/documents`;
}

function buildResourceDocName(cfg: FirebaseServiceAccountConfig, segments: string[]): string {
  return `projects/${cfg.projectId}/databases/${cfg.databaseId}/documents/${segments.join('/')}`;
}

export async function adminGetFirestoreDocumentByPath(
  relativeDocPath: string,
  env: Record<string, string | undefined> = process.env
): Promise<Record<string, any> | null> {
  const cfg = parseServiceAccountFromEnv(env);
  const segments = validateRelativeFirestorePath(relativeDocPath, 'document');
  if (!cfg || !segments) return null;

  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
    const url = `${buildDocumentsBaseUrl(cfg)}/${encodedPath}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return fromFirestoreRestDocument(json);
  } catch {
    return null;
  }
}

export async function adminSetFirestoreDocumentByPath(
  relativeDocPath: string,
  data: Record<string, unknown>,
  env: Record<string, string | undefined> = process.env
): Promise<{ ok: boolean; statusCode: number; error?: string }> {
  const cfg = parseServiceAccountFromEnv(env);
  if (!cfg) {
    return { ok: false, statusCode: 503, error: 'Trusted Firebase server credentials are not configured.' };
  }
  const segments = validateRelativeFirestorePath(relativeDocPath, 'document');
  if (!segments) {
    return { ok: false, statusCode: 400, error: 'Invalid Firestore document path.' };
  }

  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
    const url = `${buildDocumentsBaseUrl(cfg)}/${encodedPath}`;
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toFirestoreRestDocument(data)),
    });
    if (!resp.ok) {
      return { ok: false, statusCode: resp.status, error: `Firestore Admin SET failed (HTTP ${resp.status})` };
    }
    return { ok: true, statusCode: resp.status };
  } catch {
    return { ok: false, statusCode: 503, error: 'Firestore Admin SET request failed.' };
  }
}

export async function adminDeleteFirestoreDocumentByPath(
  relativeDocPath: string,
  env: Record<string, string | undefined> = process.env
): Promise<{ ok: boolean; statusCode: number; error?: string }> {
  const cfg = parseServiceAccountFromEnv(env);
  if (!cfg) {
    return { ok: false, statusCode: 503, error: 'Trusted Firebase server credentials are not configured.' };
  }
  const segments = validateRelativeFirestorePath(relativeDocPath, 'document');
  if (!segments) {
    return { ok: false, statusCode: 400, error: 'Invalid Firestore document path.' };
  }

  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
    const url = `${buildDocumentsBaseUrl(cfg)}/${encodedPath}`;
    const resp = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok && resp.status !== 404) {
      return { ok: false, statusCode: resp.status, error: `Firestore Admin DELETE failed (HTTP ${resp.status})` };
    }
    return { ok: true, statusCode: resp.status };
  } catch {
    return { ok: false, statusCode: 503, error: 'Firestore Admin DELETE request failed.' };
  }
}

export async function adminListFirestoreCollectionByPath(
  relativeCollectionPath: string,
  env: Record<string, string | undefined> = process.env
): Promise<Array<{ id: string; data: Record<string, any> }>> {
  const cfg = parseServiceAccountFromEnv(env);
  const segments = validateRelativeFirestorePath(relativeCollectionPath, 'collection');
  if (!cfg || !segments) return [];

  const accessToken = await getServiceAccountAccessToken(cfg);
  const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/');
  const baseUrl = `${buildDocumentsBaseUrl(cfg)}/${encodedPath}`;

  const docs: Array<{ id: string; data: Record<string, any> }> = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({ pageSize: '500' });
    if (pageToken) params.set('pageToken', pageToken);
    const resp = await fetch(`${baseUrl}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (resp.status === 404) {
      break;
    }
    if (!resp.ok) {
      throw new Error(`Firestore Admin LIST failed (HTTP ${resp.status})`);
    }
    const json = (await resp.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, any> }>;
      nextPageToken?: string;
    };
    for (const rawDoc of json.documents || []) {
      const parsed = fromFirestoreRestDocument(rawDoc);
      const nameParts = String(rawDoc.name || '').split('/');
      const docId = nameParts[nameParts.length - 1] || '';
      if (docId && parsed) {
        docs.push({ id: docId, data: parsed });
      }
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return docs;
}

export interface FirestoreAdminCommitOperation {
  type: 'set' | 'update';
  relativeDocPath: string;
  data: Record<string, unknown>;
  /** Required when type === 'update'; dot-separated Firestore REST updateMask fieldPaths */
  updateMaskFieldPaths?: string[];
}

/**
 * Atomically executes multiple Firestore writes using the Firestore v1 `documents:commit` REST API.
 * All writes succeed together or none are applied.
 */
export async function adminCommitFirestoreWrites(
  operations: FirestoreAdminCommitOperation[],
  env: Record<string, string | undefined> = process.env
): Promise<{ ok: boolean; statusCode: number; error?: string }> {
  const cfg = parseServiceAccountFromEnv(env);
  if (!cfg) {
    return { ok: false, statusCode: 503, error: 'Trusted Firebase server credentials are not configured.' };
  }
  if (!Array.isArray(operations) || operations.length === 0) {
    return { ok: false, statusCode: 400, error: 'At least one commit write operation is required.' };
  }

  const writes: Array<Record<string, unknown>> = [];
  for (const op of operations) {
    const segments = validateRelativeFirestorePath(op.relativeDocPath, 'document');
    if (!segments) {
      return { ok: false, statusCode: 400, error: `Invalid Firestore document path: ${op.relativeDocPath}` };
    }
    const restDoc = toFirestoreRestDocument(op.data);
    const writeObj: Record<string, unknown> = {
      update: {
        name: buildResourceDocName(cfg, segments),
        fields: restDoc.fields,
      },
    };
    if (op.type === 'update') {
      if (!Array.isArray(op.updateMaskFieldPaths) || op.updateMaskFieldPaths.length === 0) {
        return { ok: false, statusCode: 400, error: 'updateMaskFieldPaths is required for partial update commits.' };
      }
      writeObj.updateMask = { fieldPaths: op.updateMaskFieldPaths };
      writeObj.currentDocument = { exists: true };
    }
    writes.push(writeObj);
  }

  try {
    const accessToken = await getServiceAccountAccessToken(cfg);
    const url = `${buildDocumentsBaseUrl(cfg)}:commit`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ writes }),
    });
    if (!resp.ok) {
      return { ok: false, statusCode: resp.status, error: `Firestore Admin COMMIT failed (HTTP ${resp.status})` };
    }
    return { ok: true, statusCode: resp.status };
  } catch {
    return { ok: false, statusCode: 503, error: 'Firestore Admin COMMIT request failed.' };
  }
}

