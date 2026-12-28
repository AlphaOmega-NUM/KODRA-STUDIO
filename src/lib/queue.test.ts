import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  deriveLabelFromUrl,
  formatCounter,
  getPlanLimit,
  isValidUrlInput,
  normalizeUrl,
  parseBulkUrls,
  sanitizeHexColor,
  slugifyFilename,
} from './queue';

test('getPlanLimit returns 3 for free and 36 for pro', () => {
  assert.equal(getPlanLimit('free'), 3);
  assert.equal(getPlanLimit('pro'), 36);
});

test('normalizeUrl adds https when omitted and rejects unsafe or invalid inputs', () => {
  assert.equal(normalizeUrl('kodra.io/catalog'), 'https://kodra.io/catalog');
  assert.equal(
    normalizeUrl('https://kodra.io/catalog-2026'),
    'https://kodra.io/catalog-2026'
  );
  assert.equal(normalizeUrl('   '), null);
  assert.equal(normalizeUrl('not a url'), null);
  assert.equal(normalizeUrl('javascript:alert(1)'), null);
  assert.equal(isValidUrlInput('localhost'), false);
  assert.equal(isValidUrlInput('brand.io'), true);
});

test('parseBulkUrls enforces free limit of 3 and tracks locked remainder', () => {
  const input = [
    'https://kodra.io/1',
    'https://kodra.io/2',
    'https://kodra.io/3',
    'https://kodra.io/4',
    'https://kodra.io/5',
    'not-a-valid-link',
  ].join('\n');

  const freeResult = parseBulkUrls(input, 'free');
  assert.equal(freeResult.accepted.length, 3);
  assert.equal(freeResult.locked.length, 2);
  assert.equal(freeResult.totalValid, 5);
  assert.equal(freeResult.invalidLines, 1);

  const proResult = parseBulkUrls(input, 'pro');
  assert.equal(proResult.accepted.length, 5);
  assert.equal(proResult.locked.length, 0);
});

test('parseBulkUrls enforces pro limit of 36', () => {
  const urls = Array.from({ length: 42 }, (_, i) => `https://kodra.io/item-${i + 1}`).join(
    '\n'
  );
  const result = parseBulkUrls(urls, 'pro');
  assert.equal(result.accepted.length, 36);
  assert.equal(result.locked.length, 6);
  assert.equal(result.totalValid, 42);
});

test('formatCounter pads single digits cleanly', () => {
  assert.equal(formatCounter(1, 3), '01 / 03');
  assert.equal(formatCounter(3, 3), '03 / 03');
  assert.equal(formatCounter(12, 36), '12 / 36');
});

test('buildExportFilename and deriveLabelFromUrl use English fallbacks', () => {
  const filename = buildExportFilename(
    0,
    { id: '1', url: 'https://kodra.io/catalog-2026', label: 'Catalog 2026!' },
    'svg'
  );
  assert.equal(filename, 'kodra-01-catalog-2026.svg');
  assert.equal(
    slugifyFilename('https://kodra.io/Company Profile'),
    'kodra-io-company-profile'
  );
  assert.equal(deriveLabelFromUrl('invalid', 1), 'link-02');
});

test('sanitizeHexColor normalizes valid hex values and preserves fallback otherwise', () => {
  assert.equal(sanitizeHexColor('#0d5c46', '#111214'), '#0D5C46');
  assert.equal(sanitizeHexColor('9c753b', '#111214'), '#9C753B');
  assert.equal(sanitizeHexColor('invalid', '#111214'), '#111214');
});
