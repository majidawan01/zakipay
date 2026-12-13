import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestUser, loginAs } from './helpers.js';
import './setup.js';

const app = createApp();

describe('/api/users (admin only)', () => {
  let admin, adminCookie;
  let operator, operatorCookie;

  beforeAll(async () => {
    admin = await createTestUser({ username: 'users_admin', code: 'UAD', role: 'admin' });
    operator = await createTestUser({ username: 'users_op', code: 'UOP', role: 'operator' });

    const a = await loginAs(app, admin);
    adminCookie = a.cookie;
    const o = await loginAs(app, operator);
    operatorCookie = o.cookie;
  });

  it('operator gets 403 on GET /api/users', async () => {
    const res = await request(app).get('/api/users').set('Cookie', operatorCookie);
    expect(res.status).toBe(403);
  });

  it('operator gets 403 on POST /api/users', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Cookie', operatorCookie)
      .send({ name: 'X', username: 'x', password: '123456', role: 'operator', code: 'X' });
    expect(res.status).toBe(403);
  });

  it('admin can list users', async () => {
    const res = await request(app).get('/api/users').set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('admin can create a user', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Cookie', adminCookie)
      .send({ name: 'New Op', username: 'new_op_test', password: 'password123', role: 'operator', code: 'NOP' });
    expect(res.status).toBe(201);
    expect(res.body.username).toBe('new_op_test');
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('password hashes never appear in list responses', async () => {
    const res = await request(app).get('/api/users').set('Cookie', adminCookie);
    const json = JSON.stringify(res.body);
    expect(json).not.toContain('passwordHash');
  });

  it('admin cannot disable themselves', async () => {
    const res = await request(app)
      .patch(`/api/users/${admin._id}`)
      .set('Cookie', adminCookie)
      .send({ active: false });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('خپل حساب');
  });

  it('admin can disable another user', async () => {
    const target = await createTestUser({ username: 'to_disable', code: 'TDI' });
    const res = await request(app)
      .patch(`/api/users/${target._id}`)
      .set('Cookie', adminCookie)
      .send({ active: false });
    expect(res.status).toBe(200);
    expect(res.body.active).toBe(false);
  });

  it('password reset via PATCH bumps tokenVersion', async () => {
    const target = await createTestUser({ username: 'to_reset_pw', code: 'TRP' });
    const oldVersion = target.tokenVersion;
    const { cookie: oldCookie } = await loginAs(app, target);

    const res = await request(app)
      .patch(`/api/users/${target._id}`)
      .set('Cookie', adminCookie)
      .send({ password: 'brandnew123' });
    expect(res.status).toBe(200);
    expect(res.body.tokenVersion).toBe(oldVersion + 1);

    // Old cookie must fail
    const check = await request(app).get('/api/auth/me').set('Cookie', oldCookie);
    expect(check.status).toBe(401);
  });

  it('rejects unknown fields (Zod strict)', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Cookie', adminCookie)
      .send({ name: 'Z', username: 'z', password: '123456', role: 'operator', code: 'ZZZ', evil: 'inject' });
    expect(res.status).toBe(400);
  });
});
