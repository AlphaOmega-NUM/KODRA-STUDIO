import { AuthFieldErrors, StoredAuthAccount } from './types';

export const MIN_PASSWORD_LENGTH = 8;
export const DEFAULT_GOOGLE_PREVIEW_EMAIL = 'alex.morgan@kodra.io';
export const DEFAULT_GOOGLE_PREVIEW_NAME = 'Alex Morgan';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return EMAIL_PATTERN.test(normalized);
}

export function hasValidPasswordLength(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function validateSignInForm(input: {
  email: string;
  password: string;
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!normalizeEmail(input.email)) {
    errors.email = 'Please enter your email address.';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!input.password) {
    errors.password = 'Please enter your password.';
  }

  return errors;
}

export function validateSignUpForm(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const trimmedName = input.name.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your full name (at least 2 characters).';
  }

  if (!normalizeEmail(input.email)) {
    errors.email = 'Please enter your email address.';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!input.password) {
    errors.password = 'Please create a password.';
  } else if (!hasValidPasswordLength(input.password)) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateResetForm(input: { email: string }): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  if (!normalizeEmail(input.email)) {
    errors.email = 'Please enter the email associated with your account.';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  return errors;
}

export function findAccountByEmail(
  accounts: StoredAuthAccount[],
  email: string
): StoredAuthAccount | undefined {
  const target = normalizeEmail(email);
  return accounts.find((account) => normalizeEmail(account.email) === target);
}

export function getUserInitials(name: string, email?: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0][0].toUpperCase();
  }

  const emailLocal = (email || '').trim().split('@')[0];
  if (emailLocal.length >= 2) {
    return emailLocal.slice(0, 2).toUpperCase();
  }
  return emailLocal ? emailLocal[0].toUpperCase() : 'K';
}

export function getShortFirstName(name: string, email?: string): string {
  const first = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)[0];
  if (first) {
    return first.length > 14 ? `${first.slice(0, 12)}…` : first;
  }
  const fallback = (email || '').trim().split('@')[0] || 'Account';
  return fallback.length > 14 ? `${fallback.slice(0, 12)}…` : fallback;
}

export function deriveNameFromEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const local = normalized.split('@')[0] || '';
  const tokens = local
    .split(/[._-]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return DEFAULT_GOOGLE_PREVIEW_NAME;
  return tokens
    .slice(0, 3)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(' ');
}

export function shouldGateQueueExpansion(
  isAuthenticated: boolean,
  currentCount: number,
  nextCount: number
): boolean {
  if (isAuthenticated) return false;
  return nextCount > currentCount;
}
