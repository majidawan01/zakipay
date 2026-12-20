import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuth';
import NewReceiptPage from './NewReceiptPage';
import { ToastProvider } from '../components/Toast';
import { todayKabul } from '../lib/kabulDate';
import * as apiModule from '../api';

vi.mock('../api', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    api: {
      ...original.api,
      me: vi.fn().mockResolvedValue({ user: { _id: '1', name: 'Test', role: 'operator', code: 'KBL' } }),
      createReceipt: vi.fn(),
      getReceipt: vi.fn(),
    },
  };
});

function renderPage(initialEntries = ['/']) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <NewReceiptPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function getInput(name) {
  return document.querySelector(`[name="${name}"]`);
}

function fillForm() {
  fireEvent.change(getInput('senderName'), { target: { value: 'احمد خان' } });
  fireEvent.change(getInput('senderPhone'), { target: { value: '0700123456' } });
  fireEvent.change(getInput('receiverName'), { target: { value: 'محمد علي' } });
  fireEvent.change(getInput('receiverPhone'), { target: { value: '0700654321' } });
  fireEvent.change(getInput('province'), { target: { value: 'کابل' } });
  fireEvent.change(getInput('amount'), { target: { value: '1500' } });
  fireEvent.change(getInput('commission'), { target: { value: '50' } });
  fireEvent.change(getInput('amountInWords'), { target: { value: 'یو زر پنځه سوه' } });
}

describe('NewReceiptPage double-click protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the same clientRequestId on retry and disables the button while saving', async () => {
    let resolvers = [];
    apiModule.api.createReceipt.mockImplementation(() => {
      return new Promise((resolve, reject) => {
        resolvers.push({ resolve, reject });
      });
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText('نوی رسید')).toBeInTheDocument();
    });

    fillForm();

    fireEvent.click(screen.getByText('بیاکتنه'));

    await waitFor(() => {
      expect(screen.getByText('خوندي کول')).toBeInTheDocument();
    });

    const saveBtn = screen.getByText('خوندي کول');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(apiModule.api.createReceipt).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText('خوندي کیږي...')).toBeDisabled();

    const firstCallId = apiModule.api.createReceipt.mock.calls[0][0].clientRequestId;
    expect(firstCallId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    resolvers[0].reject({ status: 500, error: 'server error' });

    await waitFor(() => {
      expect(screen.getByText('خوندي کول')).not.toBeDisabled();
    });

    fireEvent.click(screen.getByText('خوندي کول'));

    await waitFor(() => {
      expect(apiModule.api.createReceipt).toHaveBeenCalledTimes(2);
    });

    const secondCallId = apiModule.api.createReceipt.mock.calls[1][0].clientRequestId;
    expect(secondCallId).toBe(firstCallId);
  });
});

