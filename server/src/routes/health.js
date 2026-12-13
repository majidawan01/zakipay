import { Router } from 'express';
import { isConnected } from '../db.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbOk = isConnected();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'unavailable',
    db: dbOk ? 'connected' : 'disconnected',
  });
});

export default router;
