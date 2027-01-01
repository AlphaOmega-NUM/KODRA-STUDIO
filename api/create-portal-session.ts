import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCreatePortalSession } from '../server/stripeBilling.js';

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
    const originHeader =
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

    const result = await handleCreatePortalSession({
      authorizationHeader: req.headers.authorization,
      originHeader,
    });

    sendJson(res, result.status, result.body);
  } catch (error) {
    console.error('[API create-portal-session] Unhandled error:', error);
    sendJson(res, 500, {
      error: 'Unable to open billing management right now. Please try again shortly.',
    });
  }
}
