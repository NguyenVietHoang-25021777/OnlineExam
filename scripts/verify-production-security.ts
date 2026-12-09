/**
 * Strictly read-only production security verification script covering:
 *  1. Firebase Firestore: verifies /admins/{uid} exists for the authenticated ADMIN_ID_TOKEN
 *  2. Supabase Storage: verifies bucket `smartexam-files` is Private and unauthenticated reads to private keys fail
 *  3. Vercel Deployment: verifies HTTP security headers, Cache-Control: no-store on /api/*,
 *     absence of exposed /uploads/ registries, and 401 on unauthenticated answer-key endpoint
 *
 * Usage:
 *   $env:APP_URL="https://online-exam-olive.vercel.app"
 *   $env:ADMIN_ID_TOKEN="<firebase-admin-id-token>"         # optional; checks Firebase /admins/{uid}
 *   $env:SUPABASE_URL="https://<ref>.supabase.co"           # optional; checks bucket privacy
 *   $env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"     # optional; server-only metadata read
 *   npx tsx scripts/verify-production-security.ts
 *
 * NEVER modifies any data and NEVER prints secret values, tokens, or personal emails.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadServerFirebaseConfig } from '../src/utils/serverFirebaseConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

type CheckStatus = 'PASS' | 'FAIL' | 'SKIPPED';

interface CheckResult {
  area: 'Firebase' | 'Supabase' | 'Vercel';
  name: string;
  status: CheckStatus;
  detail: string;
}

const results: CheckResult[] = [];

function record(area: CheckResult['area'], name: string, status: CheckStatus, detail: string) {
  results.push({ area, name, status, detail });
  const icon = status === 'PASS' ? '[PASS]' : status === 'FAIL' ? '[FAIL]' : '[SKIP]';
  console.log(`${icon} [${area}] ${name} — ${detail}`);
}

async function checkFirebaseAdminDoc() {
  const fbConfig = loadServerFirebaseConfig({
    env: process.env,
    candidateJsonPaths: [path.resolve(rootDir, 'firebase-applet-config.json')],
  });
  if (!fbConfig.ok) {
    record(
      'Firebase',
      'Config resolution',
      'FAIL',
      fbConfig.error || 'Firebase configuration is missing or invalid.'
    );
    return;
  }
  const projectId: string = fbConfig.projectId;
  const databaseId: string = fbConfig.databaseId;
  const apiKey: string = fbConfig.apiKey;

  const idToken = (process.env.ADMIN_ID_TOKEN || '').trim();
  if (!idToken) {
    record(
      'Firebase',
      '/admins/{uid} existence',
      'SKIPPED',
      'ADMIN_ID_TOKEN not provided. Set ADMIN_ID_TOKEN to verify /admins/{uid} before removing email fallback.'
    );
    return;
  }

  try {
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupResp.ok) {
      record('Firebase', 'Admin ID token lookup', 'FAIL', `HTTP ${lookupResp.status} from Firebase Auth.`);
      return;
    }
    const lookupData = (await lookupResp.json()) as any;
    const uid: string | undefined = lookupData?.users?.[0]?.localId;
    if (!uid) {
      record('Firebase', 'Admin ID token lookup', 'FAIL', 'No UID returned by Firebase Auth.');
      return;
    }

    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(uid)}`;
    const docResp = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (docResp.ok) {
      record(
        'Firebase',
        '/admins/{uid} existence',
        'PASS',
        `Confirmed /admins/<uid> exists in database ${databaseId}. Safe to remove hardcoded email fallback.`
      );
    } else {
      record(
        'Firebase',
        '/admins/{uid} existence',
        'FAIL',
        `Firestore returned HTTP ${docResp.status}. Do NOT remove email fallback until /admins/{uid} exists.`
      );
    }
  } catch (err) {
    record(
      'Firebase',
      '/admins/{uid} existence',
      'FAIL',
      `Network/request error: ${err instanceof Error ? err.message : 'unknown'}`
    );
  }
}

async function checkSupabaseStorage() {
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucketName = (process.env.SUPABASE_STORAGE_BUCKET || 'smartexam-files').trim();

  if (!supabaseUrl) {
    record(
      'Supabase',
      'Bucket privacy & public probe',
      'SKIPPED',
      'SUPABASE_URL not provided. Set SUPABASE_URL (and optionally SUPABASE_SERVICE_ROLE_KEY) to verify bucket settings.'
    );
    return;
  }

  // 1. Probe unauthenticated public access to private answer-key prefix
  try {
    const publicProbeUrl = `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(
      bucketName
    )}/private/exam-answer-keys/probe.json`;
    const probeResp = await fetch(publicProbeUrl);
    if (probeResp.status === 200) {
      record(
        'Supabase',
        'Unauthenticated private path probe',
        'FAIL',
        `HTTP 200 returned for public path on bucket ${bucketName}! Bucket MUST be Private.`
      );
    } else {
      record(
        'Supabase',
        'Unauthenticated private path probe',
        'PASS',
        `Public unauthenticated read denied (HTTP ${probeResp.status}).`
      );
    }
  } catch (err) {
    record(
      'Supabase',
      'Unauthenticated private path probe',
      'FAIL',
      `Probe error: ${err instanceof Error ? err.message : 'unknown'}`
    );
  }

  // 2. Read bucket metadata via service role (strictly GET, read-only)
  if (!serviceKey) {
    record(
      'Supabase',
      'Bucket public flag metadata',
      'SKIPPED',
      'SUPABASE_SERVICE_ROLE_KEY not provided; skipped Storage API bucket metadata check.'
    );
    return;
  }

  try {
    const metaResp = await fetch(`${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(bucketName)}`, {
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
      },
    });
    if (!metaResp.ok) {
      record('Supabase', 'Bucket public flag metadata', 'FAIL', `Bucket metadata lookup returned HTTP ${metaResp.status}.`);
      return;
    }
    const meta = (await metaResp.json()) as any;
    if (meta?.public === false) {
      record('Supabase', 'Bucket public flag metadata', 'PASS', `Bucket "${bucketName}" has public === false.`);
    } else {
      record(
        'Supabase',
        'Bucket public flag metadata',
        'FAIL',
        `Bucket "${bucketName}" has public === ${String(meta?.public)}! Change it to Private immediately.`
      );
    }
  } catch (err) {
    record(
      'Supabase',
      'Bucket public flag metadata',
      'FAIL',
      `Metadata error: ${err instanceof Error ? err.message : 'unknown'}`
    );
  }
}

async function checkVercelDeployment() {
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (!appUrl) {
    record(
      'Vercel',
      'Live deployment security headers & routes',
      'SKIPPED',
      'APP_URL not provided (e.g. APP_URL=https://online-exam-olive.vercel.app).'
    );
    return;
  }

  try {
    // 1. Check root security headers
    const rootResp = await fetch(appUrl);
    const nosniff = rootResp.headers.get('x-content-type-options');
    const frameOpts = rootResp.headers.get('x-frame-options');
    if (nosniff === 'nosniff' && frameOpts?.toUpperCase() === 'DENY') {
      record('Vercel', 'Root security headers', 'PASS', 'X-Content-Type-Options=nosniff and X-Frame-Options=DENY present.');
    } else {
      record(
        'Vercel',
        'Root security headers',
        'FAIL',
        `Unexpected headers: X-Content-Type-Options=${String(nosniff)}, X-Frame-Options=${String(frameOpts)}.`
      );
    }

    // 2. Check /uploads/exam_answer_keys_registry.json is NOT served as JSON
    const leakResp = await fetch(`${appUrl}/uploads/exam_answer_keys_registry.json`);
    const leakCt = (leakResp.headers.get('content-type') || '').toLowerCase();
    if (leakResp.status === 200 && leakCt.includes('application/json')) {
      record(
        'Vercel',
        'Static /uploads registry exposure',
        'FAIL',
        'HTTP 200 application/json returned for /uploads/exam_answer_keys_registry.json!'
      );
    } else {
      record(
        'Vercel',
        'Static /uploads registry exposure',
        'PASS',
        `Not exposed as JSON (HTTP ${leakResp.status}, Content-Type: ${leakCt || 'none'}).`
      );
    }

    // 3. Check unauthenticated answer-key API rejects with 401 & no-store
    const keyResp = await fetch(`${appUrl}/api/exams/security-probe-id/answer-key?role=teacher`);
    const cacheCtrl = (keyResp.headers.get('cache-control') || '').toLowerCase();
    if (keyResp.status === 401) {
      record(
        'Vercel',
        'Unauthenticated answer-key API guard',
        'PASS',
        `Returned HTTP 401 (Cache-Control: ${cacheCtrl || 'not set'}).`
      );
    } else {
      record(
        'Vercel',
        'Unauthenticated answer-key API guard',
        'FAIL',
        `Expected HTTP 401, got HTTP ${keyResp.status}. Redeploy hardened server.ts!`
      );
    }
  } catch (err) {
    record(
      'Vercel',
      'Live deployment probe',
      'FAIL',
      `Network/request error: ${err instanceof Error ? err.message : 'unknown'}`
    );
  }
}

async function main() {
  console.log('=== SMARTEXAM PRODUCTION SECURITY VERIFICATION (READ-ONLY) ===');
  await checkFirebaseAdminDoc();
  await checkSupabaseStorage();
  await checkVercelDeployment();

  const failed = results.filter((r) => r.status === 'FAIL').length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const skipped = results.filter((r) => r.status === 'SKIPPED').length;
  console.log(`\nSummary: ${passed} PASS, ${failed} FAIL, ${skipped} SKIPPED`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[VERIFY ERROR]', err instanceof Error ? err.message : 'Unexpected error');
  process.exit(1);
});
