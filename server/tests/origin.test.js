import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import './setup.js';

const app = createApp();

describe('checkOrigin', () => {
  it('allows same origin (host matches with port)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Host', 'localhost:4000')
      .set('Origin', 'http://localhost:4000')
      .send({ username: 'x', password: 'y' });
    expect(res.status).not.toBe(403);
  });

  it('allows a listed dev origin from ALLOWED_ORIGINS', async () => {
    const prev = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = 'http://localhost:5173';
    try {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Host', 'localhost:4000')
        .set('Origin', 'http://localhost:5173')
        .send({ username: 'x', password: 'y' });
      expect(res.status).not.toBe(403);
    } finally {
      if (prev === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prev;
    }
  });

  it('rejects wrong port', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Host', 'localhost:4000')
      .set('Origin', 'http://localhost:9999')
      .send({ username: 'x', password: 'y' });
    expect(res.status).toBe(403);
  });

  it('rejects a different host', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Host', 'localhost:4000')
      .set('Origin', 'http://evil.com')
      .send({ username: 'x', password: 'y' });
    expect(res.status).toBe(403);
  });
});
