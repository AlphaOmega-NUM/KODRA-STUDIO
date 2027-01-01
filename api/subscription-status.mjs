import { handleGetSubscriptionStatus, sendJson } from './_billing.mjs';

function readCheckoutSessionId(reqUrl) {
  if (!reqUrl) return null;
  try {
    const parsed = new URL(reqUrl, 'https://kodra-studio-gamma.vercel.app');
    return parsed.searchParams.get('session_id');
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  try {
    const result = await handleGetSubscriptionStatus({
      authorizationHeader: req.headers.authorization,
      checkoutSessionId: readCheckoutSessionId(req.url),
    });

    sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('[API subscription-status] Unhandled error:', error);
    sendJson(res, 500, { error: 'Unable to check subscription status right now.' });
  }
}
