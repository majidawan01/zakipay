import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ToastProvider } from './Toast';
import { useToast, TOAST_DURATION } from './useToast';

function Buttons() {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast.success('رسید خوندي شو')}>ok</button>
      <button type="button" onClick={() => toast.error('تېروتنه وشوه')}>bad</button>
    </>
  );
}

const renderToasts = () => render(<ToastProvider><Buttons /></ToastProvider>);

describe('toasts', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a success toast as a status message', () => {
    renderToasts();
    fireEvent.click(screen.getByText('ok'));
    const toast = screen.getByTestId('toast-success');
    expect(toast).toHaveTextContent('رسید خوندي شو');
    expect(toast).toHaveAttribute('role', 'status');
  });

  it('shows an error toast as an alert', () => {
    renderToasts();
    fireEvent.click(screen.getByText('bad'));
    expect(screen.getByRole('alert')).toHaveTextContent('تېروتنه وشوه');
  });

  it('closes by itself after a few seconds', () => {
    vi.useFakeTimers();
    renderToasts();
    fireEvent.click(screen.getByText('ok'));
    expect(screen.getByTestId('toast-success')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(TOAST_DURATION.success + 50); });
    expect(screen.queryByTestId('toast-success')).not.toBeInTheDocument();
  });

  it('errors stay longer than successes', () => {
    expect(TOAST_DURATION.error).toBeGreaterThan(TOAST_DURATION.success);
  });

  it('can be closed with the close button', () => {
    renderToasts();
    fireEvent.click(screen.getByText('ok'));
    fireEvent.click(screen.getByRole('button', { name: 'بندول' }));
    expect(screen.queryByTestId('toast-success')).not.toBeInTheDocument();
  });

  it('is never printed', () => {
    renderToasts();
    fireEvent.click(screen.getByText('ok'));
    expect(screen.getByTestId('toast-success').parentElement).toHaveClass('no-print');
  });

  it('useToast without a provider does nothing instead of crashing', () => {
    render(<Buttons />);
    expect(() => fireEvent.click(screen.getByText('ok'))).not.toThrow();
  });
});
