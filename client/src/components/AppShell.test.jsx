import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppShell from './AppShell';

const auth = { user: null, logout: vi.fn() };
vi.mock('../hooks/useAuth', () => ({ useAuth: () => auth }));

function renderShell(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<p>new receipt page</p>} />
          <Route path="/history" element={<p>history page</p>} />
          <Route path="/users" element={<p>users page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const nav = () => within(screen.getByRole('complementary'));

describe('AppShell', () => {
  beforeEach(() => {
    auth.logout = vi.fn();
  });

  it('operator sees New Receipt and History, but not Users', () => {
    auth.user = { id: '1', name: 'ډیمو کارکوونکی', role: 'operator' };
    renderShell();
    expect(nav().getByRole('link', { name: 'نوی رسید' })).toBeInTheDocument();
    expect(nav().getByRole('link', { name: 'تاریخچه' })).toBeInTheDocument();
    expect(nav().queryByRole('link', { name: 'کارونکي' })).not.toBeInTheDocument();
  });

  it('admin also sees Users', () => {
    auth.user = { id: '2', name: 'ډیمو مدیر', role: 'admin' };
    renderShell();
    expect(nav().getByRole('link', { name: 'کارونکي' })).toHaveAttribute('href', '/users');
  });

  it('shows the role as a chip in the user block', () => {
    auth.user = { id: '2', name: 'ډیمو مدیر', role: 'admin' };
    renderShell();
    expect(nav().getByText('اډمین')).toHaveClass('role-chip');
  });

  it('shows the user name, the role and a Logout button that logs out', () => {
    auth.user = { id: '2', name: 'ډیمو مدیر', role: 'admin' };
    renderShell();
    expect(nav().getByText('ډیمو مدیر')).toBeInTheDocument();
    expect(nav().getByText('اډمین')).toBeInTheDocument();
    fireEvent.click(nav().getByRole('button', { name: 'وتل' }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it('marks the current page in the menu and the header', () => {
    auth.user = { id: '1', name: 'x', role: 'operator' };
    renderShell('/history');
    expect(nav().getByRole('link', { name: 'تاریخچه' })).toHaveClass('is-active');
    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toHaveTextContent('تاریخچه');
  });

  it('the menu button opens the drawer and Escape closes it', () => {
    auth.user = { id: '1', name: 'x', role: 'operator' };
    const { container } = renderShell();
    const button = screen.getByRole('button', { name: 'مینو پرانیستل' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.app-shell')).not.toHaveClass('drawer-open');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('.app-shell')).toHaveClass('drawer-open');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.app-shell')).not.toHaveClass('drawer-open');
  });

  it('choosing a page in the drawer closes it', () => {
    auth.user = { id: '1', name: 'x', role: 'operator' };
    const { container } = renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'مینو پرانیستل' }));
    fireEvent.click(nav().getByRole('link', { name: 'تاریخچه' }));
    expect(screen.getByText('history page')).toBeInTheDocument();
    expect(container.querySelector('.app-shell')).not.toHaveClass('drawer-open');
  });

  it('the close button inside the drawer closes it', () => {
    auth.user = { id: '1', name: 'x', role: 'operator' };
    const { container } = renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'مینو پرانیستل' }));
    fireEvent.click(screen.getByRole('button', { name: 'مینو بندول' }));
    expect(container.querySelector('.app-shell')).not.toHaveClass('drawer-open');
  });
});

describe('theme toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    window.matchMedia = vi.fn((q) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    document.documentElement.setAttribute('data-theme', 'light');
  });

  it('starts in Dark on a first visit (nothing saved)', () => {
    localStorage.clear();
    auth.user = { id: '1', name: 'x', role: 'operator' };
    renderShell();
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches light/dark, remembers the choice, and shows the right icon state', () => {
    localStorage.setItem('zakipay-theme', 'light');
    auth.user = { id: '1', name: 'x', role: 'operator' };
    renderShell();
    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle).toHaveAccessibleName('تیاره بڼه');

    fireEvent.click(toggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('zakipay-theme')).toBe('dark');
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByTestId('theme-toggle'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('zakipay-theme')).toBe('light');
  });

  it('the saved choice is used again after a reload', () => {
    localStorage.setItem('zakipay-theme', 'dark');
    auth.user = { id: '1', name: 'x', role: 'operator' };
    renderShell();
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-pressed', 'true');
  });
});
