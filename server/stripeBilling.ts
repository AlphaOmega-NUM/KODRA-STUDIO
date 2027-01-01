import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import Stripe from 'stripe';
import {
  isProSubscriptionActive,
  mapStripeStatusToPlan,
  normalizeBillingInterval,
  normalizeSubscriptionStatus,
  selectPrimarySubscription,
  type BillingInterval,
  type BillingProfile,
  type SubscriptionStatus,
} from '../src/lib/billing.js';

interface FirebaseAppletConfig {
  projectId: string;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

let cachedConfig: FirebaseAppletConfig | null = null;
let cachedStripe: Stripe | null = null;
let cachedStripeKey: string | null = null;

function readFirebaseProjectId(): string {
  if (cachedConfig?.projectId) return cachedConfig.projectId;
  const candidates = [
    new URL('../firebase-applet-config.json', import.meta.url),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as FirebaseAppletConfig;
      if (parsed && typeof parsed.projectId === 'string' && parsed.projectId) {
        cachedConfig = { projectId: parsed.projectId };
        return parsed.projectId;
      }
    } catch {
      // Try next candidate path.
    }
  }
  const envProjectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    'inductive-root-b3zd3';
  cachedConfig = { projectId: envProjectId };
  return envProjectId;
}

function getTokenVerifierApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  // verifyIdToken(token) requires only projectId — zero IAM role or service account key needed.
  return initializeApp({
    projectId: readFirebaseProjectId(),
  });
}

function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (!secretKey) {
    throw new Error('STRIPE_NOT_CONFIGURED');
  }
  if (cachedStripe && cachedStripeKey === secretKey) {
    return cachedStripe;
  }
  cachedStripe = new Stripe(secretKey);
  cachedStripeKey = secretKey;
  return cachedStripe;
}

function getPriceIdForInterval(interval: BillingInterval): string {
  const raw =
    interval === 'annual'
      ? process.env.STRIPE_PRICE_ANNUAL_ID?.trim()
      : process.env.STRIPE_PRICE_MONTHLY_ID?.trim();
  if (!raw) {
    throw new Error(`STRIPE_PRICE_MISSING_${interval.toUpperCase()}`);
  }
  return raw;
}

const ALLOWED_APP_ORIGIN_PATTERNS = [
  /^https:\/\/kodra-studio-gamma\.vercel\.app$/,
  /^https:\/\/[a-z0-9-]+-[a-z0-9]+\.[a-z0-9-]+\.run\.app$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

function resolveSafeAppUrl(requestOriginHeader?: string): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  if (requestOriginHeader) {
    const cleaned = requestOriginHeader.trim().replace(/\/+$/, '');
    if (ALLOWED_APP_ORIGIN_PATTERNS.some((re) => re.test(cleaned))) {
      return cleaned;
    }
  }
  return 'https://kodra-studio-gamma.vercel.app';
}

function extractBearerToken(authorizationHeader?: string | string[]): string | null {
  if (!authorizationHeader) return null;
  const raw = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  return token.length > 20 ? token : null;
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

async function verifyCaller(
  authorizationHeader?: string | string[]
): Promise<VerifiedCaller | null> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) return null;
  const decoded = await getAuth(getTokenVerifierApp()).verifyIdToken(token);
  if (!decoded.uid || !decoded.email) {
    return null;
  }
  return {
    uid: decoded.uid,
    email: decoded.email,
    emailVerified: Boolean(decoded.email_verified),
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
  };
}

function getSubscriptionPeriodEndIso(subscription: Stripe.Subscription): string | null {
  const itemEnd = subscription.items?.data?.[0]?.current_period_end;
  if (typeof itemEnd === 'number' && Number.isFinite(itemEnd)) {
    return new Date(itemEnd * 1000).toISOString();
  }
  return null;
}

