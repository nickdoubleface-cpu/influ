import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
] as const;

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp);

const googleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_OAUTH_SCOPES) {
  googleProvider.addScope(scope);
}
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Strictly in-memory token cache (never persisted to localStorage/sessionStorage)
let cachedGoogleAccessToken: string | null = null;
let isSigningIn = false;

export function initFirebaseGoogleAuth(
  onAuthSuccess?: (user: User, accessToken: string) => void,
  onAuthCleared?: () => void
) {
  return onAuthStateChanged(firebaseAuth, (user) => {
    if (user) {
      if (cachedGoogleAccessToken) {
        onAuthSuccess?.(user, cachedGoogleAccessToken);
      } else if (!isSigningIn) {
        cachedGoogleAccessToken = null;
        onAuthCleared?.();
      }
    } else {
      cachedGoogleAccessToken = null;
      onAuthCleared?.();
    }
  });
}

export async function signInWithGoogleFirebase(): Promise<{
  user: User;
  accessToken: string;
  idToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || '';
    const idToken = await result.user.getIdToken();

    if (!accessToken && !idToken) {
      throw new Error('Google sign-in did not return a valid credential.');
    }

    cachedGoogleAccessToken = accessToken || null;
    return {
      user: result.user,
      accessToken,
      idToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedGoogleAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export async function signOutFirebaseGoogle(): Promise<void> {
  cachedGoogleAccessToken = null;
  await firebaseAuth.signOut().catch(() => {});
}
