import { describe, it, expect } from 'vitest';
import { loadConfig, parseAllowedOrigins, ConfigError } from '../src/config.js';

const GOOD_SECRET = 'a'.repeat(20) + 'b'.repeat(20);
const prodEnv = (overrides = {}) => ({
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/zakipay_test?replicaSet=rs0',
  JWT_SECRET: GOOD_SECRET,
  COOKIE_SECURE: 'false',
  ...overrides,
});

function problemsOf(env) {
  try {
    loadConfig(env);
    return [];
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return err.problems;
  }
}

describe('loadConfig in production', () => {
  it('accepts safe settings and defaults to 0.0.0.0:4000', () => {
    const c = loadConfig(prodEnv());
    expect(c).toMatchObject({ production: true, host: '0.0.0.0', port: 4000, cookieSecure: false, allowedOrigins: [] });
  });

  it('refuses a missing JWT_SECRET', () => {
    expect(problemsOf(prodEnv({ JWT_SECRET: undefined })).join()).toMatch(/JWT_SECRET is missing/);
  });

  it('refuses a short JWT_SECRET', () => {
    expect(problemsOf(prodEnv({ JWT_SECRET: 'x'.repeat(31) })).join()).toMatch(/too short/);
  });

  it('refuses the .env.example placeholder, even padded to 32+ characters', () => {
    expect(problemsOf(prodEnv({ JWT_SECRET: 'change-me-to-a-random-string' })).join()).toMatch(/placeholder/);
    expect(problemsOf(prodEnv({ JWT_SECRET: 'change-me-to-a-random-string-1234567890' })).join()).toMatch(/placeholder/);
  });

  it('refuses a missing MONGODB_URI', () => {
    expect(problemsOf(prodEnv({ MONGODB_URI: '' })).join()).toMatch(/MONGODB_URI is missing/);
  });

  it('refuses COOKIE_SECURE that is not set explicitly', () => {
    expect(problemsOf(prodEnv({ COOKIE_SECURE: undefined })).join()).toMatch(/COOKIE_SECURE/);
    expect(problemsOf(prodEnv({ COOKIE_SECURE: 'yes' })).join()).toMatch(/COOKIE_SECURE/);
  });

  it('reports every problem at once', () => {
    expect(problemsOf({ NODE_ENV: 'production' })).toHaveLength(3);
  });

  it('accepts COOKIE_SECURE=true', () => {
    expect(loadConfig(prodEnv({ COOKIE_SECURE: 'true' })).cookieSecure).toBe(true);
  });

  it('refuses a bad PORT', () => {
    expect(problemsOf(prodEnv({ PORT: 'abc' })).join()).toMatch(/PORT/);
  });
});

describe('loadConfig in development', () => {
  it('does not require JWT_SECRET or COOKIE_SECURE', () => {
    expect(loadConfig({ MONGODB_URI: 'mongodb://127.0.0.1:27017/zakipay_test' }).production).toBe(false);
  });
});

describe('ALLOWED_ORIGINS', () => {
  it('may be empty', () => {
    expect(parseAllowedOrigins('')).toEqual({ origins: [], problems: [] });
    expect(parseAllowedOrigins(undefined)).toEqual({ origins: [], problems: [] });
  });

  it('accepts explicit full origins', () => {
    expect(parseAllowedOrigins('http://localhost:5173, http://192.168.1.10:4000').origins)
      .toEqual(['http://localhost:5173', 'http://192.168.1.10:4000']);
  });

  it('refuses wildcards', () => {
    expect(parseAllowedOrigins('*').problems.join()).toMatch(/wildcard/);
    expect(parseAllowedOrigins('http://*.example.com').problems.join()).toMatch(/wildcard/);
  });

  it('refuses entries that are not full origins', () => {
    expect(parseAllowedOrigins('localhost:5173').problems).toHaveLength(1);
    expect(parseAllowedOrigins('http://localhost:5173/').problems).toHaveLength(1);
    expect(parseAllowedOrigins('http://localhost:5173/app').problems).toHaveLength(1);
    expect(parseAllowedOrigins('ftp://localhost').problems).toHaveLength(1);
  });

  it('makes loadConfig fail in any mode', () => {
    expect(problemsOf({ MONGODB_URI: 'mongodb://x/y_test', ALLOWED_ORIGINS: '*' }).join()).toMatch(/wildcard/);
  });
});

describe('TRUST_PROXY and DEMO_MODE', () => {
  const base = { MONGODB_URI: 'mongodb://127.0.0.1:27017/zakipay_test' };

  it('TRUST_PROXY is off by default', () => {
    expect(loadConfig(base).trustProxy).toBe(false);
    expect(loadConfig({ ...base, TRUST_PROXY: 'false' }).trustProxy).toBe(false);
  });

  it('TRUST_PROXY=true trusts exactly one proxy, a number trusts that many', () => {
    expect(loadConfig({ ...base, TRUST_PROXY: 'true' }).trustProxy).toBe(1);
    expect(loadConfig({ ...base, TRUST_PROXY: '2' }).trustProxy).toBe(2);
  });

  it('refuses other TRUST_PROXY values (never "trust everything")', () => {
    for (const v of ['yes', '*', '0.0.0.0/0', '10', 'loopback']) {
      expect(() => loadConfig({ ...base, TRUST_PROXY: v }), v).toThrow(/TRUST_PROXY/);
    }
  });

  it('DEMO_MODE needs a database whose name contains "demo"', () => {
    expect(() => loadConfig({ ...base, DEMO_MODE: 'true' })).toThrow(/demo/);
    expect(loadConfig({ MONGODB_URI: 'mongodb+srv://u:p@c.example.net/zakipay_demo?retryWrites=true', DEMO_MODE: 'true' }).demoMode).toBe(true);
    expect(loadConfig(base).demoMode).toBe(false);
  });

  it('refuses a DEMO_MODE value that is not true/false', () => {
    expect(() => loadConfig({ ...base, DEMO_MODE: 'yes' })).toThrow(/DEMO_MODE/);
  });
});