function getSubscriptionInterval(subscription: Stripe.Subscription): BillingInterval | null {
  const recurringInterval = subscription.items?.data?.[0]?.price?.recurring?.interval;
  return (
    normalizeBillingInterval(recurringInterval) ||
    normalizeBillingInterval(subscription.metadata?.billingInterval)
  );
}

function doesSubscriptionBelongToCaller(
  subscription: Stripe.Subscription,
  caller: VerifiedCaller
): boolean {
  const ownerUid = subscription.metadata?.firebaseUid;
  if (ownerUid) {
    return ownerUid === caller.uid;
  }
  // Legacy fallback only for verified emails.
  return caller.emailVerified;
}

function freeBillingProfile(customerId: string | null = null): BillingProfile {
  return {
    plan: 'free',
    subscriptionStatus: 'none',
    billingInterval: null,
    stripeCustomerId: customerId,
    stripeSubscriptionId: null,
    currentPeriodEnd: null,
  };
}

async function findCustomerIdForCaller(
  stripe: Stripe,
  caller: VerifiedCaller
): Promise<string | null> {
  if (!caller.emailVerified) {
    // Prevent unverified email accounts from matching another person's Stripe customer.
    return null;
  }
  const matches = await stripe.customers.list({
    email: caller.email,
    limit: 5,
  });
  if (matches.data.length === 0) return null;
  const uidMatched = matches.data.find((c) => c.metadata?.firebaseUid === caller.uid);
  return uidMatched?.id || matches.data[0].id;
}

async function resolveBillingProfileFromStripe(
  stripe: Stripe,
  caller: VerifiedCaller,
  checkoutSessionId?: string | null
): Promise<BillingProfile> {
  // Fast path right after Stripe Checkout redirect (?checkout=success&session_id=cs_...).
  if (checkoutSessionId && /^cs_[a-zA-Z0-9_]+$/.test(checkoutSessionId)) {
    try {
      const session = await stripe.checkout.sessions.retrieve(checkoutSessionId, {
        expand: ['subscription'],
      });
      const sessionUid = session.metadata?.firebaseUid || session.client_reference_id;
      if (sessionUid === caller.uid) {
        const customerId =
          typeof session.customer === 'string'
            ? session.customer
            : session.customer?.id || null;
        const expandedSub =
          session.subscription && typeof session.subscription !== 'string'
            ? session.subscription
            : null;
        if (expandedSub) {
          const status: SubscriptionStatus = normalizeSubscriptionStatus(expandedSub.status);
          return {
            plan: mapStripeStatusToPlan(status),
            subscriptionStatus: status,
            billingInterval: getSubscriptionInterval(expandedSub),
            stripeCustomerId: customerId,
            stripeSubscriptionId: expandedSub.id,
            currentPeriodEnd: getSubscriptionPeriodEndIso(expandedSub),
          };
        }
      }
    } catch {
      // Fall through to customer subscription lookup.
    }
  }

  const customerId = await findCustomerIdForCaller(stripe, caller);
  if (!customerId) {
    return freeBillingProfile(null);
  }

  const subList = await stripe.subscriptions.list({
    customer: customerId,
    status: 'all',
    limit: 10,
  });

  const callerSubs = subList.data.filter((sub) =>
    doesSubscriptionBelongToCaller(sub, caller)
  );
  const winning = selectPrimarySubscription(
    callerSubs.map((sub) => ({
      id: sub.id,
      status: sub.status,
      created: sub.created,
      interval: getSubscriptionInterval(sub),
      currentPeriodEnd: getSubscriptionPeriodEndIso(sub),
      customerId,
    }))
  );

  if (!winning) {
    return freeBillingProfile(customerId);
  }

  const status = normalizeSubscriptionStatus(winning.status);
  return {
    plan: mapStripeStatusToPlan(status),
    subscriptionStatus: status,
    billingInterval: winning.interval || null,
    stripeCustomerId: customerId,
    stripeSubscriptionId: winning.id,
    currentPeriodEnd: winning.currentPeriodEnd || null,
  };
}

