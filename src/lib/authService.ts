import { AuthUser, StoredAuthAccount } from './types';
import {
  DEFAULT_GOOGLE_PREVIEW_EMAIL,
  DEFAULT_GOOGLE_PREVIEW_NAME,
  deriveNameFromEmail,
  findAccountByEmail,
  isValidEmail,
  normalizeEmail,
} from './authValidation';

/**
 * Decoupled client authentication adapter.
 * Currently backed by browser localStorage with salted SHA-256 hashes.
 * When Firebase Authentication is enabled later, replace the implementation
 * inside this module without modifying Navbar, AuthModal, or Studio gating.
 */

export const AUTH_SESSION_STORAGE_KEY = 'kodra_auth_session_v1';
export const AUTH_ACCOUNTS_STORAGE_KEY = 'kodra_auth_accounts_v1';

export interface AuthOperationResult<T = AuthUser> {
  ok: boolean;
  data?: T;
  error?: string;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readAccounts(): StoredAuthAccount[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(AUTH_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAuthAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAuthAccount[]): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(AUTH_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors in restricted preview sessions
  }
}

function toPublicUser(account: StoredAuthAccount): AuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    provider: account.provider,
    createdAt: account.createdAt,
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateSaltHex(byteLength = 16): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(16).slice(2).padEnd(byteLength * 2, '0');
}

async function hashSaltedPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  // Fallback non-plaintext digest strictly for environments lacking Web Crypto
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16)}`;
}

function settleDelay(ms = 250): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStoredSession(): AuthUser | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.name === 'string' &&
      (parsed.provider === 'password' || parsed.provider === 'google')
    ) {
      return {
        id: parsed.id,
        name: parsed.name,
        email: parsed.email,
        provider: parsed.provider,
        createdAt:
          typeof parsed.createdAt === 'string'
            ? parsed.createdAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function persistSession(user: AuthUser): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota issues
  }
}

export function signOutLocal(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthOperationResult<AuthUser>> {
  await settleDelay(250);
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const accounts = readAccounts();

  if (findAccountByEmail(accounts, email)) {
    return {
      ok: false,
      error: 'An account with this email already exists. Try signing in instead.',
    };
  }

  const salt = generateSaltHex();
  const passwordHash = await hashSaltedPassword(input.password, salt);

  const account: StoredAuthAccount = {
    id: generateId('usr'),
    name,
    email,
    provider: 'password',
    createdAt: new Date().toISOString(),
    salt,
    passwordHash,
  };

  writeAccounts([...accounts, account]);
  const user = toPublicUser(account);
  persistSession(user);
  return { ok: true, data: user };
}

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<AuthOperationResult<AuthUser>> {
  await settleDelay(250);
  const email = normalizeEmail(input.email);
  const accounts = readAccounts();
  const existing = findAccountByEmail(accounts, email);

  if (!existing) {
    return {
      ok: false,
      error: 'No preview account found for this email. Create an account first.',
    };
  }

  if (existing.provider === 'google' && !existing.passwordHash) {
    return {
      ok: false,
      error:
        'This email uses Google sign-in preview. Click "Continue with Google" below.',
    };
  }

  if (!existing.salt || !existing.passwordHash) {
    return {
      ok: false,
      error: 'Invalid email or password. Please try again.',
    };
  }

  const candidateHash = await hashSaltedPassword(input.password, existing.salt);
  if (candidateHash !== existing.passwordHash) {
    return {
      ok: false,
      error: 'Invalid email or password. Please try again.',
    };
  }

  const user = toPublicUser(existing);
  persistSession(user);
  return { ok: true, data: user };
}

export async function signInWithGooglePreview(
  preferredEmail?: string
): Promise<AuthOperationResult<AuthUser>> {
  await settleDelay(250);
  const candidate = preferredEmail ? normalizeEmail(preferredEmail) : '';
  const email = isValidEmail(candidate) ? candidate : DEFAULT_GOOGLE_PREVIEW_EMAIL;
  const accounts = readAccounts();
  const existing = findAccountByEmail(accounts, email);

  if (existing) {
    const user = toPublicUser(existing);
    persistSession(user);
    return { ok: true, data: user };
  }

  const name =
    email === DEFAULT_GOOGLE_PREVIEW_EMAIL
      ? DEFAULT_GOOGLE_PREVIEW_NAME
      : deriveNameFromEmail(email);

  const account: StoredAuthAccount = {
    id: generateId('ggl'),
    name,
    email,
    provider: 'google',
    createdAt: new Date().toISOString(),
  };

  writeAccounts([...accounts, account]);
  const user = toPublicUser(account);
  persistSession(user);
  return { ok: true, data: user };
}

export async function requestPasswordResetPreview(
  emailInput: string
): Promise<AuthOperationResult<{ email: string }>> {
  await settleDelay(250);
  const email = normalizeEmail(emailInput);
  return {
    ok: true,
    data: { email },
  };
}
