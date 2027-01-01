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

    const data = (await response.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
    };

    if (!response.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ||
          `Unable to start Stripe Checkout right now (HTTP ${response.status}). Please verify Vercel environment variables and redeploy.`,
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

    const data = (await response.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
    };

    if (!response.ok || !data.url) {
      return {
        ok: false,
        error:
          data.error ||
          `Unable to open billing management right now (HTTP ${response.status}). Please try again shortly.`,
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
