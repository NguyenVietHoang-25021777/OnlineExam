/**
 * Node-side Firebase configuration loader wrapping `firebaseConfigResolver.ts`.
 *
 * Reads `firebase-applet-config.json` ONLY in non-production local development;
 * in production (`NODE_ENV=production`, `VERCEL=1`, `VERCEL_ENV=production|preview`),
 * local JSON is never loaded and configuration is strictly resolved from environment variables.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isProductionRuntime,
  resolveServerFirebaseConfig,
  resolveServerFirestoreTarget,
  type LocalFirebaseJsonConfig,
  type ResolvedServerFirebaseConfig,
  type ResolvedServerFirestoreTarget,
} from './firebaseConfigResolver.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function readLocalFirebaseJsonConfig(
  candidatePaths?: string[]
): LocalFirebaseJsonConfig | null {
  const pathsToCheck = candidatePaths || [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', '..', 'firebase-applet-config.json'),
  ];

  for (const candidatePath of pathsToCheck) {
    try {
      if (fs.existsSync(candidatePath)) {
        const parsed = JSON.parse(fs.readFileSync(candidatePath, 'utf-8'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as LocalFirebaseJsonConfig;
        }
      }
    } catch {
      // Ignore malformed local file candidates; caller will fail closed if env is also absent.
    }
  }
  return null;
}

export function loadServerFirebaseConfig(params?: {
  env?: Record<string, string | undefined>;
  candidateJsonPaths?: string[];
  isProduction?: boolean;
}): ResolvedServerFirebaseConfig {
  const env = params?.env ?? process.env;
  const prod =
    typeof params?.isProduction === 'boolean' ? params.isProduction : isProductionRuntime(env);
  const localJsonConfig = prod ? null : readLocalFirebaseJsonConfig(params?.candidateJsonPaths);

  return resolveServerFirebaseConfig({
    env,
    localJsonConfig,
    isProduction: prod,
  });
}

export function loadServerFirestoreTarget(params?: {
  env?: Record<string, string | undefined>;
  candidateJsonPaths?: string[];
  isProduction?: boolean;
  serviceAccountProjectId?: string;
}): ResolvedServerFirestoreTarget {
  const env = params?.env ?? process.env;
  const prod =
    typeof params?.isProduction === 'boolean' ? params.isProduction : isProductionRuntime(env);
  const localJsonConfig = prod ? null : readLocalFirebaseJsonConfig(params?.candidateJsonPaths);

  return resolveServerFirestoreTarget({
    env,
    localJsonConfig,
    isProduction: prod,
    serviceAccountProjectId: params?.serviceAccountProjectId,
  });
}
