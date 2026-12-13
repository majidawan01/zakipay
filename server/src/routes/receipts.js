import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod/v4';
import { Receipt, Counter, AuditLog, User } from '../models/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { toMinor } from '../lib/money.js';
import { PROVINCES } from '../lib/provinces.js';

const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OID_RE = /^[0-9a-f]{24}$/i;

function isValidDate(str) {
  if (!DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const createReceiptSchema = z.object({
  receiptDate:     z.string().max(10).refine(isValidDate, 'invalid date'),
  sender:          z.object({
    name:  z.string().min(2).max(100),
    phone: z.string().min(1).max(30),
  }).strict(),
  receiver:        z.object({
    name:      z.string().min(2).max(100),
    phone:     z.string().min(1).max(30),
    tazkiraNo: z.string().max(50).optional(),
  }).strict(),
  province:        z.enum(PROVINCES),
  amount:          z.string().min(1).max(50),
  commission:      z.string().min(1).max(50),
  currency:        z.enum(['AFN', 'USD', 'PKR']),
  amountInWords:   z.string().min(1).max(500),
  clientRequestId: z.string().regex(UUID_RE, 'must be a UUID'),
  replacesReceiptId: z.string().regex(OID_RE, 'invalid receipt id').optional(),
}).strict();

async function runInTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

router.post('/', async (req, res) => {
  const parsed = createReceiptSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم معلومات', details: parsed.error.issues });
  }

  const data = parsed.data;
  const ownerId = req.user._id;

  const amountResult = toMinor(data.amount);
  if (!amountResult.ok) {
    return res.status(400).json({ error: `ناسم مقدار: ${amountResult.error}` });
  }

  const commissionResult = toMinor(data.commission, { allowZero: true });
  if (!commissionResult.ok) {
    return res.status(400).json({ error: `ناسم کمیشن: ${commissionResult.error}` });
  }

  let replacesReceiptId;
  if (data.replacesReceiptId) {
    const original = await Receipt.findOne({
      _id: data.replacesReceiptId,
      ownerId,
    });
    if (!original) {
      return res.status(404).json({ error: 'د اصلي رسید ونه موندل شو' });
    }
    if (original.status !== 'voided') {
      return res.status(400).json({ error: 'یوازې باطل شوي رسیدونه بیا صادر کیدلی شي' });
    }
    replacesReceiptId = original._id;
  }

  let result;
  try {
  result = await runInTransaction(async (session) => {
    const existing = await Receipt.findOne(
      { ownerId, clientRequestId: data.clientRequestId },
    ).session(session);

    if (existing) {
      return { receipt: existing, created: false };
    }

    const counter = await Counter.findOneAndUpdate(
      { _id: ownerId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after', session },
    );

    const receiptNo = `${req.user.code}-${String(counter.seq).padStart(6, '0')}`;

    const [receipt] = await Receipt.create([{
      ownerId,
      receiptNo,
      clientRequestId: data.clientRequestId,
      receiptDate: data.receiptDate,
      sender: data.sender,
      receiver: data.receiver,
      province: data.province,
      amountMinor: amountResult.value,
      currency: data.currency,
      commissionMinor: commissionResult.value,
      amountInWords: data.amountInWords,
      ...(replacesReceiptId ? { replacesReceiptId } : {}),
    }], { session });

    await AuditLog.create([{
      actorId: ownerId,
      action: 'receipt.create',
      receiptId: receipt._id,
      ...(replacesReceiptId ? { details: { replacesReceiptId } } : {}),
    }], { session });

    return { receipt, created: true };
  });
  } catch (err) {
    if (isDuplicateKeyError(err, 'replacesReceiptId')) {
      return res.status(409).json({ error: 'دا باطل رسید دمخه بیا صادر شوی دی' });
    }
    throw err;
  }

  res.status(result.created ? 201 : 200).json(result.receipt);
});

function isDuplicateKeyError(err, field) {
  return err.code === 11000 && err.keyPattern && err.keyPattern[field];
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskPhone(phone) {
  if (!phone || phone.length < 6) return '****';
  return phone.slice(0, 4) + '****' + phone.slice(-2);
}

function maskReceiptForList(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  obj.sender = { name: obj.sender.name, phone: maskPhone(obj.sender.phone) };
  obj.receiver = { name: obj.receiver.name, phone: maskPhone(obj.receiver.phone) };
  delete obj.receiver.tazkiraNo;
  return obj;
}

const listQuerySchema = z.object({
  page:     z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  q:        z.string().max(50).optional(),
  from:     z.string().refine((v) => isValidDate(v), 'invalid from date').optional(),
  to:       z.string().refine((v) => isValidDate(v), 'invalid to date').optional(),
  currency: z.enum(['AFN', 'USD', 'PKR']).optional(),
  status:   z.enum(['issued', 'voided']).optional(),
  userId:   z.string().regex(OID_RE, 'invalid userId').optional(),
}).strict();

router.get('/', async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم پارامترونه', details: parsed.error.issues });
  }

  const { page, pageSize, q, from, to, currency, status, userId } = parsed.data;
  const filter = {};

  if (req.user.role !== 'admin') {
    filter.ownerId = req.user._id;
  } else if (userId) {
    filter.ownerId = new mongoose.Types.ObjectId(userId);
  }

  if (q) {
    const escaped = escapeRegex(q);
    const re = new RegExp(escaped, 'i');
    filter.$or = [
      { receiptNo: re },
      { 'sender.name': re },
      { 'receiver.name': re },
      { 'sender.phone': re },
      { 'receiver.phone': re },
    ];
  }

  if (from || to) {
    const dateFilter = {};
    if (from) dateFilter.$gte = from;
    if (to) dateFilter.$lte = to;
    filter.receiptDate = mongoose.trusted(dateFilter);
  }

  if (currency) filter.currency = currency;
  if (status) filter.status = status;

  const [items, total] = await Promise.all([
    Receipt.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize),
    Receipt.countDocuments(filter),
  ]);

  res.json({
    items: items.map(maskReceiptForList),
    total,
    page,
    pageSize,
  });
});

