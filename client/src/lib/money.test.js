import { describe, it, expect } from 'vitest';
import { toMinor, fromMinor } from './money.js';

describe('toMinor', () => {
  it('parses Latin digits', () => {
    expect(toMinor('1500.50')).toEqual({ ok: true, value: 150050 });
  });

  it('parses Pashto digits with Arabic decimal separator', () => {
    expect(toMinor('۱۵۰۰٫۵۰')).toEqual({ ok: true, value: 150050 });
  });

  it('parses Arabic digits', () => {
    expect(toMinor('٥٠٠')).toEqual({ ok: true, value: 50000 });
  });

  it('parses thousands separator', () => {
    expect(toMinor('1,500.50')).toEqual({ ok: true, value: 150050 });
  });

  it('parses Arabic thousands separator', () => {
    expect(toMinor('۱٬۵۰۰٫۵۰')).toEqual({ ok: true, value: 150050 });
  });

  it('rejects empty string', () => {
    expect(toMinor('')).toEqual({ ok: false, error: 'empty' });
  });

  it('rejects negative', () => {
    expect(toMinor('-100')).toEqual({ ok: false, error: 'negative' });
  });

  it('rejects more than 2 decimal places', () => {
    expect(toMinor('100.123')).toEqual({ ok: false, error: 'more than 2 decimal places' });
  });

  it('rejects zero amount by default', () => {
    expect(toMinor('0')).toEqual({ ok: false, error: 'must be greater than zero' });
  });

  it('allows zero when allowZero is true', () => {
    expect(toMinor('0', { allowZero: true })).toEqual({ ok: true, value: 0 });
  });

  it('pads single decimal digit', () => {
    expect(toMinor('100.5')).toEqual({ ok: true, value: 10050 });
  });

  it('handles no decimal', () => {
    expect(toMinor('200')).toEqual({ ok: true, value: 20000 });
  });

  it('rejects letters', () => {
    const result = toMinor('abc');
    expect(result.ok).toBe(false);
  });

  it('rejects invalid thousands separator', () => {
    const result = toMinor('15,00.50');
    expect(result.ok).toBe(false);
  });
});

describe('fromMinor', () => {
  it('formats amount with currency', () => {
    expect(fromMinor(150050, 'AFN')).toBe('1,500.50 AFN');
  });

  it('formats whole amount', () => {
    expect(fromMinor(50000, 'USD')).toBe('500 USD');
  });

  it('formats zero', () => {
    expect(fromMinor(0, 'PKR')).toBe('0 PKR');
  });

  it('pads fractional part', () => {
    expect(fromMinor(105, 'AFN')).toBe('1.05 AFN');
  });
});
