import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Receipt, Counter, AuditLog } from '../src/models/index.js';
import { createTestUser, loginAs } from './helpers.js';
import './setup.js';

const app = createApp();

function validReceipt(overrides = {}) {
  return {
    receiptDate: '2026-06-15',
    sender: { name: 'احمد', phone: '0700111111' },
    receiver: { name: 'نعیم', phone: '0770222222', tazkiraNo: '1234567890' },
    province: 'کابل',
    amount: '1500.50',
    commission: '50',
    currency: 'AFN',
    amountInWords: 'یو زر پنځه سوه',
    clientRequestId: randomUUID(),
    ...overrides,
  };
}

describe('GET /api/receipts (list)', () => {
  let opA, cookieA;
  let opB, cookieB;
  let admin, adminCookie;

  beforeAll(async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});
    await AuditLog.deleteMany({});

    opA = await createTestUser({ username: 'hist_a', code: 'HA1', role: 'operator' });
    opB = await createTestUser({ username: 'hist_b', code: 'HB1', role: 'operator' });
    admin = await createTestUser({ username: 'hist_admin', code: 'HAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));
    ({ cookie: adminCookie } = await loginAs(app, admin));

    // Create receipts for operator A: 3 AFN, 2 USD
    for (let i = 0; i < 3; i++) {
      await request(app).post('/api/receipts').set('Cookie', cookieA)
        .send(validReceipt({ currency: 'AFN', receiptDate: `2026-06-${15 + i}` }));
    }
    for (let i = 0; i < 2; i++) {
      await request(app).post('/api/receipts').set('Cookie', cookieA)
        .send(validReceipt({ currency: 'USD', amount: '200', receiptDate: '2026-07-01' }));
    }

    // Create receipts for operator B: 2 AFN
    for (let i = 0; i < 2; i++) {
      await request(app).post('/api/receipts').set('Cookie', cookieB)
        .send(validReceipt({ currency: 'AFN' }));
    }
  });

  it('operator A sees only their own receipts', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(5);
    expect(res.body.total).toBe(5);
    for (const item of res.body.items) {
      expect(item.ownerId).toBe(opA._id.toString());
    }
  });

  it('operator B sees only their own receipts', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieB);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.total).toBe(2);
    for (const item of res.body.items) {
      expect(item.ownerId).toBe(opB._id.toString());
    }
  });

  it('operator passing userId still sees only their own', async () => {
    const res = await request(app)
      .get(`/api/receipts?userId=${opB._id}`)
      .set('Cookie', cookieA);
    // operator cannot use userId, should be rejected by strict schema or ignored
    // since strict() is on and userId is only valid for admin, operator gets 400
    // Actually, the schema allows userId but logic ignores it for operators
    // Let's check the actual behavior
    if (res.status === 200) {
      // userId was accepted but filtered to own
      for (const item of res.body.items) {
        expect(item.ownerId).toBe(opA._id.toString());
      }
    } else {
      expect(res.status).toBe(400);
    }
  });

  it('admin sees all receipts by default', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
  });

  it('admin can filter by userId', async () => {
    const res = await request(app)
      .get(`/api/receipts?userId=${opB._id}`)
      .set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    for (const item of res.body.items) {
      expect(item.ownerId).toBe(opB._id.toString());
    }
  });

  it('filters by currency', async () => {
    const res = await request(app)
      .get('/api/receipts?currency=USD')
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    for (const item of res.body.items) {
      expect(item.currency).toBe('USD');
    }
  });

  it('filters by date range', async () => {
    const res = await request(app)
      .get('/api/receipts?from=2026-06-16&to=2026-06-17')
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    for (const item of res.body.items) {
      expect(item.receiptDate >= '2026-06-16').toBe(true);
      expect(item.receiptDate <= '2026-06-17').toBe(true);
    }
  });

  it('search by sender name', async () => {
    const res = await request(app)
      .get(`/api/receipts?q=${encodeURIComponent('احمد')}`)
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
  });

  it('search by receiptNo', async () => {
    const res = await request(app)
      .get('/api/receipts?q=HA1-000001')
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
  });

  it('search with regex characters does not break or match everything', async () => {
    const res = await request(app)
      .get(`/api/receipts?q=${encodeURIComponent('.*(')}`)
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it('pagination works', async () => {
    const res = await request(app)
      .get('/api/receipts?pageSize=2&page=1')
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.total).toBe(5);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(2);

    const res2 = await request(app)
      .get('/api/receipts?pageSize=2&page=2')
      .set('Cookie', cookieA);
    expect(res2.body.items).toHaveLength(2);
    expect(res2.body.items[0]._id).not.toBe(res.body.items[0]._id);
  });

  it('caps pageSize at 50', async () => {
    const res = await request(app)
      .get('/api/receipts?pageSize=100')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('rejects pageSize of 0', async () => {
    const res = await request(app)
      .get('/api/receipts?pageSize=0')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('phones are masked in list responses', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    for (const item of res.body.items) {
      expect(item.sender.phone).toMatch(/\*{4}/);
      expect(item.receiver.phone).toMatch(/\*{4}/);
      expect(item.sender.phone).not.toBe('0700111111');
      expect(item.receiver.phone).not.toBe('0770222222');
    }
  });

  it('tazkira is absent in list responses', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    for (const item of res.body.items) {
      expect(item.receiver.tazkiraNo).toBeUndefined();
    }
  });

  it('invalid query parameters return 400', async () => {
    const res = await request(app)
      .get('/api/receipts?evil=true')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('bad date in from returns 400', async () => {
    const res = await request(app)
      .get('/api/receipts?from=not-a-date')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('bad currency returns 400', async () => {
    const res = await request(app)
      .get('/api/receipts?currency=EUR')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('sorted by createdAt descending', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    const dates = res.body.items.map((r) => new Date(r.createdAt).getTime());
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i]).toBeLessThanOrEqual(dates[i - 1]);
    }
  });
});

describe('GET /api/receipts/summary', () => {
  let opA, cookieA;
  let opB, cookieB;
  let admin, adminCookie;

  beforeAll(async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});
    await AuditLog.deleteMany({});

    opA = await createTestUser({ username: 'sum_a', code: 'SA1', role: 'operator' });
    opB = await createTestUser({ username: 'sum_b', code: 'SB1', role: 'operator' });
    admin = await createTestUser({ username: 'sum_admin', code: 'SAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));
    ({ cookie: adminCookie } = await loginAs(app, admin));

    // A: 2 AFN (1500.50 each), 1 USD (200)
    await request(app).post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt({ currency: 'AFN', amount: '1500.50', commission: '50' }));
    await request(app).post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt({ currency: 'AFN', amount: '1500.50', commission: '50' }));
    await request(app).post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt({ currency: 'USD', amount: '200', commission: '10' }));

    // B: 1 AFN (3000)
    await request(app).post('/api/receipts').set('Cookie', cookieB)
      .send(validReceipt({ currency: 'AFN', amount: '3000', commission: '100' }));
  });

  it('groups per currency for operator A', async () => {
    const res = await request(app).get('/api/receipts/summary').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    const afn = res.body.find((s) => s.currency === 'AFN');
    const usd = res.body.find((s) => s.currency === 'USD');
    expect(afn).toBeDefined();
    expect(afn.count).toBe(2);
    expect(afn.totalAmount).toBe(150050 * 2);
    expect(afn.totalCommission).toBe(5000 * 2);
    expect(usd).toBeDefined();
    expect(usd.count).toBe(1);
    expect(usd.totalAmount).toBe(20000);
    expect(usd.totalCommission).toBe(1000);
  });

  it('summary for operator A does not include B data', async () => {
    const res = await request(app).get('/api/receipts/summary').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    const afn = res.body.find((s) => s.currency === 'AFN');
    expect(afn.totalAmount).toBe(150050 * 2);
  });

  it('summary for operator B shows only their data', async () => {
    const res = await request(app).get('/api/receipts/summary').set('Cookie', cookieB);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].currency).toBe('AFN');
    expect(res.body[0].totalAmount).toBe(300000);
  });

  it('admin sees all users combined', async () => {
    const res = await request(app).get('/api/receipts/summary').set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    const afn = res.body.find((s) => s.currency === 'AFN');
    expect(afn.count).toBe(3);
    expect(afn.totalAmount).toBe(150050 * 2 + 300000);
  });

  it('admin can filter by userId', async () => {
    const res = await request(app)
      .get(`/api/receipts/summary?userId=${opA._id}`)
      .set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    const afn = res.body.find((s) => s.currency === 'AFN');
    expect(afn.totalAmount).toBe(150050 * 2);
  });

  it('excludes voided receipts', async () => {
    // Void one of A's AFN receipts directly in DB
    const r = await Receipt.findOne({ ownerId: opA._id, currency: 'AFN' });
    r.status = 'voided';
    r.voidReason = 'test';
    r.voidedAt = new Date();
    r.voidedBy = admin._id;
    await r.save();

    const res = await request(app).get('/api/receipts/summary').set('Cookie', cookieA);
    const afn = res.body.find((s) => s.currency === 'AFN');
    expect(afn.count).toBe(1);
    expect(afn.totalAmount).toBe(150050);

    // Restore it
    r.status = 'issued';
    r.voidReason = undefined;
    r.voidedAt = undefined;
    r.voidedBy = undefined;
    await r.save();
  });

  it('never mixes currencies', async () => {
    const res = await request(app).get('/api/receipts/summary').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    const currencies = res.body.map((s) => s.currency);
    expect(new Set(currencies).size).toBe(currencies.length);
    for (const s of res.body) {
      expect(['AFN', 'USD', 'PKR']).toContain(s.currency);
    }
  });

  it('invalid query parameters return 400', async () => {
    const res = await request(app)
      .get('/api/receipts/summary?evil=true')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('summary matches list totals', async () => {
    const listRes = await request(app).get('/api/receipts').set('Cookie', cookieA);
    const summaryRes = await request(app).get('/api/receipts/summary').set('Cookie', cookieA);

    for (const s of summaryRes.body) {
      const listItems = listRes.body.items.filter(
        (r) => r.currency === s.currency && r.status !== 'voided'
      );
      expect(s.count).toBe(listItems.length);
      const listTotal = listItems.reduce((sum, r) => sum + r.amountMinor, 0);
      expect(s.totalAmount).toBe(listTotal);
    }
  });
});

