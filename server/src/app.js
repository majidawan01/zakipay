import path from 'path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { checkOrigin } from './middleware/auth.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import receiptsRouter from './routes/receipts.js';

// clientDist: folder of the built React app (client/dist). When given, the same
// process serves the app and the API on one port (production / office PC).
// trustProxy: false (office PC, direct) or the number of proxies in front (Render: 1). With it,
//   req.ip is the real client address (login rate limit) and req.protocol is https
//   (same-origin check), read from X-Forwarded-For / X-Forwarded-Proto set by the proxy.
// demoMode: shows the "DEMO ONLY" banner in the client (via GET /api/meta).
export function createApp({ clientDist, trustProxy = false, demoMode = false } = {}) {
  const app = express();
  app.set('trust proxy', trustProxy);

  // The office PC serves plain http on the local network: no HSTS and no
  // upgrade-insecure-requests, or browsers would try https and fail.
  app.use(helmet({
    hsts: false,
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'upgrade-insecure-requests': null,
      },
    },
  }));

  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());
  app.use(checkOrigin);

  app.use('/api/health', healthRouter);
  // Public, no login: what the client needs to know before anyone logs in.
  app.get('/api/meta', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ demo: demoMode });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/receipts', receiptsRouter);

  // Unknown API paths always get JSON, never the React page.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (clientDist) {
    const indexHtml = path.join(clientDist, 'index.html');

    // Built files have a content hash in their names, so they can be cached for long.
    app.use('/assets', express.static(path.join(clientDist, 'assets'), {
      immutable: true,
      maxAge: '365d',
      fallthrough: false,
    }));
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));

    // Single-page app: every other GET shows index.html and React Router picks the page.
    app.get('/{*splat}', (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  // JSON errors. Never log request bodies: they hold names, phones and tazkira numbers.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(`[error] ${req.method} ${req.path}: ${err.message}`);
    if (res.headersSent) return;
    res.status(status).json({ error: status === 500 ? 'Server error' : (status === 404 ? 'Not found' : 'Bad request') });
  });

  return app;
}
