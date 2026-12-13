import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../components/Toast';
import UsersPage from './UsersPage';
import * as apiModule from '../api';

vi.mock('../api', () => ({ api: { getUsers: vi.fn(), createUser: vi.fn(), patchUser: vi.fn() } }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'a1', name: 'ډیمو مدیر', role: 'admin' } }) }));

const USERS = [
  { _id: 'a1', name: 'ډیمو مدیر', username: 'demo_admin', code: 'DMA', role: 'admin', active: true },
  { _id: 'o1', name: 'ډیمو کارکوونکی', username: 'demo_op', code: 'DM1', role: 'operator', active: true },
  { _id: 'o2', name: 'ډیمو پخوانی', username: 'demo_old', code: 'DM9', role: 'operator', active: false },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><ToastProvider><UsersPage /></ToastProvider></QueryClientProvider>);
}

describe('UsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiModule.api.getUsers.mockResolvedValue(USERS);
  });

  it('shows one on/off switch per user, matching their state', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('switch-demo_op')).toBeInTheDocument());
    expect(screen.getByTestId('switch-demo_op')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('switch-demo_old')).toHaveAttribute('aria-checked', 'false');
  });

  it('an admin cannot switch off their own account', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('switch-demo_admin')).toBeInTheDocument());
    const own = screen.getByTestId('switch-demo_admin');
    expect(own).toBeDisabled();
    expect(own).toHaveAttribute('title', 'تاسو نشئ کولی خپل حساب غیر فعال کړئ');
    fireEvent.click(own);
    expect(apiModule.api.patchUser).not.toHaveBeenCalled();
  });

  it('switching a user off sends active:false and shows a toast', async () => {
    apiModule.api.patchUser.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(screen.getByTestId('switch-demo_op')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('switch-demo_op'));
    await waitFor(() => expect(apiModule.api.patchUser).toHaveBeenCalledWith('o1', { active: false }));
    expect(await screen.findByText('کارونکی غیر فعال شو')).toBeInTheDocument();
  });

  it('switching a user on shows the enabled toast', async () => {
    apiModule.api.patchUser.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(screen.getByTestId('switch-demo_old')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('switch-demo_old'));
    await waitFor(() => expect(apiModule.api.patchUser).toHaveBeenCalledWith('o2', { active: true }));
    expect(await screen.findByText('کارونکی فعال شو')).toBeInTheDocument();
  });

  it('a server refusal is shown as an error toast', async () => {
    apiModule.api.patchUser.mockRejectedValue({ status: 400, error: 'ناسم معلومات' });
    renderPage();
    await waitFor(() => expect(screen.getByTestId('switch-demo_op')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('switch-demo_op'));
    expect(await screen.findByTestId('toast-error')).toHaveTextContent('ناسم معلومات');
  });

  it('adding a user from the inline row shows a toast and clears the row', async () => {
    apiModule.api.createUser.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('نوم')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('نوم'), { target: { value: 'ډیمو نوی' } });
    fireEvent.change(screen.getByLabelText('د کارونکي نوم'), { target: { value: 'demo_new' } });
    fireEvent.change(screen.getByLabelText('پټنوم'), { target: { value: 'demo-password-1' } });
    fireEvent.change(screen.getByLabelText('کوډ'), { target: { value: 'DMN' } });
    fireEvent.submit(screen.getByLabelText('نوم').closest('form'));
    await waitFor(() => expect(apiModule.api.createUser).toHaveBeenCalledWith({
      name: 'ډیمو نوی', username: 'demo_new', password: 'demo-password-1', code: 'DMN', role: 'operator',
    }));
    expect(await screen.findByText('کارونکی جوړ شو')).toBeInTheDocument();
    expect(screen.getByLabelText('نوم')).toHaveValue('');
  });

  it('a create error shows inline and as a toast', async () => {
    apiModule.api.createUser.mockRejectedValue({ status: 409, error: 'کوډ مخکې کارول شوی دی' });
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('نوم')).toBeInTheDocument());
    fireEvent.submit(screen.getByLabelText('نوم').closest('form'));
    await waitFor(() => expect(screen.getAllByText('کوډ مخکې کارول شوی دی')).toHaveLength(2));
  });

  it('resetting a password shows a toast', async () => {
    apiModule.api.patchUser.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'پټنوم بدلول' })).toHaveLength(3));
    fireEvent.click(screen.getAllByRole('button', { name: 'پټنوم بدلول' })[1]);
    fireEvent.change(screen.getByLabelText('نوی پټنوم'), { target: { value: 'another-demo-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'خوندي کړئ' }));
    await waitFor(() => expect(apiModule.api.patchUser).toHaveBeenCalledWith('o1', { password: 'another-demo-pass' }));
    expect(await screen.findByText('پټنوم بدل شو')).toBeInTheDocument();
  });
});
