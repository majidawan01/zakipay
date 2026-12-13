import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import './DemoBanner.css';

export const DEMO_TEXT_PS = 'یوازې ډیمو — جعلي معلومات دي، ریښتیني معلومات مه لیکئ';
export const DEMO_TEXT_EN = 'DEMO ONLY - fake data, do not enter real information';

// Shown at the top of every page (login included) when the server runs with DEMO_MODE=true.
// Hidden when printing, so it never appears on a receipt.
export default function DemoBanner() {
  const { data } = useQuery({
    queryKey: ['meta'],
    queryFn: api.meta,
    staleTime: Infinity,
    retry: false,
  });
  if (!data?.demo) return null;

  return (
    <div className="demo-banner no-print" role="alert" data-testid="demo-banner">
      <span className="demo-banner-ps" dir="rtl" lang="ps">{DEMO_TEXT_PS}</span>
      <span className="demo-banner-en" dir="ltr" lang="en">{DEMO_TEXT_EN}</span>
    </div>
  );
}
