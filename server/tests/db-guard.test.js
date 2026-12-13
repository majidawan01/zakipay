import { describe, it, expect } from 'vitest';
import { assertTestDb } from './db-guard.js';

describe('test database guard', () => {
  it('accepts a *_test database', () => {
    expect(assertTestDb('mongodb://127.0.0.1:27017/zakipay_test?replicaSet=rs0')).toBe('zakipay_test');
    expect(assertTestDb('mongodb+srv://u:p@cluster.example.net/demo_test')).toBe('demo_test');
  });

  it('refuses the real database', () => {
    expect(() => assertTestDb('mongodb://127.0.0.1:27017/zakipay?replicaSet=rs0')).toThrow(/Refusing/);
  });

  it('refuses a URI with no database name', () => {
    expect(() => assertTestDb('mongodb://127.0.0.1:27017/?replicaSet=rs0')).toThrow(/Refusing/);
    expect(() => assertTestDb('mongodb://127.0.0.1:27017')).toThrow(/Refusing/);
  });

  it('refuses names that only contain _test in the middle', () => {
    expect(() => assertTestDb('mongodb://127.0.0.1:27017/zakipay_test_old')).toThrow(/Refusing/);
  });
});
