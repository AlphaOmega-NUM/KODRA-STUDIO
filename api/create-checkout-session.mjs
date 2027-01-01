import {
  handleCreateCheckoutSession,
  readJsonBody,
  sendJson,
} from './_billing.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const originHeader =
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

    const result = await handleCreateCheckoutSession({
      authorizationHeader: req.headers.authorization,
      originHeader,
      body,
    });

    sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('[API create-checkout-session] Unhandled error:', error);
    sendJson(res, 500, {
      error: 'Unable to start Stripe Checkout right now. Please try again shortly.',
    });
  }
}