router.get('/summary', async (req, res) => {
  const summaryQuerySchema = z.object({
    q:        z.string().max(50).optional(),
    from:     z.string().refine((v) => isValidDate(v), 'invalid from date').optional(),
    to:       z.string().refine((v) => isValidDate(v), 'invalid to date').optional(),
    currency: z.enum(['AFN', 'USD', 'PKR']).optional(),
    status:   z.enum(['issued', 'voided']).optional(),
    userId:   z.string().regex(OID_RE, 'invalid userId').optional(),
  }).strict();

  const parsed = summaryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم پارامترونه', details: parsed.error.issues });
  }

  const { q, from, to, currency, status, userId } = parsed.data;
  const match = {};

  if (status) {
    match.status = status;
  } else {
    match.status = { $ne: 'voided' };
  }

  if (req.user.role !== 'admin') {
    match.ownerId = req.user._id;
  } else if (userId) {
    match.ownerId = new mongoose.Types.ObjectId(userId);
  }

  if (q) {
    const escaped = escapeRegex(q);
    const re = new RegExp(escaped, 'i');
    match.$or = [
      { receiptNo: re },
      { 'sender.name': re },
      { 'receiver.name': re },
      { 'sender.phone': re },
      { 'receiver.phone': re },
    ];
  }

  if (from || to) {
    match.receiptDate = {};
    if (from) match.receiptDate.$gte = from;
    if (to) match.receiptDate.$lte = to;
  }

  if (currency) match.currency = currency;

  const pipeline = [
    { $match: match },
    {
      $group: {
        _id: '$currency',
        count: { $sum: 1 },
        totalAmount: { $sum: '$amountMinor' },
        totalCommission: { $sum: '$commissionMinor' },
      },
    },
  ];

  const results = await Receipt.aggregate(pipeline);

  const summary = results.map((r) => ({
    currency: r._id,
    count: r.count,
    totalAmount: r.totalAmount,
    totalCommission: r.totalCommission,
  }));

  res.json(summary);
});

router.get('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'ناسم ID' });
  }

  const query = { _id: req.params.id };
  if (req.user.role !== 'admin') {
    query.ownerId = req.user._id;
  }

  const receipt = await Receipt.findOne(query);
  if (!receipt) return res.status(404).json({ error: 'رسید ونه موندل شو' });

  const obj = receipt.toObject();

  // Show who voided it by display name only; never send the raw user id or other user data.
  delete obj.voidedBy;
  if (receipt.voidedBy) {
    const voider = await User.findById(receipt.voidedBy).select('name').lean();
    obj.voidedByName = voider?.name ?? null;
  }

  if (receipt.status === 'voided') {
    const replacement = await Receipt.findOne({ replacesReceiptId: receipt._id });
    if (replacement) {
      obj.replacedBy = { _id: replacement._id, receiptNo: replacement.receiptNo };
    }
  }

  if (receipt.replacesReceiptId) {
    const original = await Receipt.findById(receipt.replacesReceiptId);
    if (original) {
      obj.replaces = { _id: original._id, receiptNo: original.receiptNo };
    }
  }

  res.json(obj);
});

const voidSchema = z.object({
  reason: z.string().min(3).max(300),
}).strict();

router.post('/:id/void', requireAdmin, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'ناسم ID' });
  }

  const parsed = voidSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'ناسم معلومات', details: parsed.error.issues });
  }

  const result = await runInTransaction(async (session) => {
    const receipt = await Receipt.findById(req.params.id).session(session);
    if (!receipt) return { status: 404 };

    if (receipt.status === 'voided') return { status: 409 };

    receipt.status = 'voided';
    receipt.voidReason = parsed.data.reason;
    receipt.voidedAt = new Date();
    receipt.voidedBy = req.user._id;
    await receipt.save({ session });

    await AuditLog.create([{
      actorId: req.user._id,
      action: 'receipt.void',
      receiptId: receipt._id,
      details: { reason: parsed.data.reason },
    }], { session });

    return { status: 200, receipt };
  });

  if (result.status === 404) {
    return res.status(404).json({ error: 'رسید ونه موندل شو' });
  }
  if (result.status === 409) {
    return res.status(409).json({ error: 'دا رسید دمخه باطل شوی دی' });
  }

  res.json(result.receipt);
});

export default router;
