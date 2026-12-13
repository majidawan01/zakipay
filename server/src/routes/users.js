import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod/v4';
import { User } from '../models/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const SALT_ROUNDS = 12;

const createUserSchema = z.object({
  name:     z.string().min(2).max(100),
  username: z.string().min(2).max(50),
  password: z.string().min(6).max(128),
  role:     z.enum(['admin', 'operator']),
  code:     z.string().min(1).max(10),
}).strict();

const patchUserSchema = z.object({
  name:     z.string().min(2).max(100).optional(),
  active:   z.boolean().optional(),
  password: z.string().min(6).max(128).optional(),
}).strict();

function sanitizeUser(u) {
  const obj = u.toObject ? u.toObject() : { ...u };
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
}

router.get('/', async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json(users.map(sanitizeUser));
});

router.post('/', async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم معلومات', details: parsed.error.issues });
  }

  const { name, username, password, role, code } = parsed.data;

  const existing = await User.findOne({
    $or: [{ username }, { code }],
  });
  if (existing) {
    const field = existing.username === username.toLowerCase() ? 'کارونکي نوم' : 'کوډ';
    return res.status(409).json({ error: `${field} مخکې کارول شوی دی` });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name, username, passwordHash, role, code });
  res.status(201).json(sanitizeUser(user));
});

router.patch('/:id', async (req, res) => {
  const parsed = patchUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم معلومات', details: parsed.error.issues });
  }

  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ error: 'کارونکی ونه موندل شو' });

  const isSelf = req.user._id.toString() === target._id.toString();
  const { name, active, password } = parsed.data;

  if (isSelf && active === false) {
    return res.status(400).json({ error: 'تاسو نشئ کولی خپل حساب غیر فعال کړئ' });
  }

  if (name !== undefined) target.name = name;

  let versionBumped = false;
  if (active !== undefined) {
    target.active = active;
    if (!active) {
      target.tokenVersion += 1;
      versionBumped = true;
    }
  }
  if (password !== undefined) {
    target.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    target.tokenVersion += 1;
    versionBumped = true;
  }

  await target.save();
  res.json(sanitizeUser(target));
});

export default router;
