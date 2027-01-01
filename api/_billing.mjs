import crypto from 'node:crypto';
import Stripe from 'stripe';

const DEFAULT_FIREBASE_PROJECT_ID = 'inductive-root-b3zd3';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const ALLOWED_APP_ORIGIN_PATTERNS = [
  /^https:\/\/kodra-studio-gamma\.vercel\.app$/,
  /^https:\/\/[a-z0-9-]+-[a-z0-9]+\.[a-z0-9-]+\.run\.app$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

const VALID_SUBSCRIPTION_STATUSES = new Set([
  'none',
  'active',
  'trialing',
  'past_due',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'unpaid',
  'paused',
]);

let cachedStripe = null;
let cachedStripeKey = null;
let cachedCerts = null;
let cachedCertsExpiresAt = 0;

function getFirebaseProjectId() {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim() ||
    DEFAULT_FIREBASE_PROJECT_ID
  );
}

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (!secretKey) {
    throw new Error('STRIPE_NOT_CONFIGURED');
  }
  if (/^pk_(test|live)_/.test(secretKey)) {
    throw new Error('STRIPE_KEY_IS_PUBLISHABLE');
  }
  if (cachedStripe && cachedStripeKey === secretKey) {
    return cachedStripe;
  }
  cachedStripe = new Stripe(secretKey);
  cachedStripeKey = secretKey;
  return cachedStripe;
}

function getPriceIdForInterval(interval) {
  const envName =
    interval === 'annual' ? 'STRIPE_PRICE_ANNUAL_ID' : 'STRIPE_PRICE_MONTHLY_ID';
  const raw =
    interval === 'annual'
      ? process.env.STRIPE_PRICE_ANNUAL_ID?.trim()
      : process.env.STRIPE_PRICE_MONTHLY_ID?.trim();
  if (!raw) {
    throw new Error(`STRIPE_PRICE_MISSING_${interval.toUpperCase()}`);
  }
  if (raw.startsWith('prod_')) {
    throw new Error(`STRIPE_PRICE_IS_PRODUCT:${envName}`);
  }
  return raw;
}

function normalizeBillingInterval(value) {
  if (value === 'month' || value === 'monthly') return 'monthly';
  if (value === 'year' || value === 'annual') return 'annual';
  return null;
}

function normalizeSubscriptionStatus(value) {
  if (typeof value !== 'string') return 'none';
  const lowered = value.trim().toLowerCase();
  return VALID_SUBSCRIPTION_STATUSES.has(lowered) ? lowered : 'none';
}

function isProSubscriptionActive(status) {
  return status === 'active' || status === 'trialing';
}

function mapStripeStatusToPlan(status) {
  return isProSubscriptionActive(status) ? 'pro' : 'free';
}

function selectPrimarySubscription(subscriptions) {
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) return null;
  const priority = (status) => {
    switch (status) {
      case 'active':
        return 0;
      case 'trialing':
        return 1;
      case 'past_due':
        return 2;
      case 'unpaid':
        return 3;
      case 'incomplete':
        return 4;
      case 'paused':
        return 5;
      case 'canceled':
        return 6;
      case 'incomplete_expired':
        return 7;
      default:
        return 8;
    }
  };
  return [...subscriptions].sort((a, b) => {
    const pDiff = priority(a.status) - priority(b.status);
    if (pDiff !== 0) return pDiff;
    return (b.created || 0) - (a.created || 0);
  })[0];
}

function resolveSafeAppUrl(requestOriginHeader) {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && !envUrl.includes('MY_APP_URL')) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated request origin or default URL.
    }
  }
  if (requestOriginHeader) {
    const cleaned = requestOriginHeader.trim().replace(/\/+$/, '');
    if (ALLOWED_APP_ORIGIN_PATTERNS.some((re) => re.test(cleaned))) {
      return cleaned;
    }
  }
  return 'https://kodra-studio-gamma.vercel.app';
}

function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader) return null;
  const raw = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  return token.length > 20 ? token : null;
}

function decodeBase64UrlToBuffer(input) {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64');
}

function parseMaxAgeSeconds(cacheControlHeader) {
  if (!cacheControlHeader) return 300;
  const match = /max-age=(\d+)/i.exec(cacheControlHeader);
  if (!match) return 300;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 300;
}

