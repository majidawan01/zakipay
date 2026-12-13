import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuth';
import NewReceiptPage from './NewReceiptPage';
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
