import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGetSubscriptionStatus } from '../server/stripeBilling.ts';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, unknown>) => void;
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
  res: VercelResponse
): Promise<void> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const result = await handleGetSubscriptionStatus({
    authorizationHeader: req.headers.authorization,
    checkoutSessionId: readCheckoutSessionId(req.url),
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
