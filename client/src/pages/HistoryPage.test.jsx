import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import HistoryPage from './HistoryPage';
import * as apiModule from '../api';

vi.mock('../api', () => ({ api: { listReceipts: vi.fn(), getReceiptSummary: vi.fn(), getUsers: vi.fn() } }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'o1', name: 'x', role: 'operator' } }) }));

const ITEMS = [
  { _id: 'r1', receiptNo: 'DM1-000001', receiptDate: '2026-12-04', sender: { name: 'ډیمو لیږونکی 1', phone: '0000****01' }, receiver: { name: 'ډیمو اخیستونکی 1', phone: '0000****02' }, amountMinor: 100000, currency: 'AFN', status: 'issued' },
  { _id: 'r2', receiptNo: 'DM1-000002', receiptDate: '2026-12-05', sender: { name: 'ډیمو لیږونکی 2', phone: '0000****03' }, receiver: { name: 'ډیمو اخیستونکی 2', phone: '0000****04' }, amountMinor: 25075, currency: 'USD', status: 'voided' },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><HistoryPage /></MemoryRouter></QueryClientProvider>);
}

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiModule.api.listReceipts.mockResolvedValue({ items: ITEMS, total: 2, page: 1, pageSize: 20 });
    apiModule.api.getReceiptSummary.mockResolvedValue([
      { currency: 'USD', count: 1, totalAmount: 25075, totalCommission: 300 },
      { currency: 'AFN', count: 3, totalAmount: 380050, totalCommission: 8500 },
    ]);
  });

  it('shows one stat card per currency, never mixed', async () => {
    renderPage();
    const cards = await screen.findAllByText(/^(AFN|USD|PKR)$/, { selector: '.stat-code' });
    expect(cards.map((c) => c.textContent)).toEqual(['AFN', 'USD']);
    const afn = cards[0].closest('.stat-card');
    expect(within(afn).getByText('3,800.50 AFN')).toBeInTheDocument();
    expect(within(afn).queryByText(/USD/)).not.toBeInTheDocument();
  });

  it('shows status pills: issued green, voided red', async () => {
    renderPage();
    await screen.findByText('DM1-000002');
    expect(screen.getByText('صادر')).toHaveClass('pill-issued');
    expect(screen.getByText('باطل')).toHaveClass('pill-voided');
  });

  it('date filters show YYYY-MM-DD text fields, not the browser date format', async () => {
    renderPage();
    const from = await screen.findByLabelText('له نېټې');
    expect(from).toHaveAttribute('type', 'text');
    expect(from).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    fireEvent.change(from, { target: { value: '20261201' } });
    expect(from).toHaveValue('2026-12-01');
    await waitFor(() => expect(apiModule.api.listReceipts).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-12-01' })));
  });

  it('an unfinished or impossible date is not sent and shows an inline error', async () => {
    renderPage();
    const to = await screen.findByLabelText('تر نېټې');
    fireEvent.change(to, { target: { value: '2026-02-30' } });
    expect(await screen.findByText('نېټه باید په YYYY-MM-DD بڼه وي')).toBeInTheDocument();
    for (const call of apiModule.api.listReceipts.mock.calls) expect(call[0].to).toBeUndefined();
  });

  it('receipt dates in the table are YYYY-MM-DD', async () => {
    renderPage();
    expect(await screen.findByText('2026-12-04')).toBeInTheDocument();
  });
});
