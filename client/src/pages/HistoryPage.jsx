import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import { fromMinor } from '../lib/money';
import './HistoryPage.css';

const CURRENCIES = [
  { value: '', label: 'ټول' },
  { value: 'AFN', label: 'افغانی' },
  { value: 'USD', label: 'ډالر' },
  { value: 'PKR', label: 'روپۍ' },
];

const STATUSES = [
  { value: '', label: 'ټول' },
  { value: 'issued', label: 'صادر شوی' },
  { value: 'voided', label: 'باطل شوی' },
];

export default function HistoryPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [currency, setCurrency] = useState('');
  const [status, setStatus] = useState('');
  const [userId, setUserId] = useState('');

  const filterParams = useCallback(() => {
    const p = { page, pageSize: 20 };
    if (q) p.q = q;
    if (from) p.from = from;
    if (to) p.to = to;
    if (currency) p.currency = currency;
    if (status) p.status = status;
    if (user?.role === 'admin' && userId) p.userId = userId;
    return p;
  }, [page, q, from, to, currency, status, userId, user]);

  const summaryParams = useCallback(() => {
    const p = {};
    if (q) p.q = q;
    if (from) p.from = from;
    if (to) p.to = to;
    if (currency) p.currency = currency;
    if (status) p.status = status;
    if (user?.role === 'admin' && userId) p.userId = userId;
    return p;
  }, [q, from, to, currency, status, userId, user]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['receipts', filterParams()],
    queryFn: () => api.listReceipts(filterParams()),
    keepPreviousData: true,
  });

  const { data: summary } = useQuery({
    queryKey: ['receiptSummary', summaryParams()],
    queryFn: () => api.getReceiptSummary(summaryParams()),
  });

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.getUsers(),
    enabled: user?.role === 'admin',
  });

  function resetPage() { setPage(1); }

  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <div className="history-page" dir="rtl" lang="ps">
      <h2 className="history-title">تاریخچه</h2>

      {/* Filters */}
      <div className="history-filters">
        <div className="filter-group search-group">
          <label className="filter-label">لټون</label>
          <input
            type="text"
            className="filter-input"
            placeholder="نوم، تلیفون، د رسید شمېره..."
            value={q}
            onChange={(e) => { setQ(e.target.value); resetPage(); }}
            maxLength={50}
          />
        </div>
        <div className="filter-group">
          <label className="filter-label">له نېټې</label>
          <input
            type="date"
            className="filter-input"
            value={from}
            onChange={(e) => { setFrom(e.target.value); resetPage(); }}
          />
        </div>
        <div className="filter-group">
          <label className="filter-label">تر نېټې</label>
          <input
            type="date"
            className="filter-input"
            value={to}
            onChange={(e) => { setTo(e.target.value); resetPage(); }}
          />
        </div>
        <div className="filter-group">
          <label className="filter-label">اسعار</label>
          <select
            className="filter-select"
            value={currency}
            onChange={(e) => { setCurrency(e.target.value); resetPage(); }}
          >
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label className="filter-label">حالت</label>
          <select
            className="filter-select"
            value={status}
            onChange={(e) => { setStatus(e.target.value); resetPage(); }}
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        {user?.role === 'admin' && users?.length > 0 && (
          <div className="filter-group">
            <label className="filter-label">کارونکی</label>
            <select
              className="filter-select"
              value={userId}
              onChange={(e) => { setUserId(e.target.value); resetPage(); }}
            >
              <option value="">ټول</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>{u.name} ({u.code})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Summary */}
      {summary && summary.length > 0 && (
        <div className="history-summary">
          {summary.map((s) => (
            <div key={s.currency} className="summary-card">
              <div className="summary-currency">{s.currency}</div>
              <div className="summary-row">
                <span>تعداد:</span>
                <span className="summary-value">{s.count}</span>
              </div>
              <div className="summary-row">
                <span>مجموعه مقدار:</span>
                <span className="summary-value">{fromMinor(s.totalAmount, s.currency)}</span>
              </div>
              <div className="summary-row">
                <span>مجموعه کمیشن:</span>
                <span className="summary-value">{fromMinor(s.totalCommission, s.currency)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Loading / Error / Empty */}
      {isLoading && <div className="history-loading">لوډ کیږي...</div>}
      {isError && <div className="history-error">د شبکې تېروتنه</div>}

      {data && data.items.length === 0 && !isLoading && (
        <div className="history-empty">هیڅ رسید ونه موندل شو</div>
      )}

      {/* Table (desktop) */}
      {data && data.items.length > 0 && (
        <>
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>شمېره</th>
                  <th>نېټه</th>
                  <th>لیږونکی</th>
                  <th>اخیستونکی</th>
                  <th>مقدار</th>
                  <th>حالت</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r._id} className={r.status === 'voided' ? 'row-voided' : ''}>
                    <td>
                      <Link className="row-link" to={`/receipts/${r._id}`} dir="ltr">
                        {r.receiptNo}
                      </Link>
                    </td>
                    <td className="ltr-cell">{r.receiptDate}</td>
                    <td>{r.sender.name}</td>
                    <td>{r.receiver.name}</td>
                    <td className="amount-cell ltr-cell">
                      {fromMinor(r.amountMinor, r.currency)}
                    </td>
                    <td>
                      <span className={r.status === 'voided' ? 'status-voided' : 'status-issued'}>
                        {r.status === 'voided' ? 'باطل' : 'صادر'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Stacked cards (phone) */}
          <div className="history-cards">
            {data.items.map((r) => (
              <Link key={r._id} to={`/receipts/${r._id}`} className={`history-card ${r.status === 'voided' ? 'card-voided' : ''}`} style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
                <div className="history-card-header">
                  <span className="history-card-no" dir="ltr">{r.receiptNo}</span>
                  <span className="history-card-date">{r.receiptDate}</span>
                </div>
                <div className="history-card-row">
                  <span>لیږونکی: {r.sender.name}</span>
                  <span className={r.status === 'voided' ? 'status-voided' : 'status-issued'}>
                    {r.status === 'voided' ? 'باطل' : 'صادر'}
                  </span>
                </div>
                <div className="history-card-row">
                  <span>اخیستونکی: {r.receiver.name}</span>
                </div>
                <div className="history-card-amount">
                  {fromMinor(r.amountMinor, r.currency)}
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="history-pagination">
              <button
                className="page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                مخکینی
              </button>
              <span className="page-info">
                {page} / {totalPages}
              </span>
              <button
                className="page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                راتلونکی
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
