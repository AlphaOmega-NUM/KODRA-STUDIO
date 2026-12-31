import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleStripeWebhook } from '../server/stripeBilling.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, unknown>) => void;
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
  res: VercelResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const rawBody = await readRawBody(req);
  const result = await handleStripeWebhook({
    rawBody,
    signatureHeader: req.headers['stripe-signature'],
  });

  res.status(result.status).json(result.body);
}
