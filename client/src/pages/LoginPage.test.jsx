import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import LoginPage from './LoginPage';
import { LEAVE_MS } from '../lib/motion';

const auth = { user: null, login: vi.fn() };
vi.mock('../hooks/useAuth', () => ({ useAuth: () => auth }));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>app home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillAndSubmit(username = 'demo_operator1', password = 'not-the-password') {
  fireEvent.change(screen.getByLabelText('د کارونکي نوم'), { target: { value: username } });
  fireEvent.change(screen.getByLabelText('پټنوم'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'ننوتل' }));
}

function mockMatchMedia(reduce) {
  window.matchMedia = vi.fn((query) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe('LoginPage', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    auth.user = null;
    auth.login = vi.fn();
    mockMatchMedia(false);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.useRealTimers();
  });

  it('shows the server error in an aria-live area and shakes the card', async () => {
    auth.login.mockRejectedValue({ status: 401, error: 'د کارونکي نوم یا پټنوم غلط دی' });
    renderLogin();
    fillAndSubmit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('د کارونکي نوم یا پټنوم غلط دی');
    expect(alert.closest('[aria-live]')).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByTestId('login-card')).toHaveClass('is-shaking');
    // the shake class is removed when its animation ends, so the next error shakes again
    // React listens to "animationend" in browsers and to "webkitAnimationEnd" in jsdom: send both.
    for (const type of ['animationend', 'webkitAnimationEnd']) {
      const end = new Event(type, { bubbles: true });
      Object.defineProperty(end, 'animationName', { value: 'login-shake' });
      act(() => { screen.getByTestId('login-card').dispatchEvent(end); });
    }
    expect(screen.getByTestId('login-card')).not.toHaveClass('is-shaking');
    // the form is usable again
    expect(screen.getByRole('button', { name: 'ننوتل' })).toBeEnabled();
  });

  it('shows a network error when the server cannot be reached', async () => {
    auth.login.mockRejectedValue(new TypeError('Failed to fetch'));
    renderLogin();
    fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('د شبکې تېروتنه، بیا هڅه وکړئ');
  });

  it('the eye button shows and hides the password', () => {
    renderLogin();
    const input = screen.getByLabelText('پټنوم');
    expect(input).toHaveAttribute('type', 'password');
    const toggle = screen.getByRole('button', { name: 'پټنوم ښکاره کړئ' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'پټنوم پټ کړئ' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'پټنوم پټ کړئ' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('shows a spinner and disables the button while signing in', async () => {
    let resolve;
    auth.login.mockImplementation(() => new Promise((r) => { resolve = r; }));
    renderLogin();
    fillAndSubmit('demo_operator1', 'demo-password');
    const button = await screen.findByRole('button', { name: 'صبر وکړئ...' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('login-spinner')).toBeInTheDocument();
    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(auth.login).toHaveBeenCalledWith('demo_operator1', 'demo-password');
    await act(async () => { resolve({}); });
  });

  it('after a successful login it fades out, then opens the app', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.login.mockResolvedValue({});
    renderLogin();
    fillAndSubmit('demo_operator1', 'demo-password');
    await waitFor(() => expect(screen.getByTestId('login-page')).toHaveClass('is-leaving'));
    expect(screen.getByRole('button', { name: 'ننوتلئ' })).toBeDisabled();
    await act(async () => { vi.advanceTimersByTime(LEAVE_MS + 20); });
    expect(await screen.findByText('app home')).toBeInTheDocument();
  });

  it('warns when Caps Lock is on while typing the password', () => {
    renderLogin();
    const input = screen.getByLabelText('پټنوم');
    const capsEvent = (on) => {
      const e = new KeyboardEvent('keydown', { key: 'A', bubbles: true });
      Object.defineProperty(e, 'getModifierState', { value: (k) => k === 'CapsLock' && on });
      return e;
    };
    act(() => { input.dispatchEvent(capsEvent(true)); });
    expect(screen.getByRole('status')).toHaveTextContent('Caps Lock');
    act(() => { input.dispatchEvent(capsEvent(false)); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('adds the reduce-motion class when the system asks for reduced motion', () => {
    mockMatchMedia(true);
    renderLogin();
    expect(screen.getByTestId('login-page')).toHaveClass('reduce-motion');
  });

  it('has no reduce-motion class normally', () => {
    renderLogin();
    expect(screen.getByTestId('login-page')).not.toHaveClass('reduce-motion');
  });

  it('goes straight to the app when already signed in', () => {
    auth.user = { id: '1', name: 'x', role: 'operator' };
    renderLogin();
    expect(screen.getByText('app home')).toBeInTheDocument();
  });

  it('shows the brand tagline in Pashto with the English line', () => {
    renderLogin();
    expect(screen.getByText('د حوالو رسیدونه، روښانه او منظم')).toBeInTheDocument();
    expect(screen.getByText('Hawala receipts, clear and organised.')).toHaveAttribute('lang', 'en');
  });
});
