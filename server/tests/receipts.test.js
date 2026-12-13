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
    receiver: { name: 'نعیم', phone: '0770222222', tazkiraNo: '1234567' },
    province: 'کابل',
    amount: '1500.50',
    commission: '50',
    currency: 'AFN',
    amountInWords: 'یو زر پنځه سوه افغانۍ او پنځوس پیسې',
    clientRequestId: randomUUID(),
    ...overrides,
  };
}

describe('POST /api/receipts', () => {
  let opA, cookieA;
  let opB, cookieB;
  let admin, adminCookie;

  beforeAll(async () => {
    opA = await createTestUser({ username: 'rcpt_a', code: 'AAA', role: 'operator' });
    opB = await createTestUser({ username: 'rcpt_b', code: 'BBB', role: 'operator' });
    admin = await createTestUser({ username: 'rcpt_admin', code: 'RAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));
    ({ cookie: adminCookie } = await loginAs(app, admin));
    await Receipt.deleteMany({});
    await Counter.deleteMany({});
    await AuditLog.deleteMany({});
  });

  it('valid create returns 201 and stores integers', async () => {
    const body = validReceipt();
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(body);
    expect(res.status).toBe(201);
    expect(res.body.receiptNo).toBe('AAA-000001');
    expect(res.body.amountMinor).toBe(150050);
    expect(res.body.commissionMinor).toBe(5000);
    expect(res.body.ownerId).toBe(opA._id.toString());
    expect(res.body.status).toBe('issued');
  });

  it('same request twice saves one receipt and returns same receiptNo', async () => {
    const crid = randomUUID();
    const body = validReceipt({ clientRequestId: crid });
    const r1 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(body);
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(body);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(200);
    expect(r2.body.receiptNo).toBe(r1.body.receiptNo);
    expect(r2.body._id).toBe(r1.body._id);

    const count = await Receipt.countDocuments({ clientRequestId: crid });
    expect(count).toBe(1);
  });

  it('10 identical requests in parallel save one receipt', async () => {
    const crid = randomUUID();
    const body = validReceipt({ clientRequestId: crid });
    const promises = Array.from({ length: 10 }, () =>
      request(app).post('/api/receipts').set('Cookie', cookieA).send(body)
    );
    const results = await Promise.all(promises);

    const created = results.filter((r) => r.status === 201);
    const returned = results.filter((r) => r.status === 200);
    expect(created.length).toBe(1);
    expect(returned.length).toBe(9);

    const receiptNos = new Set(results.map((r) => r.body.receiptNo));
    expect(receiptNos.size).toBe(1);

    const count = await Receipt.countDocuments({ clientRequestId: crid });
    expect(count).toBe(1);
  });

  it('20 different requests give 20 sequential receipt numbers with no gaps', async () => {
    // Reset counter and receipts for operator B
    await Counter.deleteOne({ _id: opB._id });
    await Receipt.deleteMany({ ownerId: opB._id });

    const promises = Array.from({ length: 20 }, () => {
      const body = validReceipt({ clientRequestId: randomUUID() });
      return request(app).post('/api/receipts').set('Cookie', cookieB).send(body);
    });
    const results = await Promise.all(promises);

    expect(results.every((r) => r.status === 201)).toBe(true);

    const nums = results.map((r) => {
      const n = parseInt(r.body.receiptNo.split('-')[1], 10);
      return n;
    }).sort((a, b) => a - b);

    expect(nums).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('two different users each get their own sequence', async () => {
    // Both already have receipts from above. Create a new one for each.
    const resA = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());
    const resB = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieB)
      .send(validReceipt());

    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
    expect(resA.body.receiptNo).toMatch(/^AAA-/);
    expect(resB.body.receiptNo).toMatch(/^BBB-/);
  });

  it('rejects unknown fields', async () => {
    const body = { ...validReceipt(), evil: 'inject' };
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('rejects bad dates', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ receiptDate: '2026-13-01' }));
    expect(res.status).toBe(400);
  });

  it('rejects bad amounts', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ amount: 'abc' }));
    expect(res.status).toBe(400);
  });

  it('rejects amount of zero', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ amount: '0' }));
    expect(res.status).toBe(400);
  });

  it('rejects bad currency', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ currency: 'EUR' }));
    expect(res.status).toBe(400);
  });

  it('rejects bad province', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ province: 'Mars' }));
    expect(res.status).toBe(400);
  });

  it('browser-supplied ownerId/receiptNo/status are not accepted', async () => {
    const body = {
      ...validReceipt(),
      ownerId: '000000000000000000000000',
      receiptNo: 'FAKE-999999',
      status: 'voided',
    };
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(body);
    // strict schema rejects unknown fields
    expect(res.status).toBe(400);
  });

  it('a failed insert does not burn a number', async () => {
    // Get the current counter for opA
    const before = await Counter.findById(opA._id);
    const seqBefore = before?.seq ?? 0;

    // Send invalid data (bad date) - should fail before touching counter
    await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ receiptDate: 'not-a-date' }));

    const after = await Counter.findById(opA._id);
    const seqAfter = after?.seq ?? 0;
    expect(seqAfter).toBe(seqBefore);
  });
});

describe('GET /api/receipts/:id', () => {
  let opA, cookieA;
  let opB, cookieB;
  let admin, adminCookie;
  let receiptA;

  beforeAll(async () => {
    opA = await createTestUser({ username: 'get_a', code: 'GA1', role: 'operator' });
    opB = await createTestUser({ username: 'get_b', code: 'GB1', role: 'operator' });
    admin = await createTestUser({ username: 'get_admin', code: 'GAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));
    ({ cookie: adminCookie } = await loginAs(app, admin));

    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());
    receiptA = res.body;
  });

  it('owner can read their own receipt', async () => {
    const res = await request(app)
      .get(`/api/receipts/${receiptA._id}`)
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.receiptNo).toBe(receiptA.receiptNo);
  });

  it('operator B gets 404 on operator A receipt', async () => {
    const res = await request(app)
      .get(`/api/receipts/${receiptA._id}`)
      .set('Cookie', cookieB);
    expect(res.status).toBe(404);
  });

  it('admin can read any receipt', async () => {
    const res = await request(app)
      .get(`/api/receipts/${receiptA._id}`)
      .set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.receiptNo).toBe(receiptA.receiptNo);
  });

  it('invalid id format returns 400', async () => {
    const res = await request(app)
      .get('/api/receipts/not-an-id')
      .set('Cookie', cookieA);
    expect(res.status).toBe(400);
  });

  it('nonexistent id returns 404', async () => {
    const res = await request(app)
      .get('/api/receipts/000000000000000000000000')
      .set('Cookie', cookieA);
    expect(res.status).toBe(404);
  });
});
