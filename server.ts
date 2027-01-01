import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  handleCreateCheckoutSession,
  handleCreatePortalSession,
  handleGetSubscriptionStatus,
  handleStripeWebhook,
} from './server/stripeBilling.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Stripe webhook MUST receive raw body BEFORE express.json() parses it.
  app.post(
    '/api/stripe-webhook',
    express.raw({ type: 'application/json', limit: '2mb' }),
    async (req, res) => {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === 'string' ? req.body : '');
      const result = await handleStripeWebhook({
        rawBody,
        signatureHeader: req.headers['stripe-signature'],
      });
      res.status(result.status).json(result.body);
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/subscription-status', async (req, res) => {
    const rawSessionId =
      typeof req.query.session_id === 'string' ? req.query.session_id : null;
    const result = await handleGetSubscriptionStatus({
      authorizationHeader: req.headers.authorization,
      checkoutSessionId: rawSessionId,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.body);
  });

  app.post('/api/create-checkout-session', async (req, res) => {
    const originHeader =
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const result = await handleCreateCheckoutSession({
      authorizationHeader: req.headers.authorization,
      originHeader,
      body: req.body,
    });
    res.status(result.status).json(result.body);
  });

  app.post('/api/create-portal-session', async (req, res) => {
    const originHeader =
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const result = await handleCreatePortalSession({
      authorizationHeader: req.headers.authorization,
      originHeader,
    });
    res.status(result.status).json(result.body);
  });

  if (isProduction) {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KODRA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
