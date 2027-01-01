import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleStripeWebhook } from '../server/stripeBilling.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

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

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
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
