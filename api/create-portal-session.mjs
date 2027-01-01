import { handleCreatePortalSession, sendJson } from './_billing.mjs';

export default async function handler(req, res) {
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
