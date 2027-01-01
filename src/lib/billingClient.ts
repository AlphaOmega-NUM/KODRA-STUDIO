import { auth } from './firebase';
import type { BillingInterval, BillingProfile } from './billing';

async function getAuthorizedHeaders(includeJson = true): Promise<Record<string, string> | null> {
  const current = auth.currentUser;
  if (!current) return null;
  const token = await current.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function fetchSubscriptionStatus(
  checkoutSessionId?: string | null
): Promise<BillingProfile | null> {
  try {
    const headers = await getAuthorizedHeaders(false);
    if (!headers) return null;

    const query = checkoutSessionId
      ? `?session_id=${encodeURIComponent(checkoutSessionId)}`
      : '';
    const response = await fetch(`/api/subscription-status${query}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json().catch(() => ({}))) as {
      profile?: BillingProfile;
    };
    return data.profile || null;
  } catch (error) {
    console.error('Failed to check subscription status:', error);
    return null;
  }
}

function extractFallbackErrorMessage(
  response: Response,
  rawText: string,
  actionLabel: string
): string {
  const vercelError = response.headers.get('x-vercel-error')?.trim();
  if (vercelError) {
    return `${actionLabel} failed (HTTP ${response.status} · ${vercelError}). Check Vercel Functions Logs for details.`;
  }
  const trimmed = rawText.trim();
  if (trimmed && !trimmed.startsWith('<') && trimmed.length <= 140) {
    return `${actionLabel} failed (HTTP ${response.status}): ${trimmed}`;
  }
  return `${actionLabel} failed (HTTP ${response.status}). The server crashed before responding — please push the latest code and check Vercel Functions Logs.`;
}

async function parseJsonResponse(response: Response): Promise<{
  data: { url?: string; error?: string };
  rawText: string;
}> {
  const rawText = await response.text().catch(() => '');
  if (!rawText) {
    return { data: {}, rawText: '' };
  }
  try {
    const parsed = JSON.parse(rawText) as { url?: string; error?: string };
    return { data: parsed && typeof parsed === 'object' ? parsed : {}, rawText };
  } catch {
    return { data: {}, rawText };
  }
}

export async function createCheckoutSession(
  interval: BillingInterval
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    const headers = await getAuthorizedHeaders(true);
    if (!headers) {
      return { ok: false, error: 'Please sign in before upgrading to Studio Pro.' };
    }

    const response = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers,
      body: JSON.stringify({ interval }),
    });

    const { data, rawText } = await parseJsonResponse(response);

    if (!response.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ||
          extractFallbackErrorMessage(response, rawText, 'Stripe Checkout'),
      };
    }

    return { ok: true, url: data.url };
  } catch {
    return {
      ok: false,
      error: 'Network error while connecting to Stripe Checkout. Please try again.',
    };
  }
}

export async function createBillingPortalSession(): Promise<
  { ok: true; url: string } | { ok: false; error: string }
> {
  try {
    const headers = await getAuthorizedHeaders(true);
    if (!headers) {
      return { ok: false, error: 'Please sign in to manage your billing.' };
    }

    const response = await fetch('/api/create-portal-session', {
      method: 'POST',
      headers,
    });

    const { data, rawText } = await parseJsonResponse(response);

    if (!response.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ||
          extractFallbackErrorMessage(response, rawText, 'Billing management'),
      };
    }

    return { ok: true, url: data.url };
  } catch {
    return {
      ok: false,
      error: 'Network error while connecting to billing management. Please try again.',
    };
  }
}
