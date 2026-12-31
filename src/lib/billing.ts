import type { PlanTier } from './types';

export type BillingInterval = 'monthly' | 'annual';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused'
  | 'none';

export interface BillingProfile {
  plan?: PlanTier | string | null;
  subscriptionStatus?: SubscriptionStatus | string | null;
  billingInterval?: BillingInterval | string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  currentPeriodEnd?: string | null;
}

const VALID_SUBSCRIPTION_STATUSES = new Set<SubscriptionStatus>([
  'active',
  'trialing',
  'past_due',
  'canceled',
  'unpaid',
  'incomplete',
  'incomplete_expired',
  'paused',
  'none',
]);

const ACTIVE_PRO_STATUSES = new Set<SubscriptionStatus>(['active', 'trialing']);

export function normalizeBillingInterval(value: unknown): BillingInterval | null {
  if (value === 'monthly' || value === 'annual') {
    return value;
  }
  if (value === 'month') {
    return 'monthly';
  }
  if (value === 'year') {
    return 'annual';
  }
  return null;
}

export function normalizeSubscriptionStatus(value: unknown): SubscriptionStatus {
  if (typeof value === 'string' && VALID_SUBSCRIPTION_STATUSES.has(value as SubscriptionStatus)) {
    return value as SubscriptionStatus;
  }
  return 'none';
}

export function isProSubscriptionActive(
  status: string | null | undefined
): boolean {
  return ACTIVE_PRO_STATUSES.has(normalizeSubscriptionStatus(status));
}

export function resolvePlanTierFromProfile(
  profile: BillingProfile | null | undefined
): PlanTier {
  if (!profile) {
    return 'free';
  }
  if (profile.plan !== 'pro') {
    return 'free';
  }
  if (profile.subscriptionStatus && profile.subscriptionStatus !== 'none') {
    return isProSubscriptionActive(profile.subscriptionStatus) ? 'pro' : 'free';
  }
  // If plan is 'pro' with no subscriptionStatus yet, require active verified status.
  return 'free';
}

export function mapStripeStatusToPlan(
  status: string | null | undefined
): PlanTier {
  return isProSubscriptionActive(status) ? 'pro' : 'free';
}

export function parseCheckoutReturnParam(
  search: string
): 'success' | 'cancel' | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const value = params.get('checkout');
  if (value === 'success' || value === 'cancel') {
    return value;
  }
  return null;
}

export function stripCheckoutParamsFromUrl(urlString: string): string {
  try {
    const parsed = new URL(urlString);
    parsed.searchParams.delete('checkout');
    parsed.searchParams.delete('session_id');
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return '/';
  }
}

export function formatSubscriptionStatusLabel(
  status: SubscriptionStatus | string | null | undefined
): string {
  switch (normalizeSubscriptionStatus(status)) {
    case 'active':
      return 'Active';
    case 'trialing':
      return 'Trialing';
    case 'past_due':
      return 'Past due';
    case 'canceled':
      return 'Canceled';
    case 'unpaid':
      return 'Unpaid';
    case 'incomplete':
      return 'Pending payment';
    case 'incomplete_expired':
      return 'Expired';
    case 'paused':
      return 'Paused';
    default:
      return 'Free';
  }
}

export function formatBillingPeriodEnd(
  isoDate: string | null | undefined
): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