describe('GET /api/receipts/:id access control (cross-operator)', () => {
  let opA, cookieA;
  let opB, cookieB;
  let receiptA, receiptB;

  beforeAll(async () => {
    opA = await createTestUser({ username: 'xo_a', code: 'XA1', role: 'operator' });
    opB = await createTestUser({ username: 'xo_b', code: 'XB1', role: 'operator' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));

    const resA = await request(app).post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt());
    receiptA = resA.body;

    const resB = await request(app).post('/api/receipts').set('Cookie', cookieB)
      .send(validReceipt());
    receiptB = resB.body;
  });

  it('operator A cannot open operator B receipt', async () => {
    const res = await request(app)
      .get(`/api/receipts/${receiptB._id}`)
      .set('Cookie', cookieA);
    expect(res.status).toBe(404);
  });

  it('operator B cannot open operator A receipt', async () => {
    const res = await request(app)
      .get(`/api/receipts/${receiptA._id}`)
      .set('Cookie', cookieB);
    expect(res.status).toBe(404);
  });

  it('operator A list does not contain B receipts', async () => {
    const res = await request(app).get('/api/receipts').set('Cookie', cookieA);
    const ids = res.body.items.map((r) => r._id);
    expect(ids).not.toContain(receiptB._id);
  });
});