function mapStripeErrorResult(error: unknown, context: string): ApiResult {
  const message = error instanceof Error ? error.message : '';
  if (message === 'STRIPE_NOT_CONFIGURED') {
    return {
      status: 503,
      body: {
        error:
          'Stripe billing is not configured yet. Add STRIPE_SECRET_KEY in server environment variables.',
      },
    };
  }
  if (message.startsWith('STRIPE_PRICE_MISSING_')) {
    return {
      status: 503,
      body: {
        error:
          'Stripe price IDs are not configured yet. Add STRIPE_PRICE_MONTHLY_ID and STRIPE_PRICE_ANNUAL_ID.',
      },
    };
  }
  const stripeError = error as { type?: string; code?: string; message?: string };
  if (stripeError?.type === 'StripeAuthenticationError') {
    console.error(`[Stripe Billing] ${context} auth error:`, stripeError.message);
    return {
      status: 500,
      body: {
        error:
          'Stripe secret key was rejected. Check STRIPE_SECRET_KEY in your server environment variables and redeploy.',
      },
    };
  }
  if (
    stripeError?.type === 'StripeInvalidRequestError' &&
    /no such price/i.test(stripeError.message || '')
  ) {
    console.error(`[Stripe Billing] ${context} price error:`, stripeError.message);
    return {
      status: 500,
      body: {
        error:
          'Configured Stripe Price ID was not found. Make sure STRIPE_PRICE_MONTHLY_ID and STRIPE_PRICE_ANNUAL_ID match your Stripe Test/Live mode.',
      },
    };
  }
  console.error(`[Stripe Billing] ${context}:`, error);
  return {
    status: 500,
    body: {
      error: 'Unable to communicate with billing right now. Please try again shortly.',
    },
  };
}

export async function handleGetSubscriptionStatus(input: {
  authorizationHeader?: string | string[];
  checkoutSessionId?: string | null;
}): Promise<ApiResult> {
  let caller: VerifiedCaller | null = null;
  try {
    caller = await verifyCaller(input.authorizationHeader);
  } catch (error) {
    console.error('[Stripe Billing] subscription-status auth failed:', error);
    return {
      status: 401,
      body: { error: 'Invalid or expired sign-in session. Please sign in again.' },
    };
  }
  if (!caller) {
    return { status: 401, body: { error: 'Authentication required.' } };
  }

  try {
    const stripe = getStripeClient();
    const profile = await resolveBillingProfileFromStripe(
      stripe,
      caller,
      input.checkoutSessionId
    );
    return {
      status: 200,
      body: { profile },
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'STRIPE_NOT_CONFIGURED') {
      // Graceful free fallback before Stripe secrets are configured.
      return {
        status: 200,
        body: { profile: freeBillingProfile(null), configured: false },
      };
    }
    return mapStripeErrorResult(error, 'subscription-status');
  }
}

