import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  type FirebaseStorage,
} from 'firebase/storage';

// ============================================================================
// CENTRAL FIREBASE CONFIGURATION (Project: my-factory-e065c)
// Paste your Web App apiKey and appId below, OR set VITE_FIREBASE_API_KEY
// and VITE_FIREBASE_APP_ID in your .env / hosting environment variables.
// ============================================================================
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'PASTE_YOUR_WEB_API_KEY',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'my-factory-e065c.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'my-factory-e065c',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'my-factory-e065c.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || 'PASTE_MESSAGING_SENDER_ID',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || 'PASTE_YOUR_WEB_APP_ID',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith('PASTE_') &&
    firebaseConfig.appId &&
    !firebaseConfig.appId.startsWith('PASTE_')
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);
  storageInstance = getStorage(app);
}

export const firebaseApp = app;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const googleProvider = new GoogleAuthProvider();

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  message: string;
}> {
  if (!isFirebaseConfigured || !db) {
    return {
      connected: false,
      message:
        'Firebase web apiKey/appId not yet configured. Running in interactive Demo Preview mode.',
    };
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true, message: 'Connected to Firestore (my-factory-e065c).' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      return {
        connected: false,
        message: 'Firestore unreachable (client offline). Check firebaseConfig.ts.',
      };
    }
    // Permission error on test/connection still confirms network connectivity to project
    return {
      connected: true,
      message: 'Connected to Firebase project my-factory-e065c.',
    };
  }
}

export async function signInWithGoogle() {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth is not configured.');
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function signOutUser() {
  if (!auth) return;
  return signOut(auth);
}

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_INLINE_DATA_URL_CHARS = 720 * 1024; // Safe margin inside Firestore 1 MiB document limit

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const originalDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined') return originalDataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let width = img.width || 1200;
      let height = img.height || 900;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(originalDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/jpeg', 0.78);
      if (compressed.length > MAX_INLINE_DATA_URL_CHARS) {
        compressed = canvas.toDataURL('image/jpeg', 0.56);
      }
      resolve(compressed.length < originalDataUrl.length ? compressed : originalDataUrl);
    };
    img.onerror = () => resolve(originalDataUrl);
    img.src = originalDataUrl;
  });
}

async function fileToInlineAttachment(file: File): Promise<string> {
  if (file.type.startsWith('image/')) {
    const dataUrl = await compressImageFileToDataUrl(file);
    if (dataUrl.length > MAX_INLINE_DATA_URL_CHARS) {
      throw new Error(
        'Compressed image is still too large for inline storage. Please upload an image under 2 MB or enable Firebase Storage rules.'
      );
    }
    return dataUrl;
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (dataUrl.length > MAX_INLINE_DATA_URL_CHARS) {
    throw new Error(
      'Firebase Storage upload was blocked/unavailable and this file exceeds the 500 KB inline PDF limit. Upload a smaller PDF/image or deploy storage.rules.'
    );
  }
  return dataUrl;
}

export async function uploadAttachment(
  folder: 'receipts' | 'invoices',
  file: File
): Promise<{ url: string; fileName: string; storageMode: 'storage' | 'inline' }> {
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('File is larger than 10 MB. Please choose a smaller document.');
  }

  if (!isFirebaseConfigured || !storage) {
    const url = await fileToInlineAttachment(file);
    return { url, fileName: file.name, storageMode: 'inline' };
  }

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `${folder}/${Date.now()}_${safeName}`);
    const uploadWithTimeout = Promise.race([
      (async () => {
        await uploadBytes(storageRef, file);
        return getDownloadURL(storageRef);
      })(),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error('Storage upload timed out')), 7000)
      ),
    ]);
    const url = await uploadWithTimeout;
    return { url, fileName: file.name, storageMode: 'storage' };
  } catch (err) {
    console.warn(
      'Firebase Storage upload failed, falling back to inline attachment:',
      err instanceof Error ? err.message : String(err)
    );
    const url = await fileToInlineAttachment(file);
    return { url, fileName: file.name, storageMode: 'inline' };
  }
}
