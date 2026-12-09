import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import localFirebaseJsonConfig from '../../firebase-applet-config.json';
import { resolveClientFirebaseConfig } from '../utils/firebaseConfigResolver';

const viteEnv =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as Record<string, string | boolean | undefined>)
    : {};
const isProdBuild = Boolean(viteEnv.PROD);

// Production strictly requires VITE_FIREBASE_* environment variables and NEVER falls back to local JSON.
const resolvedFirebaseConfig = resolveClientFirebaseConfig({
  env: viteEnv,
  localJsonConfig: isProdBuild ? null : localFirebaseJsonConfig,
  isProduction: isProdBuild,
});

export const firebaseProjectId = resolvedFirebaseConfig.projectId;
export const firestoreDatabaseId = resolvedFirebaseConfig.firestoreDatabaseId;
export const storageBucket = resolvedFirebaseConfig.storageBucket;

export const app = initializeApp({
  projectId: resolvedFirebaseConfig.projectId,
  apiKey: resolvedFirebaseConfig.apiKey,
  authDomain: resolvedFirebaseConfig.authDomain,
  appId: resolvedFirebaseConfig.appId,
  storageBucket: resolvedFirebaseConfig.storageBucket,
  ...(resolvedFirebaseConfig.messagingSenderId
    ? { messagingSenderId: resolvedFirebaseConfig.messagingSenderId }
    : {}),
  ...(resolvedFirebaseConfig.measurementId
    ? { measurementId: resolvedFirebaseConfig.measurementId }
    : {}),
});

export const db = (() => {
  try {
    return initializeFirestore(
      app,
      { ignoreUndefinedProperties: true },
      resolvedFirebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);
export const storage = getStorage(app, `gs://${storageBucket}`);


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  if (!auth.currentUser) {
    console.warn(`[Firestore] Suppressed unauthenticated ${operationType} operation on path: ${path}`);
    return;
  }
  const message = error instanceof Error ? error.message : String(error);
  const errSummary = {
    error: message,
    operationType,
    path,
  };
  console.error('[Firestore Error]', errSummary);
  throw new Error(JSON.stringify(errSummary));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Perform initial connection test
testConnection().catch(console.warn);