async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase public certificates (HTTP ${response.status}).`);
  }
  const certs = await response.json();
  if (!certs || typeof certs !== 'object') {
    throw new Error('Invalid Firebase public certificates payload.');
  }
  const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
  cachedCerts = certs;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

/**
 * Cryptographically verifies a Firebase ID token (RS256) using Google's public
 * X.509 certificates and Node's built-in node:crypto module — zero IAM and zero
 * firebase-admin bundle overhead required.
 * @param {string} token
 * @param {{ projectId?: string, certsMap?: Record<string, string> | null, nowSec?: number }} [options]
 * @returns {Promise<Record<string, any>>}
 */
export async function verifyFirebaseIdToken(
  token,
  {
    projectId = getFirebaseProjectId(),
    certsMap = null,
    nowSec = Math.floor(Date.now() / 1000),
  } = {}
) {
  if (typeof token !== 'string' || !token) {
    throw new Error('Missing ID token.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64UrlToBuffer(headerB64).toString('utf8'));
    payload = JSON.parse(decodeBase64UrlToBuffer(payloadB64).toString('utf8'));
  } catch {
    throw new Error('Unable to parse ID token JSON.');
  }

  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Invalid ID token header.');
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (
    !payload ||
    payload.aud !== projectId ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 60 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 60)
  ) {
    throw new Error('Invalid or expired ID token claims.');
  }

  let certPem;
  if (certsMap) {
    certPem = certsMap[header.kid];
  } else {
    let certs = await fetchGooglePublicCerts(false);
    certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs[header.kid];
    }
  }

  if (typeof certPem !== 'string' || !certPem.includes('BEGIN')) {
    throw new Error('Matching signing certificate not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64UrlToBuffer(signatureB64);

  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid ID token signature.');
  }

  return payload;
}

async function verifyCaller(authorizationHeader) {
  const token = extractBearerToken(authorizationHeader);
  if (!token) return null;
  const decoded = await verifyFirebaseIdToken(token);
  const uid = decoded.user_id || decoded.sub;
  const email = typeof decoded.email === 'string' ? decoded.email : '';
  if (!uid || !email) return null;
  return {
    uid,
    email,
    emailVerified: Boolean(decoded.email_verified),
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
  };
}

function getSubscriptionPeriodEndIso(subscription) {
  const itemEnd = subscription?.items?.data?.[0]?.current_period_end;
  if (typeof itemEnd === 'number' && Number.isFinite(itemEnd)) {
    return new Date(itemEnd * 1000).toISOString();
  }
  return null;
}

function getSubscriptionInterval(subscription) {
  const recurringInterval = subscription?.items?.data?.[0]?.price?.recurring?.interval;
  return (
    normalizeBillingInterval(recurringInterval) ||
    normalizeBillingInterval(subscription?.metadata?.billingInterval)
  );
}

function doesSubscriptionBelongToCaller(subscription, caller) {
  const ownerUid = subscription?.metadata?.firebaseUid;
  if (ownerUid) {
    return ownerUid === caller.uid;
  }
  return caller.emailVerified;
}

function freeBillingProfile(customerId = null) {
  return {
    plan: 'free',
    subscriptionStatus: 'none',
    billingInterval: null,
    stripeCustomerId: customerId,
    stripeSubscriptionId: null,
    currentPeriodEnd: null,
  };
}

async function findCustomerIdForCaller(stripe, caller) {
  if (!caller.emailVerified) {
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

async function resolveBillingProfileFromStripe(stripe, caller, checkoutSessionId) {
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
          const status = normalizeSubscriptionStatus(expandedSub.status);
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

function sanitizeStripeMessage(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/(sk|rk|pk|whsec)_[a-zA-Z0-9_]+/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

function mapStripeErrorResult(error, context) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'STRIPE_NOT_CONFIGURED') {
    return {
      status: 503,
      body: {
        error:
          'Stripe billing is not configured yet. Add STRIPE_SECRET_KEY in Vercel Production environment variables and redeploy.',
      },
    };
  }
  if (message === 'STRIPE_KEY_IS_PUBLISHABLE') {
    return {
      status: 500,
      body: {
        error:
          'STRIPE_SECRET_KEY is using a Publishable Key (pk_...). Replace it with your Secret Key (sk_test_... or sk_live_...) and redeploy.',
      },
    };
  }
  if (message.startsWith('STRIPE_PRICE_MISSING_')) {
    return {
      status: 503,
      body: {
        error:
          'Stripe price IDs are not configured yet. Add STRIPE_PRICE_MONTHLY_ID and STRIPE_PRICE_ANNUAL_ID in Vercel Production environment variables.',
      },
    };
  }
  if (message.startsWith('STRIPE_PRICE_IS_PRODUCT:')) {
    const envName = message.split(':')[1] || 'STRIPE_PRICE_*_ID';
    return {
      status: 500,
      body: {
        error: `${envName} contains a Product ID (prod_...) instead of a Price ID (price_...). Copy the recurring Price ID from Stripe → Products.`,
      },
    };
  }
  if (error?.type === 'StripeAuthenticationError') {
    console.error(`[Stripe Billing] ${context} auth error:`, sanitizeStripeMessage(error.message));
    return {
      status: 500,
      body: {
        error:
          'Stripe secret key was rejected. Check STRIPE_SECRET_KEY in Vercel Production environment variables (no extra spaces or quotes) and redeploy.',
      },
    };
  }
  if (error?.type === 'StripePermissionError') {
    console.error(`[Stripe Billing] ${context} permission error:`, sanitizeStripeMessage(error.message));
    return {
      status: 500,
      body: {
        error:
          'Your Stripe API key lacks permission for this action. Use a standard Secret Key (sk_test_...) or enable Customers, Subscriptions, and Checkout permissions.',
      },
    };
  }
  if (error?.type === 'StripeInvalidRequestError') {
    const safeMsg = sanitizeStripeMessage(error.message);
    console.error(`[Stripe Billing] ${context} invalid request:`, safeMsg);
    if (/no such price/i.test(safeMsg)) {
      return {
        status: 500,
        body: {
          error:
            'Configured Stripe Price ID was not found. Make sure STRIPE_PRICE_MONTHLY_ID and STRIPE_PRICE_ANNUAL_ID start with price_ and match your Test/Live mode.',
        },
      };
    }
    if (/recurring/i.test(safeMsg)) {
      return {
        status: 500,
        body: {
          error:
            'The configured Stripe Price is not a recurring subscription price. Select a Monthly/Yearly recurring Price ID in Stripe.',
        },
      };
    }
    if (/invalid url|success_url|cancel_url|return_url/i.test(safeMsg)) {
      return {
        status: 500,
        body: {
          error:
            'APP_URL in Vercel is invalid. Set APP_URL to https://kodra-studio-gamma.vercel.app (without extra paths or spaces) and redeploy.',
        },
      };
    }
    return {
      status: 500,
      body: {
        error: safeMsg
          ? `Stripe rejected the request: ${safeMsg}`
          : 'Stripe rejected the billing request. Check your Stripe settings and Price IDs.',
      },
    };
  }
  if (error?.type === 'StripeConnectionError') {
    console.error(`[Stripe Billing] ${context} connection error:`, sanitizeStripeMessage(error.message));
    return {
      status: 502,
      body: {
        error: 'Could not reach Stripe right now. Please try again in a moment.',
      },
    };
  }
  const safeCode = typeof error?.code === 'string' ? error.code : '';
  const safeType = typeof error?.type === 'string' ? error.type : '';
  const detail = [safeType, safeCode].filter(Boolean).join(' · ');
  console.error(`[Stripe Billing] ${context}:`, sanitizeStripeMessage(error?.message || String(error)));
  return {
    status: 500,
    body: {
      error: detail
        ? `Unable to communicate with billing right now (${detail}).`
        : 'Unable to communicate with billing right now. Please try again shortly.',
    },
  };
}

export function sendJson(res, status, data) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

export async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

export async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function handleGetSubscriptionStatus({
  authorizationHeader,
  checkoutSessionId,
}) {
  let caller = null;
  try {
    caller = await verifyCaller(authorizationHeader);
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
      checkoutSessionId
    );
    return { status: 200, body: { profile } };
  } catch (error) {
    if (error instanceof Error && error.message === 'STRIPE_NOT_CONFIGURED') {
      return {
        status: 200,
        body: { profile: freeBillingProfile(null), configured: false },
      };
    }
    return mapStripeErrorResult(error, 'subscription-status');
  }
}

export async function handleCreateCheckoutSession({
  authorizationHeader,
  originHeader,
  body,
}) {
  let caller = null;
  try {
    caller = await verifyCaller(authorizationHeader);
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
    typeof body === 'object' && body !== null ? body.interval : undefined;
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
    const appUrl = resolveSafeAppUrl(originHeader);

    const existingCustomerId = await findCustomerIdForCaller(stripe, caller);
    if (existingCustomerId) {
      const existingSubs = await stripe.subscriptions.list({
        customer: existingCustomerId,
        status: 'all',
        limit: 10,
      });
      const alreadyActive = existingSubs.data.some(
        (sub) =>
          doesSubscriptionBelongToCaller(sub, caller) &&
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

    const sessionParams = {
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

export async function handleCreatePortalSession({
  authorizationHeader,
  originHeader,
}) {
  let caller = null;
  try {
    caller = await verifyCaller(authorizationHeader);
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
    const appUrl = resolveSafeAppUrl(originHeader);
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

export async function handleStripeWebhook({ rawBody, signatureHeader }) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  if (!webhookSecret) {
    return {
      status: 503,
      body: { error: 'STRIPE_WEBHOOK_SECRET is not configured on the server.' },
    };
  }

  const signature = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader;
  if (!signature) {
    return { status: 400, body: { error: 'Missing stripe-signature header.' } };
  }

  let event;
  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error('[Stripe Webhook] Signature verification failed:', error);
    return { status: 400, body: { error: 'Invalid webhook signature.' } };
  }

  return {
    status: 200,
    body: {
      received: true,
      eventType: event.type,
      mode: 'stripe-direct',
    },
  };
}
