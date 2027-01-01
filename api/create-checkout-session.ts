import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCreateCheckoutSession } from '../server/stripeBilling.js';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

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

async function readJsonBody(req: VercelRequest): Promise<unknown> {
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
  const chunks: Buffer[] = [];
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

export default async function handler(
  req: VercelRequest,
  res: ServerResponse
): Promise<void> {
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
