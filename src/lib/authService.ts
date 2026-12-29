import {
  createUserWithEmailAndPassword,
  getIdToken,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { ensureUserProfile } from './qrRepository';
import { deriveNameFromEmail, normalizeEmail } from './authValidation';
import { AuthUser } from './types';

export interface AuthOperationResult<T = AuthUser> {
  ok: boolean;
  data?: T;
  error?: string;
}

function mapFirebaseUser(user: FirebaseUser): AuthUser {
  const email = user.email || '';
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const displayName =
    user.displayName?.trim() || (email ? deriveNameFromEmail(email) : 'KODRA User');

  return {
    id: user.uid,
    name: displayName,
    email,
    photoURL: user.photoURL || null,
    provider: isGoogle ? 'google' : 'password',
    emailVerified: user.emailVerified,
    createdAt: user.metadata.creationTime || new Date().toISOString(),
  };
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Console → Authentication → Settings.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Email/Password sign-in is not enabled yet in Firebase Console. Use "Continue with Google" or enable Email/Password under Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for help.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign back in to complete this action.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Authentication failed. Please try again.';
  }
}

export function subscribeToAuthState(
  callback: (user: AuthUser | null) => void
): () => void {
  return onAuthStateChanged(auth, (firebaseUser) => {
    if (!firebaseUser) {
      callback(null);
      return;
    }

    const mapped = mapFirebaseUser(firebaseUser);
    callback(mapped);

    // Sync profile document in Firestore when email is verified (Google accounts are pre-verified).
    if (firebaseUser.emailVerified) {
      void ensureUserProfile(firebaseUser).catch((err) => {
        console.error('Failed to sync user profile:', err);
      });
    }
  });
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthOperationResult<AuthUser>> {
  try {
    const email = normalizeEmail(input.email);
    const displayName = input.name.trim();
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      input.password
    );

    if (displayName) {
      await updateProfile(credential.user, { displayName });
    }

    try {
      await sendEmailVerification(credential.user);
    } catch {
      // Non-blocking: verification email can be resent from the account menu.
    }

    return { ok: true, data: mapFirebaseUser(credential.user) };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<AuthOperationResult<AuthUser>> {
  try {
    const email = normalizeEmail(input.email);
    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      input.password
    );
    if (credential.user.emailVerified) {
      await ensureUserProfile(credential.user).catch((err) => {
        console.error('Failed to sync profile on sign-in:', err);
      });
    }
    return { ok: true, data: mapFirebaseUser(credential.user) };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function signInWithGoogle(): Promise<AuthOperationResult<AuthUser>> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(credential.user).catch((err) => {
      console.error('Failed to sync Google profile:', err);
    });
    return { ok: true, data: mapFirebaseUser(credential.user) };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function requestPasswordReset(
  emailInput: string
): Promise<AuthOperationResult<{ email: string }>> {
  try {
    const email = normalizeEmail(emailInput);
    await sendPasswordResetEmail(auth, email);
    return { ok: true, data: { email } };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function resendVerificationEmail(): Promise<
  AuthOperationResult<{ email: string }>
> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    return { ok: false, error: 'You must be signed in to resend verification.' };
  }
  if (current.emailVerified) {
    return { ok: true, data: { email: current.email } };
  }
  try {
    await sendEmailVerification(current);
    return { ok: true, data: { email: current.email } };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function refreshAuthUser(): Promise<AuthOperationResult<AuthUser>> {
  const current = auth.currentUser;
  if (!current) {
    return { ok: false, error: 'No active user session found.' };
  }
  try {
    await reload(current);
    await getIdToken(current, true);
    if (current.emailVerified) {
      await ensureUserProfile(current).catch((err) => {
        console.error('Failed to sync verified profile:', err);
      });
    }
    return { ok: true, data: mapFirebaseUser(current) };
  } catch (error) {
    return { ok: false, error: mapFirebaseAuthError(error) };
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}