export async function handleCreateCheckoutSession(input: {
  authorizationHeader?: string | string[];
  originHeader?: string;
  body: unknown;
}): Promise<ApiResult> {
  let caller: VerifiedCaller | null = null;
  try {
    caller = await verifyCaller(input.authorizationHeader);
  } catch (error) {
    console.error('[Stripe Billing] create-checkout-session auth failed:', error);
    return {
      status: 401,
      body: { error: 'Invalid or expired sign-in session. Please sign in again.' },
    };
  }
  if (!caller) {
    return { status: 401, body: { error: 'Please sign in before upgrading to Studio Pro.' } };
  }
  if (!caller.emailVerified) {
    return {
      status: 403,
      body: {
        error: 'Please verify your email address from the Account Menu before subscribing.',
      },
    };
  }

  const rawInterval =
    typeof input.body === 'object' && input.body !== null
      ? (input.body as { interval?: unknown }).interval
      : undefined;
  const interval = normalizeBillingInterval(rawInterval);
  if (!interval) {
    return {
      status: 400,
      body: { error: 'Please choose a valid billing interval (monthly or annual).' },
    };
  }

  try {
    const stripe = getStripeClient();
    const priceId = getPriceIdForInterval(interval);
    const appUrl = resolveSafeAppUrl(input.originHeader);

    const existingCustomerId = await findCustomerIdForCaller(stripe, caller);
    if (existingCustomerId) {
      const existingSubs = await stripe.subscriptions.list({
        customer: existingCustomerId,
        status: 'all',
        limit: 10,
      });
      const alreadyActive = existingSubs.data.some(
        (sub) =>
          doesSubscriptionBelongToCaller(sub, caller!) &&
          isProSubscriptionActive(sub.status)
      );
      if (alreadyActive) {
        return {
          status: 409,
          body: {
            error:
              'Studio Pro is already active on your account. Use Manage Billing to switch plans or cancel.',
          },
        };
      }
    }

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      client_reference_id: caller.uid,
      metadata: {
        firebaseUid: caller.uid,
        billingInterval: interval,
      },
      subscription_data: {
        metadata: {
          firebaseUid: caller.uid,
          billingInterval: interval,
        },
      },
      success_url: `${appUrl}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/?checkout=cancel`,
    };

    if (existingCustomerId) {
      sessionParams.customer = existingCustomerId;
    } else {
      sessionParams.customer_email = caller.email;
    }

    const session = await stripe.checkout.sessions.create(sessionParams);
    if (!session.url) {
      return { status: 500, body: { error: 'Stripe Checkout session URL was not returned.' } };
    }

    return {
      status: 200,
      body: { url: session.url, sessionId: session.id },
    };
  } catch (error) {
    return mapStripeErrorResult(error, 'create-checkout-session');
  }
}

export async function handleCreatePortalSession(input: {
  authorizationHeader?: string | string[];
  originHeader?: string;
}): Promise<ApiResult> {
  let caller: VerifiedCaller | null = null;
  try {
    caller = await verifyCaller(input.authorizationHeader);
  } catch (error) {
    console.error('[Stripe Billing] create-portal-session auth failed:', error);
    return {
      status: 401,
      body: { error: 'Invalid or expired sign-in session. Please sign in again.' },
    };
  }
  if (!caller) {
    return { status: 401, body: { error: 'Please sign in to manage your billing.' } };
  }

  try {
    const stripe = getStripeClient();
    const appUrl = resolveSafeAppUrl(input.originHeader);
    const customerId = await findCustomerIdForCaller(stripe, caller);

    if (!customerId) {
      return {
        status: 404,
        body: { error: 'No Stripe billing profile found for this account yet.' },
      };
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appUrl}/`,
    });

    return {
      status: 200,
      body: { url: portalSession.url },
    };
  } catch (error) {
    return mapStripeErrorResult(error, 'create-portal-session');
  }
}

export async function handleStripeWebhook(input: {
  rawBody: Buffer;
  signatureHeader?: string | string[];
}): Promise<ApiResult> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  if (!webhookSecret) {
    return {
      status: 503,
      body: { error: 'STRIPE_WEBHOOK_SECRET is not configured on the server.' },
    };
  }

  const signature = Array.isArray(input.signatureHeader)
    ? input.signatureHeader[0]
    : input.signatureHeader;
  if (!signature) {
    return { status: 400, body: { error: 'Missing stripe-signature header.' } };
  }

  let event: Stripe.Event;
  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(input.rawBody, signature, webhookSecret);
  } catch (error) {
    console.error('[Stripe Webhook] Signature verification failed:', error);
    return { status: 400, body: { error: 'Invalid webhook signature.' } };
  }

  // Starter-Tier-compatible mode: Stripe itself is the authoritative billing store,
  // verified live via GET /api/subscription-status with zero Firestore Admin IAM required.
  return {
    status: 200,
    body: {
      received: true,
      eventType: event.type,
      mode: 'stripe-direct',
    },
  };
}
