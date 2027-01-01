import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatSubscriptionStatusLabel,
  isProSubscriptionActive,
  mapStripeStatusToPlan,
  normalizeBillingInterval,
  parseCheckoutReturnParam,
  parseCheckoutSessionId,
  resolvePlanTierFromProfile,
  selectPrimarySubscription,
  stripCheckoutParamsFromUrl,
} from './billing.ts';

test('normalizeBillingInterval maps Stripe and app intervals accurately', () => {
  assert.equal(normalizeBillingInterval('monthly'), 'monthly');
  assert.equal(normalizeBillingInterval('annual'), 'annual');
  assert.equal(normalizeBillingInterval('month'), 'monthly');
  assert.equal(normalizeBillingInterval('year'), 'annual');
  assert.equal(normalizeBillingInterval('weekly'), null);
  assert.equal(normalizeBillingInterval(undefined), null);
});

test('isProSubscriptionActive grants access strictly to active and trialing states', () => {
  assert.equal(isProSubscriptionActive('active'), true);
  assert.equal(isProSubscriptionActive('trialing'), true);
  assert.equal(isProSubscriptionActive('past_due'), false);
  assert.equal(isProSubscriptionActive('canceled'), false);
  assert.equal(isProSubscriptionActive('unpaid'), false);
  assert.equal(isProSubscriptionActive('incomplete'), false);
  assert.equal(isProSubscriptionActive('incomplete_expired'), false);
  assert.equal(isProSubscriptionActive('paused'), false);
  assert.equal(isProSubscriptionActive('none'), false);
  assert.equal(isProSubscriptionActive(null), false);
});

test('resolvePlanTierFromProfile prevents unverified or inactive pro access', () => {
  assert.equal(resolvePlanTierFromProfile(null), 'free');
  assert.equal(resolvePlanTierFromProfile({ plan: 'free' }), 'free');
  assert.equal(resolvePlanTierFromProfile({ plan: 'pro' }), 'free');
  assert.equal(
    resolvePlanTierFromProfile({ plan: 'pro', subscriptionStatus: 'none' }),
    'free'
  );
  assert.equal(
    resolvePlanTierFromProfile({ plan: 'pro', subscriptionStatus: 'past_due' }),
    'free'
  );
  assert.equal(
    resolvePlanTierFromProfile({ plan: 'pro', subscriptionStatus: 'canceled' }),
    'free'
  );
  assert.equal(
    resolvePlanTierFromProfile({ plan: 'pro', subscriptionStatus: 'active' }),
    'pro'
  );
  assert.equal(
    resolvePlanTierFromProfile({ plan: 'pro', subscriptionStatus: 'trialing' }),
    'pro'
  );
});

test('mapStripeStatusToPlan aligns webhook plan state with subscription status', () => {
  assert.equal(mapStripeStatusToPlan('active'), 'pro');
  assert.equal(mapStripeStatusToPlan('trialing'), 'pro');
  assert.equal(mapStripeStatusToPlan('past_due'), 'free');
  assert.equal(mapStripeStatusToPlan('canceled'), 'free');
  assert.equal(mapStripeStatusToPlan('incomplete'), 'free');
});

test('selectPrimarySubscription prioritizes active and trialing over newer canceled records', () => {
  assert.equal(selectPrimarySubscription([]), null);

  const selected = selectPrimarySubscription([
    { id: 'sub_old_cancel', status: 'canceled', created: 900 },
    { id: 'sub_active', status: 'active', created: 200 },
    { id: 'sub_past_due', status: 'past_due', created: 800 },
  ]);
  assert.equal(selected?.id, 'sub_active');

  const newestCanceled = selectPrimarySubscription([
    { id: 'sub_c1', status: 'canceled', created: 100 },
    { id: 'sub_c2', status: 'canceled', created: 500 },
  ]);
  assert.equal(newestCanceled?.id, 'sub_c2');
});

test('checkout return URL helpers parse and strip query parameters cleanly', () => {
  assert.equal(parseCheckoutReturnParam('?checkout=success&session_id=cs_test_123'), 'success');
  assert.equal(parseCheckoutReturnParam('?checkout=cancel'), 'cancel');
  assert.equal(parseCheckoutReturnParam('?checkout=hacked'), null);
  assert.equal(parseCheckoutReturnParam(''), null);

  assert.equal(
    parseCheckoutSessionId('?checkout=success&session_id=cs_test_abc123'),
    'cs_test_abc123'
  );
  assert.equal(parseCheckoutSessionId('?session_id=invalid_id'), null);
  assert.equal(parseCheckoutSessionId(''), null);

  assert.equal(
    stripCheckoutParamsFromUrl('https://kodra-studio-gamma.vercel.app/?checkout=success&session_id=cs_123&tab=studio#pricing'),
    '/?tab=studio#pricing'
  );
});

test('formatSubscriptionStatusLabel returns plain-language labels', () => {
  assert.equal(formatSubscriptionStatusLabel('active'), 'Active');
  assert.equal(formatSubscriptionStatusLabel('trialing'), 'Trialing');
  assert.equal(formatSubscriptionStatusLabel('past_due'), 'Past due');
  assert.equal(formatSubscriptionStatusLabel('canceled'), 'Canceled');
  assert.equal(formatSubscriptionStatusLabel('unknown'), 'Free');
});
