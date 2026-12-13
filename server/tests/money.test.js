import { describe, it, expect } from 'vitest';
import { toMinor, fromMinor } from '../src/lib/money.js';

describe('toMinor', () => {
  it('parses Pashto digits: "۱۵۰۰٫۵۰" -> 150050', () => {
    expect(toMinor('۱۵۰۰٫۵۰')).toEqual({ ok: true, value: 150050 });
  });

  it('parses Western digits with comma: "1,500.5" -> 150050', () => {
    expect(toMinor('1,500.5')).toEqual({ ok: true, value: 150050 });
  });

  it('parses whole number: "1500" -> 150000', () => {
    expect(toMinor('1500')).toEqual({ ok: true, value: 150000 });
  });

  it('parses "0.50" -> 50', () => {
    expect(toMinor('0.50', { allowZero: false })).toEqual({ ok: true, value: 50 });
  });

  it('parses "1,000,000" -> 100000000', () => {
    expect(toMinor('1,000,000')).toEqual({ ok: true, value: 100000000 });
  });

  it('allows zero when allowZero is true', () => {
    expect(toMinor('0', { allowZero: true })).toEqual({ ok: true, value: 0 });
  });

  it('rejects "1,5" (bad thousands separator)', () => {
    expect(toMinor('1,5').ok).toBe(false);
  });

  it('rejects "-1" (negative)', () => {
    expect(toMinor('-1').ok).toBe(false);
  });

  it('rejects "1.234" (more than 2 decimal places)', () => {
    expect(toMinor('1.234').ok).toBe(false);
  });

  it('rejects "" (empty)', () => {
    expect(toMinor('').ok).toBe(false);
  });

  it('rejects "abc" (non-numeric)', () => {
    expect(toMinor('abc').ok).toBe(false);
  });

  it('rejects "0" for amount (must be > 0)', () => {
    expect(toMinor('0').ok).toBe(false);
  });

  it('rejects non-string input', () => {
    expect(toMinor(1500).ok).toBe(false);
  });

  it('accepts U+066C thousands separator: "۱٬۵۰۰" -> 150000', () => {
    expect(toMinor('۱٬۵۰۰')).toEqual({ ok: true, value: 150000 });
  });

  it('accepts 12-digit integer: "999999999999" -> 99999999999900', () => {
    expect(toMinor('999999999999')).toEqual({ ok: true, value: 99999999999900 });
  });

  it('rejects 13-digit integer', () => {
    expect(toMinor('1000000000000').ok).toBe(false);
  });
});

describe('fromMinor', () => {
  it('formats 150050 AFN -> "1,500.50 AFN"', () => {
    expect(fromMinor(150050, 'AFN')).toBe('1,500.50 AFN');
  });

  it('formats 100000 USD -> "1,000 USD"', () => {
    expect(fromMinor(100000, 'USD')).toBe('1,000 USD');
  });

  it('formats 0 PKR -> "0 PKR"', () => {
    expect(fromMinor(0, 'PKR')).toBe('0 PKR');
  });
});
