import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { BillingInterval, BillingProfile } from './billing';

function mapDocToBillingProfile(
  data: Record<string, unknown> | undefined
): BillingProfile | null {
  if (!data) return null;
  return {
    plan: typeof data.plan === 'string' ? data.plan : 'free',
    subscriptionStatus:
      typeof data.subscriptionStatus === 'string'
        ? data.subscriptionStatus
        : 'none',
    billingInterval:
      typeof data.billingInterval === 'string' ? data.billingInterval : null,
    stripeCustomerId:
      typeof data.stripeCustomerId === 'string' ? data.stripeCustomerId : null,
    stripeSubscriptionId:
      typeof data.stripeSubscriptionId === 'string'
        ? data.stripeSubscriptionId
        : null,
    currentPeriodEnd:
      typeof data.currentPeriodEnd === 'string' ? data.currentPeriodEnd : null,
  };
}

export function subscribeToUserBillingProfile(
  uid: string,
  onProfile: (profile: BillingProfile | null) => void,
  onError?: (error: Error) => void
): () => void {
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      onProfile(mapDocToBillingProfile(snap.data()));
    },
    (error) => {
      console.error('Failed to listen to billing profile:', error);
      onError?.(error);
    }
  );
}

export async function fetchUserBillingProfile(
  uid: string
): Promise<BillingProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapDocToBillingProfile(snap.data());
  } catch (error) {
    console.error('Failed to refresh billing profile:', error);
    return null;
  }
}

async function getAuthorizedHeaders(): Promise<Record<string, string> | null> {
  const current = auth.currentUser;
  if (!current) return null;
  const token = await current.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function createCheckoutSession(
  interval: BillingInterval
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    const headers = await getAuthorizedHeaders();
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
          'Unable to start Stripe Checkout right now. Please try again shortly.',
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
    const headers = await getAuthorizedHeaders();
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
          'Unable to open billing management right now. Please try again shortly.',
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
