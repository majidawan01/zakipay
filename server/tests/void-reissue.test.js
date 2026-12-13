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

describe('POST /api/receipts/:id/void', () => {
  let opA, cookieA;
  let admin, adminCookie;
  let receipt;

  beforeAll(async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});
    await AuditLog.deleteMany({});

    opA = await createTestUser({ username: 'void_a', code: 'VA1', role: 'operator' });
    admin = await createTestUser({ username: 'void_admin', code: 'VAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: adminCookie } = await loginAs(app, admin));

    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());
    receipt = res.body;
  });

  it('operator gets 403 on void', async () => {
    const res = await request(app)
      .post(`/api/receipts/${receipt._id}/void`)
      .set('Cookie', cookieA)
      .send({ reason: 'تېروتنه' });
    expect(res.status).toBe(403);
  });

  it('admin can void an issued receipt', async () => {
    const res = await request(app)
      .post(`/api/receipts/${receipt._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'مقدار غلط ولیکل شو' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('voided');
    expect(res.body.voidReason).toBe('مقدار غلط ولیکل شو');
    expect(res.body.voidedAt).toBeDefined();
    expect(res.body.voidedBy).toBe(admin._id.toString());
  });

  it('voiding twice returns 409', async () => {
    const res = await request(app)
      .post(`/api/receipts/${receipt._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'بیا هڅه' });
    expect(res.status).toBe(409);
  });

  it('reason is required', async () => {
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const res = await request(app)
      .post(`/api/receipts/${r2.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({});
    expect(res.status).toBe(400);
  });

  it('reason must be at least 3 chars', async () => {
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const res = await request(app)
      .post(`/api/receipts/${r2.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'ab' });
    expect(res.status).toBe(400);
  });

  it('reason must be at most 300 chars', async () => {
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const res = await request(app)
      .post(`/api/receipts/${r2.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'x'.repeat(301) });
    expect(res.status).toBe(400);
  });

  it('unknown fields are rejected', async () => {
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const res = await request(app)
      .post(`/api/receipts/${r2.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'test reason', evil: 'inject' });
    expect(res.status).toBe(400);
  });

  it('10 parallel void requests give exactly one success', async () => {
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const promises = Array.from({ length: 10 }, () =>
      request(app)
        .post(`/api/receipts/${r2.body._id}/void`)
        .set('Cookie', adminCookie)
        .send({ reason: 'concurrent void test' })
    );
    const results = await Promise.all(promises);
    const successes = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);
    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(9);
  });

  it('voided receipt leaves the summary totals', async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});

    const r1 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ amount: '100', commission: '10' }));
    const r2 = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ amount: '200', commission: '20' }));

    await request(app)
      .post(`/api/receipts/${r1.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'test void for summary' });

    const summary = await request(app)
      .get('/api/receipts/summary')
      .set('Cookie', cookieA);
    const afn = summary.body.find((s) => s.currency === 'AFN');
    expect(afn.count).toBe(1);
    expect(afn.totalAmount).toBe(20000);
    expect(afn.totalCommission).toBe(2000);
  });

  it('voided receipt still appears in the list', async () => {
    const list = await request(app)
      .get('/api/receipts')
      .set('Cookie', cookieA);
    expect(list.body.total).toBe(2);
    const voided = list.body.items.filter((r) => r.status === 'voided');
    expect(voided.length).toBe(1);
  });

  it('audit log entries exist for void', async () => {
    const logs = await AuditLog.find({ action: 'receipt.void' });
    expect(logs.length).toBeGreaterThan(0);
    const log = logs[0];
    expect(log.details).toBeDefined();
    expect(log.details.reason).toBeDefined();
  });

  it('nonexistent receipt returns 404', async () => {
    const res = await request(app)
      .post('/api/receipts/000000000000000000000000/void')
      .set('Cookie', adminCookie)
      .send({ reason: 'test void' });
    expect(res.status).toBe(404);
  });
});

describe('Reissue (POST /api/receipts with replacesReceiptId)', () => {
  let opA, cookieA;
  let opB, cookieB;
  let admin, adminCookie;
  let voidedReceipt;

  beforeAll(async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});
    await AuditLog.deleteMany({});

    opA = await createTestUser({ username: 'reiss_a', code: 'RA1', role: 'operator' });
    opB = await createTestUser({ username: 'reiss_b', code: 'RB1', role: 'operator' });
    admin = await createTestUser({ username: 'reiss_admin', code: 'RAD', role: 'admin' });
    ({ cookie: cookieA } = await loginAs(app, opA));
    ({ cookie: cookieB } = await loginAs(app, opB));
    ({ cookie: adminCookie } = await loginAs(app, admin));

    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());
    const original = res.body;

    await request(app)
      .post(`/api/receipts/${original._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'مقدار تېروتنه' });

    const fetched = await request(app)
      .get(`/api/receipts/${original._id}`)
      .set('Cookie', cookieA);
    voidedReceipt = fetched.body;
  });

  it('owner can reissue a voided receipt', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ replacesReceiptId: voidedReceipt._id }));
    expect(res.status).toBe(201);
    expect(res.body.replacesReceiptId).toBe(voidedReceipt._id);
    expect(res.body.receiptNo).toMatch(/^RA1-/);
  });

  it('the reissued receipt links back (replaces)', async () => {
    const reissued = await Receipt.findOne({ replacesReceiptId: voidedReceipt._id });
    const res = await request(app)
      .get(`/api/receipts/${reissued._id}`)
      .set('Cookie', cookieA);
    expect(res.body.replaces).toBeDefined();
    expect(res.body.replaces._id).toBe(voidedReceipt._id);
    expect(res.body.replaces.receiptNo).toBe(voidedReceipt.receiptNo);
  });

  it('the voided receipt links forward (replacedBy)', async () => {
    const res = await request(app)
      .get(`/api/receipts/${voidedReceipt._id}`)
      .set('Cookie', cookieA);
    expect(res.body.replacedBy).toBeDefined();
    expect(res.body.replacedBy.receiptNo).toMatch(/^RA1-/);
  });

  it('operator sees only the voider display name, not the raw user id', async () => {
    const res = await request(app)
      .get(`/api/receipts/${voidedReceipt._id}`)
      .set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body.voidedByName).toBe(admin.name);
    expect(res.body).not.toHaveProperty('voidedBy');
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(admin._id.toString());
    expect(body).not.toContain(admin.username);
  });

  it('an issued receipt has no voider fields', async () => {
    const reissued = await Receipt.findOne({ replacesReceiptId: voidedReceipt._id });
    const res = await request(app)
      .get(`/api/receipts/${reissued._id}`)
      .set('Cookie', cookieA);
    expect(res.body).not.toHaveProperty('voidedBy');
    expect(res.body).not.toHaveProperty('voidedByName');
  });

  it('second reissue of same voided receipt returns 409', async () => {
    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ replacesReceiptId: voidedReceipt._id }));
    expect(res.status).toBe(409);
  });

  it('reissue of an issued receipt is rejected', async () => {
    const issued = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());

    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt({ replacesReceiptId: issued.body._id }));
    expect(res.status).toBe(400);
  });

  it('operator B cannot reissue operator A voided receipt (404)', async () => {
    const r = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieA)
      .send(validReceipt());
    await request(app)
      .post(`/api/receipts/${r.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'cross-operator test' });

    const res = await request(app)
      .post('/api/receipts')
      .set('Cookie', cookieB)
      .send(validReceipt({ replacesReceiptId: r.body._id }));
    expect(res.status).toBe(404);
  });

  it('receipt number sequence continues without gaps after void+reissue', async () => {
    await Receipt.deleteMany({});
    await Counter.deleteMany({});

    const r1 = await request(app)
      .post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt());
    expect(r1.body.receiptNo).toBe('RA1-000001');

    const r2 = await request(app)
      .post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt());
    expect(r2.body.receiptNo).toBe('RA1-000002');

    await request(app)
      .post(`/api/receipts/${r1.body._id}/void`)
      .set('Cookie', adminCookie)
      .send({ reason: 'test gap' });

    const r3 = await request(app)
      .post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt({ replacesReceiptId: r1.body._id }));
    expect(r3.body.receiptNo).toBe('RA1-000003');

    const r4 = await request(app)
      .post('/api/receipts').set('Cookie', cookieA)
      .send(validReceipt());
    expect(r4.body.receiptNo).toBe('RA1-000004');
  });

  it('audit log entries exist for create with reissue', async () => {
    const allCreateLogs = await AuditLog.find({ action: 'receipt.create' });
    const withReplace = allCreateLogs.filter(
      (l) => l.details && l.details.replacesReceiptId,
    );
    expect(withReplace.length).toBeGreaterThan(0);
  });
});
