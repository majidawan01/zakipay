import { describe, it, expect } from 'vitest';
import { PROVINCES } from '../src/lib/provinces.js';

describe('provinces', () => {
  it('has exactly 34 provinces', () => {
    expect(PROVINCES).toHaveLength(34);
  });

  it('has no duplicates', () => {
    expect(new Set(PROVINCES).size).toBe(PROVINCES.length);
  });

  it('every entry is a non-empty string', () => {
    for (const p of PROVINCES) {
      expect(typeof p).toBe('string');
      expect(p.length).toBeGreaterThan(0);
    }
  });
});
