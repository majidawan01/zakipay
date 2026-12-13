import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import DemoBanner, { DEMO_TEXT_EN, DEMO_TEXT_PS } from './DemoBanner';
import * as apiModule from '../api';

vi.mock('../api', () => ({ api: { meta: vi.fn() } }));

function renderBanner() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><DemoBanner /></QueryClientProvider>);
}

describe('DemoBanner', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the Pashto and English warning in demo mode', async () => {
    apiModule.api.meta.mockResolvedValue({ demo: true });
    renderBanner();
    await waitFor(() => expect(screen.getByTestId('demo-banner')).toBeInTheDocument());
    expect(screen.getByText(DEMO_TEXT_EN)).toBeInTheDocument();
    expect(screen.getByText(DEMO_TEXT_PS)).toHaveAttribute('dir', 'rtl');
    expect(DEMO_TEXT_EN).toBe('DEMO ONLY - fake data, do not enter real information');
  });

  it('is marked no-print so it never appears on a printed receipt', async () => {
    apiModule.api.meta.mockResolvedValue({ demo: true });
    renderBanner();
    await waitFor(() => expect(screen.getByTestId('demo-banner')).toHaveClass('no-print'));
  });

  it('shows nothing when demo mode is off', async () => {
    apiModule.api.meta.mockResolvedValue({ demo: false });
    renderBanner();
    await waitFor(() => expect(apiModule.api.meta).toHaveBeenCalled());
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });

  it('shows nothing if the server cannot be asked', async () => {
    apiModule.api.meta.mockRejectedValue({ status: 404 });
    renderBanner();
    await waitFor(() => expect(apiModule.api.meta).toHaveBeenCalled());
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });
});
