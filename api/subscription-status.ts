import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGetSubscriptionStatus } from '../server/stripeBilling.js';

function sendJson(
  res: ServerResponse,
  status: number,
  data: Record<string, unknown>
): void {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readCheckoutSessionId(reqUrl?: string): string | null {
  if (!reqUrl) return null;
  try {
    const parsed = new URL(reqUrl, 'https://kodra-studio-gamma.vercel.app');
    return parsed.searchParams.get('session_id');
  } catch {
    return null;
  }
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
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
