import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestUser } from './helpers.js';
import './setup.js';

// Simulates Render: the browser talks https to Render's proxy, the proxy talks http to the app and
// adds X-Forwarded-Proto: https and X-Forwarded-For: <client address>.
const HOST = 'zakipay-demo.example.com';
const ORIGIN = `https://${HOST}`;
const viaProxy = (req, clientIp = '203.0.113.7') => req
  .set('Host', HOST)
  .set('Origin', ORIGIN)
  .set('X-Forwarded-Proto', 'https')
  .set('X-Forwarded-For', clientIp);

let prevSecure;
let user;

beforeAll(async () => {
  prevSecure = process.env.COOKIE_SECURE;
  process.env.COOKIE_SECURE = 'true';
  user = await createTestUser({ username: 'proxy_op', code: 'PXY' });
});

afterAll(() => {
  if (prevSecure === undefined) delete process.env.COOKIE_SECURE;
  else process.env.COOKIE_SECURE = prevSecure;
});

describe('TRUST_PROXY on (Render), COOKIE_SECURE=true, ALLOWED_ORIGINS empty', () => {
  const app = createApp({ trustProxy: 1 });

  it('login works and sets a Secure, HttpOnly, SameSite=Lax cookie', async () => {
    const res = await viaProxy(request(app).post('/api/auth/login')).send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(200);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^token=/);
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('the session cookie then works for reads and same-origin writes', async () => {
    const login = await viaProxy(request(app).post('/api/auth/login')).send({ username: 'proxy_op', password: 'password123' });
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    const me = await viaProxy(request(app).get('/api/auth/me')).set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe('proxy_op');
    const create = await viaProxy(request(app).post('/api/receipts')).set('Cookie', cookie).send({
      receiptDate: '2026-12-14',
      sender: { name: 'ډیمو لیږونکی', phone: '0000-000-001' },
      receiver: { name: 'ډیمو اخیستونکی', phone: '0000-000-002' },
      province: 'کابل', amount: '100', commission: '1', currency: 'USD',
      amountInWords: 'سل ډالر', clientRequestId: randomUUID(),
    });
    expect(create.status).toBe(201);
  });

  it('a foreign origin is still refused', async () => {
    const res = await viaProxy(request(app).post('/api/auth/login'))
      .set('Origin', 'https://evil.example.net')
      .send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(403);
  });

  it('an https origin without the proxy header is refused (request did not come through https)', async () => {
    const res = await request(app).post('/api/auth/login').set('Host', HOST).set('Origin', ORIGIN)
      .send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(403);
  });

  it('the login rate limit counts each real client address separately', async () => {
    for (let i = 0; i < 10; i++) {
      const r = await viaProxy(request(app).post('/api/auth/login'), '203.0.113.10').send({ username: 'proxy_op', password: 'wrong' });
      expect(r.status).toBe(401);
    }
    const blocked = await viaProxy(request(app).post('/api/auth/login'), '203.0.113.10').send({ username: 'proxy_op', password: 'wrong' });
    expect(blocked.status).toBe(429);
    const other = await viaProxy(request(app).post('/api/auth/login'), '203.0.113.11').send({ username: 'proxy_op', password: 'password123' });
    expect(other.status).toBe(200);
  });

  it('a client cannot dodge the limit by faking X-Forwarded-For (only the proxy-added address counts)', async () => {
    // The proxy appends the real address; the client-supplied part on the left is ignored.
    const res = await viaProxy(request(app).post('/api/auth/login'), '198.51.100.99, 203.0.113.10')
      .send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(429);
  });
});

describe('TRUST_PROXY off behind a proxy (wrong setting for Render)', () => {
  const app = createApp({ trustProxy: false });

  it('login from the https page is refused by the same-origin check', async () => {
    const res = await viaProxy(request(app).post('/api/auth/login')).send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(403);
  });

  it('direct plain-http use (office PC) still works with TRUST_PROXY off', async () => {
    const res = await request(app).post('/api/auth/login').set('Host', 'localhost:4000').set('Origin', 'http://localhost:4000')
      .send({ username: 'proxy_op', password: 'password123' });
    expect(res.status).toBe(200);
  });
});

describe('GET /api/meta', () => {
  it('reports demo mode without login', async () => {
    expect((await request(createApp({ demoMode: true })).get('/api/meta')).body).toEqual({ demo: true });
    expect((await request(createApp()).get('/api/meta')).body).toEqual({ demo: false });
  });
});
