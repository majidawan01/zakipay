import bcrypt from 'bcrypt';
import { User } from '../src/models/index.js';
import request from 'supertest';

export async function createTestUser(overrides = {}) {
  const defaults = {
    name: 'Test User',
    username: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    passwordHash: await bcrypt.hash('password123', 4),
    role: 'operator',
    code: `T${Date.now().toString(36).slice(-3).toUpperCase()}`,
    active: true,
  };
  return User.create({ ...defaults, ...overrides });
}

export async function loginAs(app, user, password = 'password123') {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username: user.username, password });
  const cookie = res.headers['set-cookie'];
  return { res, cookie };
}
