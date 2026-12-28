import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveNameFromEmail,
  findAccountByEmail,
  getShortFirstName,
  getUserInitials,
  hasValidPasswordLength,
  isValidEmail,
  normalizeEmail,
  shouldGateQueueExpansion,
  validateResetForm,
  validateSignInForm,
  validateSignUpForm,
} from './authValidation';
import { StoredAuthAccount } from './types';

test('normalizeEmail and isValidEmail handle whitespace and format checks', () => {
  assert.equal(normalizeEmail('  Alex.Morgan@KODRA.io  '), 'alex.morgan@kodra.io');
  assert.equal(isValidEmail('alex@kodra.io'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
  assert.equal(isValidEmail(''), false);
});

test('hasValidPasswordLength requires at least 8 characters', () => {
  assert.equal(hasValidPasswordLength('1234567'), false);
  assert.equal(hasValidPasswordLength('12345678'), true);
  assert.equal(hasValidPasswordLength('strong-passphrase'), true);
});

test('validateSignInForm flags invalid email and missing password', () => {
  const emptyErrors = validateSignInForm({ email: '', password: '' });
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.password);

  const badEmail = validateSignInForm({ email: 'bad', password: 'secret' });
  assert.ok(badEmail.email);
  assert.equal(badEmail.password, undefined);

  const valid = validateSignInForm({
    email: 'alex@kodra.io',
    password: 'password123',
  });
  assert.deepEqual(valid, {});
});

test('validateSignUpForm validates name, email, password strength, and confirmation match', () => {
  const invalid = validateSignUpForm({
    name: 'A',
    email: 'invalid',
    password: 'short',
    confirmPassword: 'different',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.email);
  assert.ok(invalid.password);
  assert.ok(invalid.confirmPassword);

  const valid = validateSignUpForm({
    name: 'Alex Morgan',
    email: 'alex@kodra.io',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.deepEqual(valid, {});
});

test('validateResetForm validates email address', () => {
  assert.ok(validateResetForm({ email: '' }).email);
  assert.ok(validateResetForm({ email: 'abc' }).email);
  assert.deepEqual(validateResetForm({ email: 'alex@kodra.io' }), {});
});

test('findAccountByEmail matches case-insensitively', () => {
  const accounts: StoredAuthAccount[] = [
    {
      id: 'usr_1',
      name: 'Alex Morgan',
      email: 'alex.morgan@kodra.io',
      provider: 'password',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  assert.equal(findAccountByEmail(accounts, '  ALEX.MORGAN@kodra.io ')?.id, 'usr_1');
  assert.equal(findAccountByEmail(accounts, 'other@kodra.io'), undefined);
});

test('getUserInitials, getShortFirstName, and deriveNameFromEmail produce clean display labels', () => {
  assert.equal(getUserInitials('Alex Morgan'), 'AM');
  assert.equal(getUserInitials('Hakim'), 'HA');
  assert.equal(getUserInitials('', 'sara@kodra.io'), 'SA');
  assert.equal(getShortFirstName('Alex Morgan'), 'Alex');
  assert.equal(getShortFirstName('', 'sara.lee@kodra.io'), 'sara.lee');
  assert.equal(deriveNameFromEmail('siti.rahman@kodra.io'), 'Siti Rahman');
});

test('shouldGateQueueExpansion only gates unauthenticated queue increases', () => {
  assert.equal(shouldGateQueueExpansion(false, 2, 3), true);
  assert.equal(shouldGateQueueExpansion(false, 3, 4), true);
  assert.equal(shouldGateQueueExpansion(false, 3, 3), false);
  assert.equal(shouldGateQueueExpansion(false, 3, 2), false);
  assert.equal(shouldGateQueueExpansion(true, 2, 3), false);
});
