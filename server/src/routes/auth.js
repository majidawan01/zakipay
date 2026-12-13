import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod/v4';
import { User } from '../models/index.js';
import { signToken, setTokenCookie, clearTokenCookie } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'ډېر هڅې شوې، لږ وروسته بیا هڅه وکړئ' },
  // Logs the address the limit was applied to (never the username or password). Behind a proxy
  // this shows whether TRUST_PROXY is right: it must be the visitor's address, not the proxy's.
  handler: (req, res, _next, options) => {
    console.warn(`[rate-limit] too many login attempts from ${req.ip}`);
    res.status(options.statusCode).json(options.message);
  },
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
}).strict();

router.post('/login', loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'د کارونکي نوم او پټنوم ولیکئ' });
  }

  const { username, password } = parsed.data;
  const genericError = { error: 'د کارونکي نوم یا پټنوم غلط دی' };

  const user = await User.findOne({ username }).select('+passwordHash');
  if (!user) return res.status(401).json(genericError);
  if (!user.active) return res.status(401).json({ error: 'ستاسو حساب غیر فعال شوی دی' });

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json(genericError);

  const token = signToken(user);
  setTokenCookie(res, token);

  res.json({
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      role: user.role,
      code: user.code,
    },
  });
});

router.post('/logout', (_req, res) => {
  clearTokenCookie(res);
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  const { requireAuth } = await import('../middleware/auth.js');
  requireAuth(req, res, () => {
    const u = req.user;
    res.json({
      user: {
        id: u._id,
        name: u.name,
        username: u.username,
        role: u.role,
        code: u.code,
      },
    });
  });
});

export default router;
