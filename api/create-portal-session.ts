import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCreatePortalSession } from '../server/stripeBilling.ts';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, unknown>) => void;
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

  const originHeader =
    typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

  const result = await handleCreatePortalSession({
    authorizationHeader: req.headers.authorization,
    originHeader,
  });

  res.status(result.status).json(result.body);
}