describe('NewReceiptPage server refusals and reissue guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the server reason for a 409 instead of a network error', async () => {
    apiModule.api.createReceipt.mockRejectedValue({ status: 409, error: 'دا باطل رسید دمخه بیا صادر شوی دی' });
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.click(screen.getByText('بیاکتنه'));
    await waitFor(() => expect(screen.getByText('خوندي کول')).toBeInTheDocument());
    fireEvent.click(screen.getByText('خوندي کول'));
    await waitFor(() => {
      expect(screen.getByText('دا باطل رسید دمخه بیا صادر شوی دی')).toBeInTheDocument();
    });
    expect(screen.queryByText('د شبکې تېروتنه، بیا هڅه وکړئ')).not.toBeInTheDocument();
  });

  it('shows a network error only when the server cannot be reached', async () => {
    apiModule.api.createReceipt.mockRejectedValue(new TypeError('Failed to fetch'));
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.click(screen.getByText('بیاکتنه'));
    await waitFor(() => expect(screen.getByText('خوندي کول')).toBeInTheDocument());
    fireEvent.click(screen.getByText('خوندي کول'));
    await waitFor(() => {
      expect(screen.getByText('د شبکې تېروتنه، بیا هڅه وکړئ')).toBeInTheDocument();
    });
  });

  it('refuses to open a reissue form for a receipt that was already reissued', async () => {
    apiModule.api.getReceipt.mockResolvedValue({
      _id: 'a'.repeat(24),
      receiptNo: 'KBL-000001',
      status: 'voided',
      replacedBy: { _id: 'b'.repeat(24), receiptNo: 'KBL-000002' },
    });
    renderPage([`/?reissue=${'a'.repeat(24)}`]);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('دا باطل رسید دمخه بیا صادر شوی دی');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('KBL-000002');
    expect(screen.queryByText('بیاکتنه')).not.toBeInTheDocument();
  });

  it('refuses to reissue a receipt that is not voided', async () => {
    apiModule.api.getReceipt.mockResolvedValue({
      _id: 'c'.repeat(24),
      receiptNo: 'KBL-000003',
      status: 'issued',
    });
    renderPage([`/?reissue=${'c'.repeat(24)}`]);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('یوازې باطل شوي رسیدونه بیا صادر کیدلی شي');
    });
    expect(apiModule.api.createReceipt).not.toHaveBeenCalled();
  });
});

describe('NewReceiptPage date field and toasts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderWithToasts(initialEntries = ['/']) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <NewReceiptPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    );
  }

  it('shows today (Kabul) as YYYY-MM-DD in a text field', async () => {
    renderPage();
    const date = await screen.findByLabelText('نېټه');
    expect(date).toHaveAttribute('type', 'text');
    expect(date).toHaveValue(todayKabul());
    expect(date.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('an impossible date stops the review with an inline error', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.change(screen.getByLabelText('نېټه'), { target: { value: '2026-02-30' } });
    fireEvent.click(screen.getByText('بیاکتنه'));
    expect(await screen.findByText('نېټه باید په YYYY-MM-DD بڼه وي')).toBeInTheDocument();
    expect(screen.queryByText('خوندي کول')).not.toBeInTheDocument();
  });

  it('the typed date is sent as YYYY-MM-DD', async () => {
    apiModule.api.createReceipt.mockResolvedValue({ _id: 'x1' });
    renderWithToasts();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.change(screen.getByLabelText('نېټه'), { target: { value: '۲۰۲۶۱۲۰۱' } });
    fireEvent.click(screen.getByText('بیاکتنه'));
    fireEvent.click(await screen.findByText('خوندي کول'));
    await waitFor(() => expect(apiModule.api.createReceipt).toHaveBeenCalled());
    expect(apiModule.api.createReceipt.mock.calls[0][0].receiptDate).toBe('2026-12-01');
  });

  it('saving shows the "receipt saved" toast', async () => {
    apiModule.api.createReceipt.mockResolvedValue({ _id: 'x1' });
    renderWithToasts();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.click(screen.getByText('بیاکتنه'));
    fireEvent.click(await screen.findByText('خوندي کول'));
    expect(await screen.findByText('رسید خوندي شو')).toBeInTheDocument();
  });

  it('a failed save shows inline and as an error toast', async () => {
    apiModule.api.createReceipt.mockRejectedValue({ status: 400, error: 'ناسم معلومات' });
    renderWithToasts();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillForm();
    fireEvent.click(screen.getByText('بیاکتنه'));
    fireEvent.click(await screen.findByText('خوندي کول'));
    await waitFor(() => expect(screen.getAllByText('ناسم معلومات')).toHaveLength(2));
    expect(screen.getByTestId('toast-error')).toBeInTheDocument();
  });

  it('saving a reissue shows the "reissued" toast', async () => {
    apiModule.api.getReceipt.mockResolvedValue({
      _id: 'v'.repeat(24), receiptNo: 'DM1-000002', status: 'voided', receiptDate: '2026-12-04',
      sender: { name: 'ډیمو لیږونکی', phone: '0000-000-101' }, receiver: { name: 'ډیمو اخیستونکی', phone: '0000-000-201' },
      province: 'کابل', amountMinor: 250000, commissionMinor: 5000, currency: 'AFN', amountInWords: 'دوه زره پنځه سوه افغانۍ',
    });
    apiModule.api.createReceipt.mockResolvedValue({ _id: 'x2' });
    renderWithToasts([`/?reissue=${'v'.repeat(24)}`]);
    await waitFor(() => expect(screen.getByLabelText('لیږونکی نوم')).toHaveValue('ډیمو لیږونکی'));
    fireEvent.click(screen.getByText('بیاکتنه'));
    fireEvent.click(await screen.findByText('خوندي کول'));
    expect(await screen.findByText('نوی رسید د باطل شوي رسید پر ځای خوندي شو')).toBeInTheDocument();
    expect(apiModule.api.createReceipt.mock.calls[0][0].replacesReceiptId).toBe('v'.repeat(24));
  });
});

