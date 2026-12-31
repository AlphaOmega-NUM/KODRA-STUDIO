import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, applicationDefault, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import Stripe from 'stripe';
import {
  mapStripeStatusToPlan,
  normalizeBillingInterval,
  normalizeSubscriptionStatus,
  type BillingInterval,
  type SubscriptionStatus,
} from '../src/lib/billing.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

let cachedConfig: FirebaseAppletConfig | null = null;
let cachedStripe: Stripe | null = null;
let cachedStripeKey: string | null = null;

function readFirebaseConfig(): FirebaseAppletConfig {
  if (cachedConfig) return cachedConfig;
  const candidates = [
    new URL('../firebase-applet-config.json', import.meta.url),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as FirebaseAppletConfig;
      if (parsed && typeof parsed.projectId === 'string' && parsed.projectId) {
        cachedConfig = parsed;
        return parsed;
      }
    } catch {
      // Try next candidate path.
    }
  }
  const envProjectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '';
  if (!envProjectId) {
    throw new Error('Firebase project configuration could not be loaded.');
  }
  cachedConfig = {
    projectId: envProjectId,
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID,
  };
  return cachedConfig;
}

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const config = readFirebaseConfig();
  return initializeApp({
    credential: applicationDefault(),
    projectId: config.projectId,
  });
}

function getAdminTokenVerifierApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const config = readFirebaseConfig();
  // verifyIdToken(token) needs only projectId and requires no IAM role.
  return initializeApp({
    projectId: config.projectId,
  });
}

