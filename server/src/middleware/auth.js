import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'test-secret';
const COOKIE_NAME = 'token';

export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), tv: user.tokenVersion },
    JWT_SECRET(),
    { expiresIn: '12h' },
  );
}

export function setTokenCookie(res, token) {
  const secure = process.env.COOKIE_SECURE === 'true';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearTokenCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', path: '/' });
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'ننوتل ته اړتیا ده' });

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET());
  } catch {
    return res.status(401).json({ error: 'ننوتل ته اړتیا ده' });
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.active || user.tokenVersion !== payload.tv) {
    clearTokenCookie(res);
    return res.status(401).json({ error: 'ستاسو غونډه ختمه شوه' });
  }

  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'د مدیر اجازه ته اړتیا ده' });
  }
  next();
}

export function checkOrigin(req, res, next) {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin) {
      const allowed = process.env.ALLOWED_ORIGINS?.split(',') || [];
      const host = req.get('host');
      // req.protocol is "https" behind Render only when TRUST_PROXY is on (X-Forwarded-Proto);
      // directly on the office PC it is "http".
      const expectedOrigin = `${req.protocol}://${host}`;
      if (origin !== expectedOrigin && !allowed.includes(origin)) {
        return res.status(403).json({ error: 'Origin not allowed' });
      }
    }
  }
  next();
}