describe('NewReceiptPage review step layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function fillExample() {
    fillForm();
    fireEvent.change(getInput('amount'), { target: { value: '5000' } });
    fireEvent.change(getInput('commission'), { target: { value: '50' } });
    fireEvent.change(getInput('amountInWords'), { target: { value: 'پنځه زره افغانۍ' } });
  }

  it('shows the amount hero, the summary rows and a read-only receipt preview, and saves nothing yet', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillExample();
    fireEvent.click(screen.getByText('بیاکتنه'));
    await screen.findByText('خوندي کول');

    const hero = screen.getByTestId('review-hero');
    expect(hero).toHaveTextContent('5,000');
    expect(hero).toHaveTextContent('AFN');
    expect(hero).toHaveTextContent('افغانی');
    expect(hero).toHaveTextContent('پنځه زره افغانۍ');
    // commission is shown in the same currency as the amount
    expect(screen.getByTestId('review-commission').textContent.replace(/\s+/g, '')).toBe('50AFN');

    const summary = document.querySelector('.review-summary');
    for (const text of ['احمد خان', '0700123456', 'محمد علي', '0700654321', 'کابل', todayKabul(), '—']) {
      expect(summary).toHaveTextContent(text);
    }

    // the paper preview carries the same values, cannot be focused or changed, and has no receipt number yet
    const preview = document.querySelector('.review-preview .receipt-sheet');
    expect(preview).toBeInTheDocument();
    expect(preview.closest('[inert]')).not.toBeNull();
    const values = [...preview.querySelectorAll('input[type=text], input[type=tel]')].map((i) => i.value);
    expect(values).toEqual(expect.arrayContaining(['', 'احمد خان', '5,000', '50', 'پنځه زره افغانۍ']));
    expect(preview.querySelector('.currency-box.selected')).toHaveTextContent('افغانی');

    expect(apiModule.api.createReceipt).not.toHaveBeenCalled();
  });

  it('"back to edit" returns to the form with the typed values kept', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillExample();
    fireEvent.click(screen.getByText('بیاکتنه'));
    fireEvent.click(await screen.findByText('بېرته سمون ته'));
    expect(getInput('amount')).toHaveValue('5000');
    expect(getInput('senderName')).toHaveValue('احمد خان');
    expect(apiModule.api.createReceipt).not.toHaveBeenCalled();
  });

  it('a double click on Save sends one request', async () => {
    apiModule.api.createReceipt.mockImplementation(() => new Promise(() => {}));
    renderPage();
    await waitFor(() => expect(screen.getByText('نوی رسید')).toBeInTheDocument());
    fillExample();
    fireEvent.click(screen.getByText('بیاکتنه'));
    const save = (await screen.findByText('خوندي کول')).closest('button');
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(apiModule.api.createReceipt).toHaveBeenCalledTimes(1));
    expect(save).toBeDisabled();
    expect(screen.getByText('بېرته سمون ته').closest('button')).toBeDisabled();
  });
});
