import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import DateInput from './DateInput';
import { formatTypedDate, isValidYmd, toLatinDigits } from '../lib/dateInput';

describe('date helpers', () => {
  it('turns typed digits into YYYY-MM-DD', () => {
    expect(formatTypedDate('2026')).toBe('2026');
    expect(formatTypedDate('202612')).toBe('2026-12');
    expect(formatTypedDate('20261214')).toBe('2026-12-14');
    expect(formatTypedDate('2026-12-14')).toBe('2026-12-14');
    expect(formatTypedDate('2026/12/14')).toBe('2026-12-14');
    expect(formatTypedDate('202612149999')).toBe('2026-12-14');
  });

  it('accepts Pashto and Arabic digits', () => {
    expect(toLatinDigits('۲۰۲۶')).toBe('2026');
    expect(toLatinDigits('٢٠٢٦')).toBe('2026');
    expect(formatTypedDate('۲۰۲۶۱۲۱۴')).toBe('2026-12-14');
  });

  it('only accepts real dates in YYYY-MM-DD form', () => {
    expect(isValidYmd('2026-12-14')).toBe(true);
    expect(isValidYmd('2028-02-29')).toBe(true);
    expect(isValidYmd('2026-02-30')).toBe(false);
    expect(isValidYmd('12/14/2026')).toBe(false);
    expect(isValidYmd('2026-12')).toBe(false);
    expect(isValidYmd('')).toBe(false);
  });
});

function Harness({ initial = '' }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <DateInput id="d" name="d" value={v} onChange={setV} />
      <output data-testid="stored">{v}</output>
    </>
  );
}

describe('DateInput', () => {
  it('shows the stored value as YYYY-MM-DD in a text field, never the browser format', () => {
    render(<Harness initial="2026-12-14" />);
    const input = screen.getByPlaceholderText('YYYY-MM-DD');
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('2026-12-14');
    expect(input).toHaveAttribute('dir', 'ltr');
  });

  it('formats while typing and stores the same YYYY-MM-DD text', () => {
    render(<Harness />);
    fireEvent.change(screen.getByPlaceholderText('YYYY-MM-DD'), { target: { value: '۲۰۲۶۱۲۰۵' } });
    expect(screen.getByPlaceholderText('YYYY-MM-DD')).toHaveValue('2026-12-05');
    expect(screen.getByTestId('stored')).toHaveTextContent('2026-12-05');
  });

  it('a date picked in the calendar is shown as YYYY-MM-DD', () => {
    render(<Harness />);
    fireEvent.change(screen.getByTestId('d-picker'), { target: { value: '2027-01-31' } });
    expect(screen.getByPlaceholderText('YYYY-MM-DD')).toHaveValue('2027-01-31');
  });

  it('has a labelled calendar button', () => {
    render(<Harness />);
    expect(screen.getByRole('button', { name: 'کلیز پرانیستل' })).toBeInTheDocument();
  });
});
