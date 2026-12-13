import { describe, it, expect } from 'vitest';
import { todayKabul, formatKabulDateTime } from './kabulDate.js';

describe('todayKabul', () => {
  it('returns next day in Kabul when UTC is 20:00 on 8 Dec', () => {
    const utc = new Date('2026-12-08T20:00:00Z');
    expect(todayKabul(utc)).toBe('2026-12-09');
  });

  it('returns same day when UTC is before Kabul midnight', () => {
    const utc = new Date('2026-12-08T18:00:00Z');
    expect(todayKabul(utc)).toBe('2026-12-08');
  });
});

describe('formatKabulDateTime', () => {
  it('formats a UTC instant as Gregorian Kabul time (UTC+4:30)', () => {
    expect(formatKabulDateTime('2026-12-13T18:51:12Z')).toBe('2026-12-13 23:21');
  });

  it('rolls over to the next Kabul day after 19:30 UTC', () => {
    expect(formatKabulDateTime('2026-12-08T20:00:00Z')).toBe('2026-12-09 00:30');
  });

  it('returns empty text for an invalid date', () => {
    expect(formatKabulDateTime('not a date')).toBe('');
  });
});
