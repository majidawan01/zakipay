import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { createTestUser, loginAs } from './helpers.js';
import './setup.js';

const app = createApp();

describe('POST /api/auth/login', () => {
  let operator;

  beforeAll(async () => {
    operator = await createTestUser({ username: 'auth_op', code: 'AOP' });
  });

  it('succeeds with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'auth_op', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('auth_op');
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('returns same error for wrong password and unknown user', async () => {
    const wrongPass = await request(app)
      .post('/api/auth/login')
      .send({ username: 'auth_op', password: 'wrongpassword' });

    const unknownUser = await request(app)
      .post('/api/auth/login')
      .send({ username: 'nonexistent_user_xyz', password: 'whatever' });

    expect(wrongPass.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPass.body.error).toBe(unknownUser.body.error);
  });

  it('refuses a disabled account', async () => {
    const disabled = await createTestUser({ username: 'disabled_login', code: 'DLO', active: false });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'disabled_login', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body.error).toContain('غیر فعال');
  });

  it('never returns password hash', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'auth_op', password: 'password123' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});

describe('requireAuth does not expose passwordHash', () => {
  it('/api/auth/me response has no passwordHash', async () => {
    const user = await createTestUser({ username: 'nohash_check', code: 'NHC' });
    const { cookie } = await loginAs(app, user);
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});

describe('disabled user mid-session', () => {
  it('is refused on the very next request with the old cookie', async () => {
    const user = await createTestUser({ username: 'will_disable', code: 'WDI' });
    const { cookie } = await loginAs(app, user);

    // Verify session works
    const before = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(before.status).toBe(200);

    // Admin disables this user (bump tokenVersion)
    user.active = false;
    user.tokenVersion += 1;
    await user.save();

    // The very next request with the same cookie must fail
    const after = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(after.status).toBe(401);
  });
});

describe('password reset kills old sessions', () => {
  it('old cookie stops working after password reset', async () => {
    const user = await createTestUser({ username: 'will_reset', code: 'WRE' });
    const { cookie: oldCookie } = await loginAs(app, user);

    // Verify session works
    const before = await request(app).get('/api/auth/me').set('Cookie', oldCookie);
    expect(before.status).toBe(200);

    // Reset password bumps tokenVersion
    const bcryptModule = await import('bcrypt');
    user.passwordHash = await bcryptModule.default.hash('newpassword456', 4);
    user.tokenVersion += 1;
    await user.save();

    // Old cookie must fail
    const after = await request(app).get('/api/auth/me').set('Cookie', oldCookie);
    expect(after.status).toBe(401);
  });
});

describe('login rate limit', () => {
  it('triggers after too many attempts', async () => {
    // The rate limiter is per-app instance; create a fresh one for this test
    const freshApp = createApp();
    const results = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(freshApp)
        .post('/api/auth/login')
        .send({ username: 'ratelimit_test', password: 'wrong' });
      results.push(res.status);
    }
    expect(results).toContain(429);
  });
});