function getAdminDb(): Firestore {
  const app = getAdminApp();
  const config = readFirebaseConfig();
  if (
    config.firestoreDatabaseId &&
    config.firestoreDatabaseId !== '(default)'
  ) {
    return getFirestore(app, config.firestoreDatabaseId);
  }
  return getFirestore(app);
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

const ALLOWED_LOCAL_OR_HOST_PATTERNS = [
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
    if (ALLOWED_LOCAL_OR_HOST_PATTERNS.some((re) => re.test(cleaned))) {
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

async function verifyCaller(authorizationHeader?: string | string[]): Promise<{
  uid: string;
  email: string;
  name?: string;
} | null> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) return null;
  const app = getAdminTokenVerifierApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (!decoded.uid || !decoded.email) {
    return null;
  }
  return {
    uid: decoded.uid,
    email: decoded.email,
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
  return normalizeBillingInterval(recurringInterval);
}

async function findUidByCustomerId(
  db: Firestore,
  customerId: string
): Promise<string | null> {
  if (!customerId) return null;
  const snap = await db
    .collection('users')
    .where('stripeCustomerId', '==', customerId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].id;
}

function mapStripeErrorResult(error: unknown, context: string): ApiResult {
  const message = error instanceof Error ? error.message : '';
  if (message === 'STRIPE_NOT_CONFIGURED') {
    return {
      status: 503,
      body: {
        error: 'Stripe billing is not configured yet. Add STRIPE_SECRET_KEY in server environment variables.',
      },
    };
  }
  if (message.startsWith('STRIPE_PRICE_MISSING_')) {
    return {
      status: 503,
      body: {
        error: 'Stripe price IDs are not configured yet. Add STRIPE_PRICE_MONTHLY_ID and STRIPE_PRICE_ANNUAL_ID.',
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

export async function handleCreateCheckoutSession(input: {
  authorizationHeader?: string | string[];
  originHeader?: string;
  body: unknown;
}): Promise<ApiResult> {
  let caller: { uid: string; email: string; name?: string } | null = null;
  try {
    caller = await verifyCaller(input.authorizationHeader);
  } catch {
    return { status: 401, body: { error: 'Invalid or expired sign-in session. Please sign in again.' } };
  }
  if (!caller) {
    return { status: 401, body: { error: 'Please sign in before upgrading to Studio Pro.' } };
  }

  const rawInterval =
    typeof input.body === 'object' && input.body !== null
      ? (input.body as { interval?: unknown }).interval
      : undefined;
  const interval = normalizeBillingInterval(rawInterval);
  if (!interval) {
    return { status: 400, body: { error: 'Please choose a valid billing interval (monthly or annual).' } };
  }

  try {
    const stripe = getStripeClient();
    const priceId = getPriceIdForInterval(interval);
    const appUrl = resolveSafeAppUrl(input.originHeader);

    // Try reusing existing Stripe customer ID if Admin Firestore is accessible.
    let existingCustomerId: string | undefined;
    try {
      const db = getAdminDb();
      const userSnap = await db.collection('users').doc(caller.uid).get();
      const storedId = userSnap.data()?.stripeCustomerId;
      if (typeof storedId === 'string' && storedId.startsWith('cus_')) {
        existingCustomerId = storedId;
      }
    } catch {
      // Non-fatal here: if Admin IAM is not granted yet, fall back to customer_email lookup.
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
  let caller: { uid: string; email: string } | null = null;
  try {
    caller = await verifyCaller(input.authorizationHeader);
  } catch {
    return { status: 401, body: { error: 'Invalid or expired sign-in session. Please sign in again.' } };
  }
  if (!caller) {
    return { status: 401, body: { error: 'Please sign in to manage your billing.' } };
  }

  try {
    const stripe = getStripeClient();
    const appUrl = resolveSafeAppUrl(input.originHeader);

    let customerId: string | null = null;
    try {
      const db = getAdminDb();
      const userSnap = await db.collection('users').doc(caller.uid).get();
      const storedId = userSnap.data()?.stripeCustomerId;
      if (typeof storedId === 'string' && storedId.startsWith('cus_')) {
        customerId = storedId;
      }
    } catch {
      // Fallback: look up Stripe customer by verified email.
    }

    if (!customerId) {
      const matches = await stripe.customers.list({
        email: caller.email,
        limit: 1,
      });
      if (matches.data[0]?.id) {
        customerId = matches.data[0].id;
      }
    }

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

async function applySubscriptionSnapshot(input: {
  uid: string;
  customerId: string | null;
  subscriptionId: string | null;
  status: SubscriptionStatus;
  interval: BillingInterval | null;
  currentPeriodEnd: string | null;
}): Promise<void> {
  const db = getAdminDb();
  const plan = mapStripeStatusToPlan(input.status);
  const updatePayload: Record<string, unknown> = {
    plan,
    subscriptionStatus: input.status,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (input.customerId) {
    updatePayload.stripeCustomerId = input.customerId;
  }
  if (input.subscriptionId) {
    updatePayload.stripeSubscriptionId = input.subscriptionId;
  }
  if (input.interval) {
    updatePayload.billingInterval = input.interval;
  }
  if (input.currentPeriodEnd) {
    updatePayload.currentPeriodEnd = input.currentPeriodEnd;
  }

  await db.collection('users').doc(input.uid).set(updatePayload, { merge: true });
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

  try {
    const stripe = getStripeClient();
    const db = getAdminDb();

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId =
          typeof session.customer === 'string'
            ? session.customer
            : session.customer?.id || null;
        const subscriptionId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id || null;
        const uid =
          session.metadata?.firebaseUid ||
          session.client_reference_id ||
          (customerId ? await findUidByCustomerId(db, customerId) : null);

        if (!uid) {
          console.warn('[Stripe Webhook] checkout.session.completed missing firebaseUid');
          return { status: 200, body: { received: true, skipped: 'missing_uid' } };
        }

        let status: SubscriptionStatus = 'active';
        let interval = normalizeBillingInterval(session.metadata?.billingInterval);
        let periodEnd: string | null = null;

        if (subscriptionId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          status = normalizeSubscriptionStatus(subscription.status);
          interval = getSubscriptionInterval(subscription) || interval;
          periodEnd = getSubscriptionPeriodEndIso(subscription);
        }

        await applySubscriptionSnapshot({
          uid,
          customerId,
          subscriptionId,
          status,
          interval,
          currentPeriodEnd: periodEnd,
        });
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === 'string'
            ? subscription.customer
            : subscription.customer?.id || null;
        const uid =
          subscription.metadata?.firebaseUid ||
          (customerId ? await findUidByCustomerId(db, customerId) : null);

        if (!uid) {
          console.warn(`[Stripe Webhook] ${event.type} missing firebaseUid`);
          return { status: 200, body: { received: true, skipped: 'missing_uid' } };
        }

        const status =
          event.type === 'customer.subscription.deleted'
            ? 'canceled'
            : normalizeSubscriptionStatus(subscription.status);

        await applySubscriptionSnapshot({
          uid,
          customerId,
          subscriptionId: subscription.id,
          status,
          interval:
            getSubscriptionInterval(subscription) ||
            normalizeBillingInterval(subscription.metadata?.billingInterval),
          currentPeriodEnd: getSubscriptionPeriodEndIso(subscription),
        });
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id || null;
        const rawSub = invoice.parent?.subscription_details?.subscription;
        const subscriptionId =
          typeof rawSub === 'string' ? rawSub : rawSub?.id || null;
        const uid = customerId ? await findUidByCustomerId(db, customerId) : null;

        if (!uid) {
          return { status: 200, body: { received: true, skipped: 'missing_uid' } };
        }

        await applySubscriptionSnapshot({
          uid,
          customerId,
          subscriptionId,
          status: 'past_due',
          interval: null,
          currentPeriodEnd: null,
        });
        break;
      }

      default:
        break;
    }

    return { status: 200, body: { received: true } };
  } catch (error) {
    console.error(`[Stripe Webhook] Failed handling ${event.type}:`, error);
    return {
      status: 500,
      body: { error: 'Webhook handler failed to update subscription state.' },
    };
  }
}
