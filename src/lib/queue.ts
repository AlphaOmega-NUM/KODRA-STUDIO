import { FREE_LIMIT, PRO_LIMIT } from './presets';
import { BulkParseResult, PlanTier, QrItem } from './types';

export function getPlanLimit(tier: PlanTier): number {
  return tier === 'pro' ? PRO_LIMIT : FREE_LIMIT;
}

export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject whitespace inside URL or javascript: schemes
  if (/\s/.test(trimmed)) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidUrlInput(raw: string): boolean {
  return normalizeUrl(raw) !== null;
}

export function slugifyFilename(value: string, fallback = 'kodra-qr'): string {
  const clean = value
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  return clean || fallback;
}

export function buildExportFilename(
  index: number,
  item: QrItem,
  extension: string
): string {
  const padded = String(index + 1).padStart(2, '0');
  const slug = item.label.trim()
    ? slugifyFilename(item.label)
    : slugifyFilename(item.url, `qr-${padded}`);

  return `kodra-${padded}-${slug}.${extension}`;
}

export function formatCounter(count: number, limit: number): string {
  const c = String(count).padStart(2, '0');
  const l = String(limit).padStart(2, '0');
  return `${c} / ${l}`;
}

export function sanitizeHexColor(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

export function parseBulkUrls(rawText: string, tier: PlanTier): BulkParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const validUrls: string[] = [];
  let invalidLines = 0;

  for (const line of lines) {
    const normalized = normalizeUrl(line);
    if (normalized) {
      validUrls.push(normalized);
    } else {
      invalidLines += 1;
    }
  }

  const limit = getPlanLimit(tier);
  const accepted = validUrls.slice(0, limit);
  const locked = validUrls.slice(limit);

  return {
    accepted,
    locked,
    totalValid: validUrls.length,
    invalidLines,
  };
}

export function deriveLabelFromUrl(url: string, fallbackIndex: number): string {
  const normalized = normalizeUrl(url);
  if (!normalized) return `link-${String(fallbackIndex + 1).padStart(2, '0')}`;
  try {
    const parsed = new URL(normalized);
    const segment = parsed.pathname
      .split('/')
      .filter(Boolean)
      .pop();
    if (segment) {
      return slugifyFilename(decodeURIComponent(segment));
    }
    return slugifyFilename(parsed.hostname.replace(/^www\./, ''));
  } catch {
    return `link-${String(fallbackIndex + 1).padStart(2, '0')}`;
  }
}

export function createQrItem(url: string, index: number, customLabel?: string): QrItem {
  const uniqueSuffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: `qr-${uniqueSuffix}`,
    url,
    label: customLabel?.trim() || deriveLabelFromUrl(url, index),
  };
}
