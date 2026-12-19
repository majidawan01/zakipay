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

  it('shows exactly one card per currency (AFN, USD, PKR), never mixed; missing ones show 0', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('stat-AFN')).toHaveTextContent('3,800.50 AFN'));
    const codes = [...document.querySelectorAll('.stat-code')].map((c) => c.textContent);
    expect(codes).toEqual(['AFN', 'USD', 'PKR']);
    const afn = screen.getByTestId('stat-AFN');
    expect(afn).toHaveTextContent('3');
    expect(afn).toHaveTextContent('85 AFN');
    expect(within(afn).queryByText(/USD|PKR/)).not.toBeInTheDocument();
    const usd = screen.getByTestId('stat-USD');
    expect(usd).toHaveTextContent('250.75 USD');
    expect(within(usd).queryByText(/AFN|PKR/)).not.toBeInTheDocument();
    const pkr = screen.getByTestId('stat-PKR');
    expect(pkr).toHaveTextContent('0 PKR');
    expect(pkr).toHaveTextContent('0');
  });

  it('totals ask the server for valid receipts only: the status filter is never sent', async () => {
    renderPage();
    await screen.findByText('DM1-000001');
    fireEvent.change(screen.getByLabelText('حالت'), { target: { value: 'issued' } });
    fireEvent.change(screen.getByLabelText('اسعار'), { target: { value: 'USD' } });
    await waitFor(() => expect(apiModule.api.getReceiptSummary).toHaveBeenLastCalledWith({ currency: 'USD' }));
    for (const [params] of apiModule.api.getReceiptSummary.mock.calls) expect(params).not.toHaveProperty('status');
    // the list itself still uses the status filter
    await waitFor(() => expect(apiModule.api.listReceipts).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'issued', currency: 'USD' })));
    expect(screen.getByText('باطل شوي رسیدونه په دې مجموعو کې نه شمېرل کیږي.')).toBeInTheDocument();
  });

  it('with "voided only" selected, no voided sums are shown: every card is 0', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('stat-AFN')).toHaveTextContent('3,800.50 AFN'));
    const callsBefore = apiModule.api.getReceiptSummary.mock.calls.length;
    fireEvent.change(screen.getByLabelText('حالت'), { target: { value: 'voided' } });
    await waitFor(() => expect(screen.getByTestId('stat-AFN')).toHaveTextContent('0 AFN'));
    expect(screen.getByTestId('stat-USD')).toHaveTextContent('0 USD');
    expect(screen.getByTestId('stat-PKR')).toHaveTextContent('0 PKR');
    expect(apiModule.api.getReceiptSummary.mock.calls.length).toBe(callsBefore);
    expect(screen.getByText('اوس یوازې باطل شوي رسیدونه ښودل کیږي، نو د سمو رسیدونو مجموعه صفر ده.')).toBeInTheDocument();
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

  it('highlights the card of the currency with the most valid receipts', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('stat-AFN')).toHaveTextContent('3,800.50 AFN'));
    expect(screen.getByTestId('stat-AFN')).toHaveClass('is-leading');
    expect(screen.getByTestId('stat-USD')).not.toHaveClass('is-leading');
    expect(screen.getByTestId('stat-PKR')).not.toHaveClass('is-leading');
  });

  it('highlights no card when there are no valid receipts at all', async () => {
    apiModule.api.getReceiptSummary.mockResolvedValue([]);
    renderPage();
    await screen.findByText('DM1-000001');
    await waitFor(() => expect(apiModule.api.getReceiptSummary).toHaveBeenCalled());
    expect(document.querySelectorAll('.stat-card.is-leading')).toHaveLength(0);
  });

  it('each row has View and Print actions that open the receipt', async () => {
    renderPage();
    await screen.findByText('DM1-000001');
    expect(screen.getByRole('link', { name: 'کتل: DM1-000001' })).toHaveAttribute('href', '/receipts/r1');
    expect(screen.getByRole('link', { name: 'چاپ: DM1-000001' })).toHaveAttribute('href', '/receipts/r1?print=1');
    expect(screen.getByRole('link', { name: 'چاپ: DM1-000002' })).toHaveAttribute('href', '/receipts/r2?print=1');
  });

  it('status shows only the two states, as a dot plus label', async () => {
    renderPage();
    await screen.findByText('DM1-000001');
    const labels = [...document.querySelectorAll('.history-table .pill')].map((p) => p.textContent);
    expect(labels).toEqual(['صادر', 'باطل']);
  });
});
