/**
 * Strictly read-only preflight check before removing the hardcoded primary-admin email fallback (SEC-010).
 *
 * Usage (requires an existing administrator's Firebase ID token, never prints tokens or emails):
 *   ADMIN_ID_TOKEN="<firebase-id-token>" npx tsx scripts/verify-admin-preflight.ts
 *
 * This script NEVER writes to Firestore or modifies any production data.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadServerFirebaseConfig } from '../src/utils/serverFirebaseConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function main() {
  const fbConfig = loadServerFirebaseConfig({
    env: process.env,
    candidateJsonPaths: [path.resolve(rootDir, 'firebase-applet-config.json')],
  });
  if (!fbConfig.ok) {
    console.error(`[PREFLIGHT FAIL] ${fbConfig.error || 'Firebase configuration is missing or invalid.'}`);
    process.exit(1);
  }
  const projectId = fbConfig.projectId;
  const databaseId = fbConfig.databaseId;
  const apiKey = fbConfig.apiKey;

  const idToken = (process.env.ADMIN_ID_TOKEN || '').trim();
  if (!idToken) {
    console.log('=== SMARTEXAM ADMIN FALLBACK REMOVAL PREFLIGHT (READ-ONLY) ===');
    console.log('Status: NOT VERIFIED (no ADMIN_ID_TOKEN provided).');
    console.log('To verify safely without modifying production data:');
    console.log('  1. Sign in as the existing administrator in SmartExam.');
    console.log('  2. Confirm in Firebase Console -> Firestore -> /admins/{adminUid} that the admin UID document exists.');
    console.log('  3. Or run: ADMIN_ID_TOKEN="<token>" npx tsx scripts/verify-admin-preflight.ts');
    console.log('Do NOT remove the email fallback in firestore.rules, server.ts, or AuthContext.tsx until /admins/{uid} is confirmed.');
    process.exit(0);
  }

  // 1. Verify caller UID via Firebase Auth Identity Toolkit (read-only lookup)
  const lookupResp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!lookupResp.ok) {
    console.error('[PREFLIGHT FAIL] Provided ADMIN_ID_TOKEN could not be verified by Firebase Auth.');
    process.exit(1);
  }
  const lookupData = (await lookupResp.json()) as any;
  const uid: string | undefined = lookupData?.users?.[0]?.localId;
  if (!uid) {
    console.error('[PREFLIGHT FAIL] No user UID returned by Firebase Auth.');
    process.exit(1);
  }

  // 2. Read-only check of /admins/{uid} in Firestore
  const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/admins/${encodeURIComponent(uid)}`;
  const adminResp = await fetch(adminDocUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (adminResp.ok) {
    console.log('[PREFLIGHT PASS] Verified /admins/<uid> document exists in Firestore for the authenticated administrator.');
    console.log('Next step: You may safely remove the hardcoded email fallback from firestore.rules, server.ts, and src/context/AuthContext.tsx.');
    process.exit(0);
  } else {
    console.error(
      `[PREFLIGHT BLOCKED] /admins/<uid> lookup returned HTTP ${adminResp.status}. Do NOT remove the email fallback yet.`
    );
    process.exit(2);
  }
}

main().catch((err) => {
  console.error('[PREFLIGHT ERROR]', err instanceof Error ? err.message : 'Unexpected error');
  process.exit(1);
});
