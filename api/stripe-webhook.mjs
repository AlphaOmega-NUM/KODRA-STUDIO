import {
  handleStripeWebhook,
  readRawBody,
  sendJson,
} from './_billing.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const result = await handleStripeWebhook({
      rawBody,
      signatureHeader: req.headers['stripe-signature'],
    });

    sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('[API stripe-webhook] Unhandled error:', error);
    sendJson(res, 500, { error: 'Webhook processing failed.' });
  }
}
