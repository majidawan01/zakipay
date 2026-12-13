import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import './setup.js';

let dist;
let app;

beforeAll(() => {
  dist = mkdtempSync(path.join(os.tmpdir(), 'zakipay-dist-'));
  mkdirSync(path.join(dist, 'assets'));
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root">ZAKIPAY_INDEX</div>');
  writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("app")');
  writeFileSync(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  app = createApp({ clientDist: dist });
});

afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe('production: one process serves the app and the API', () => {
  it('serves index.html at /', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('ZAKIPAY_INDEX');
    expect(res.headers['content-type']).toMatch(/html/);
  });

  it('falls back to index.html for React routes', async () => {
    for (const p of ['/history', '/receipts/6b1ee1f903b579d2ac2055ce', '/users', '/login']) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(200);
      expect(res.text, p).toContain('ZAKIPAY_INDEX');
    }
  });

  it('serves built assets with long caching', async () => {
    const res = await request(app).get('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toMatch(/immutable/);
  });

  it('a missing asset is a 404, not the index page', async () => {
    const res = await request(app).get('/assets/missing-file.js');
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('ZAKIPAY_INDEX');
  });

  it('serves public files such as the favicon', async () => {
    const res = await request(app).get('/favicon.svg');
    expect(res.status).toBe(200);
  });

  it('API routes still work', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('unknown /api paths return JSON 404, never the index page', async () => {
    for (const p of ['/api', '/api/', '/api/nope', '/api/receipts-old/1', '/api/auth/unknown']) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(404);
      expect(res.headers['content-type'], p).toMatch(/json/);
      expect(res.text, p).not.toContain('ZAKIPAY_INDEX');
    }
    const post = await request(app).post('/api/nope').send({});
    expect(post.status).toBe(404);
    expect(post.headers['content-type']).toMatch(/json/);
  });

  it('protected API routes still require login', async () => {
    const res = await request(app).get('/api/receipts');
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  it('bad JSON gets a JSON 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  it('keeps plain-http helmet settings: no HSTS, no upgrade-insecure-requests', async () => {
    const res = await request(app).get('/');
    expect(res.headers['strict-transport-security']).toBeUndefined();
    expect(res.headers['content-security-policy']).not.toMatch(/upgrade-insecure-requests/);
    expect(res.headers['content-security-policy']).toMatch(/default-src 'self'/);
  });
});

describe('without a client build (development)', () => {
  it('does not serve pages, only the API', async () => {
    const devApp = createApp();
    const res = await request(devApp).get('/history');
    expect(res.status).toBe(404);
    const api = await request(devApp).get('/api/nope');
    expect(api.headers['content-type']).toMatch(/json/);
  });
});
