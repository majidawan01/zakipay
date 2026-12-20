import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from '../components/Toast';
import ReceiptViewPage from './ReceiptViewPage';
import * as apiModule from '../api';

vi.mock('../api', () => ({ api: { getReceipt: vi.fn(), voidReceipt: vi.fn() } }));
const auth = { user: null };
vi.mock('../hooks/useAuth', () => ({ useAuth: () => auth }));

const RECEIPT = {
  _id: 'r1', ownerId: 'o1', receiptNo: 'DM1-000001', receiptDate: '2026-12-04', status: 'issued',
  sender: { name: 'ډیمو لیږونکی', phone: '0000-000-101' },
  receiver: { name: 'ډیمو اخیستونکی', phone: '0000-000-201', tazkiraNo: 'DEMO-0001' },
  province: 'کابل', amountMinor: 100000, commissionMinor: 2000, currency: 'AFN', amountInWords: 'یو زر افغانۍ',
};

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/receipts/r1']}>
        <Routes><Route path="/receipts/:id" element={<ReceiptViewPage />} /></Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('ReceiptViewPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the receipt date as YYYY-MM-DD, the status pill and the action bar', async () => {
    auth.user = { id: 'o1', role: 'operator' };
    apiModule.api.getReceipt.mockResolvedValue(RECEIPT);
    renderPage();
    expect(await screen.findByDisplayValue('2026-12-04')).toHaveAttribute('type', 'text');
    expect(screen.getByText('صادر')).toHaveClass('pill-issued');
    expect(screen.getByRole('button', { name: 'چاپ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'نوی رسید' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'باطلول' })).not.toBeInTheDocument();
  });

  it('keeps the actions in a side column that is not printed, and the receipt sheet outside it', async () => {
    auth.user = { id: 'o1', role: 'operator' };
    apiModule.api.getReceipt.mockResolvedValue(RECEIPT);
    renderPage();
    await screen.findByDisplayValue('2026-12-04');
    const side = document.querySelector('.receipt-view-layout > .receipt-view-side');
    expect(side).toHaveClass('no-print');
    expect(side).toContainElement(screen.getByRole('button', { name: 'چاپ' }));
    const sheet = document.querySelector('.receipt-sheet');
    expect(side).not.toContainElement(sheet);
    expect(document.querySelector('.receipt-view-layout')).toContainElement(sheet);
  });

  it('admin voids with a reason and gets a success toast', async () => {
    auth.user = { id: 'a1', role: 'admin' };
    apiModule.api.getReceipt.mockResolvedValueOnce(RECEIPT).mockResolvedValue({ ...RECEIPT, status: 'voided', voidReason: 'ډیمو' });
    apiModule.api.voidReceipt.mockResolvedValue({});
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'باطلول' }));
    fireEvent.change(screen.getByLabelText('د باطلولو دلیل'), { target: { value: 'ډیمو دلیل' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'باطلول' }).at(-1));
    await waitFor(() => expect(apiModule.api.voidReceipt).toHaveBeenCalledWith('r1', 'ډیمو دلیل'));
    expect(await screen.findByText('رسید باطل شو')).toBeInTheDocument();
    expect(await screen.findByText('باطل')).toHaveClass('pill-voided');
  });

  it('a failed void shows inline and as an error toast', async () => {
    auth.user = { id: 'a1', role: 'admin' };
    apiModule.api.getReceipt.mockResolvedValue(RECEIPT);
    apiModule.api.voidReceipt.mockRejectedValue({ status: 409 });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'باطلول' }));
    fireEvent.change(screen.getByLabelText('د باطلولو دلیل'), { target: { value: 'ډیمو دلیل' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'باطلول' }).at(-1));
    await waitFor(() => expect(screen.getAllByText('دا رسید دمخه باطل شوی دی')).toHaveLength(2));
    expect(screen.getByTestId('toast-error')).toBeInTheDocument();
  });

  it('the owner of a voided receipt sees Reissue', async () => {
    auth.user = { id: 'o1', role: 'operator' };
    apiModule.api.getReceipt.mockResolvedValue({ ...RECEIPT, status: 'voided', voidReason: 'ډیمو' });
    renderPage();
    expect(await screen.findByRole('link', { name: 'بیا صادرول' })).toHaveAttribute('href', '/?reissue=r1');
  });

  it('opened from the History print action (?print=1) it prints once the receipt is loaded', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    auth.user = { id: 'o1', role: 'operator' };
    apiModule.api.getReceipt.mockResolvedValue(RECEIPT);
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/receipts/r1?print=1']}>
          <Routes><Route path="/receipts/:id" element={<ReceiptViewPage />} /></Routes>
        </MemoryRouter>
      </ToastProvider>,
    );
    await screen.findByDisplayValue('2026-12-04');
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    expect(print).toHaveBeenCalledTimes(1); // only once, even after the parameter is removed
    print.mockRestore();
  });

  it('does not print when opened normally', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    auth.user = { id: 'o1', role: 'operator' };
    apiModule.api.getReceipt.mockResolvedValue(RECEIPT);
    renderPage();
    await screen.findByDisplayValue('2026-12-04');
    await new Promise((r) => setTimeout(r, 400));
    expect(print).not.toHaveBeenCalled();
    print.mockRestore();
  });
});
