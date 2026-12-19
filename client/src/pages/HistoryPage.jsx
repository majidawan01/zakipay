import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import { fromMinor } from '../lib/money';
import { isValidYmd } from '../lib/dateInput';
import DateInput from '../components/DateInput';
import Icon from '../components/Icon';
import ps from '../i18n/ps';
import './HistoryPage.css';

const t = ps.history;
const CURRENCY_CODES = ['AFN', 'USD', 'PKR'];

// Small round currency mark (inline SVG). "Rs" is used for the rupee so no special font is needed.
const CURRENCY_SYMBOL = { AFN: '؋', USD: '$', PKR: 'Rs' };
function CurrencyGlyph({ code }) {
  const sym = CURRENCY_SYMBOL[code];
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" className="currency-glyph" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19" className="currency-glyph-bg" />
      <circle cx="20" cy="20" r="14.5" className="currency-glyph-ring" />
      <text x="20" y={code === 'AFN' ? 26.5 : 25.5} textAnchor="middle" className="currency-glyph-text" fontSize={sym.length > 1 ? 13 : 18}>{sym}</text>
    </svg>
  );
}

export function StatusPill({ status }) {
  return status === 'voided'
    ? <span className="pill pill-voided">{ps.status.voided}</span>
    : <span className="pill pill-issued">{ps.status.issued}</span>;
}

export default function HistoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [currency, setCurrency] = useState('');
  const [status, setStatus] = useState('');
  const [userId, setUserId] = useState('');

  // A date filter is used only once it is a complete, real YYYY-MM-DD date.
  const fromOk = !from || isValidYmd(from);
  const toOk = !to || isValidYmd(to);

  const filters = {};
  if (q) filters.q = q;
  if (from && fromOk) filters.from = from;
  if (to && toOk) filters.to = to;
  if (currency) filters.currency = currency;
  if (status) filters.status = status;
  if (isAdmin && userId) filters.userId = userId;
  const listParams = { page, pageSize: 20, ...filters };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['receipts', listParams],
    queryFn: () => api.listReceipts(listParams),
    placeholderData: keepPreviousData,
  });

  // Totals always count VALID receipts only: the status filter is never sent, so the server's
  // summary leaves voided receipts out. With "voided only" selected there is nothing valid to add up.
  const { status: _statusNotSent, ...summaryFilters } = filters;
  const onlyVoided = status === 'voided';
  const { data: summary } = useQuery({
    queryKey: ['receiptSummary', summaryFilters],
    queryFn: () => api.getReceiptSummary(summaryFilters),
    enabled: !onlyVoided,
  });

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.getUsers(),
    enabled: isAdmin,
  });

  const change = (setter) => (value) => { setter(value); setPage(1); };
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 0;
  // One card per currency, always in the same order; a currency with no valid receipts shows 0.
  const stats = CURRENCY_CODES.map((code) => {
    const s = onlyVoided ? null : (summary || []).find((x) => x.currency === code);
    return { currency: code, count: s?.count ?? 0, totalAmount: s?.totalAmount ?? 0, totalCommission: s?.totalCommission ?? 0 };
  });
  // The currency with the most valid receipts gets a highlighted card (first one wins a tie; none if all 0).
  const maxCount = Math.max(...stats.map((x) => x.count));
  const leading = maxCount > 0 ? stats.find((x) => x.count === maxCount).currency : null;

  return (
    <div className="page history-page" dir="rtl" lang="ps">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">{ps.pages.history.title}</h1>
          <p className="page-description">{ps.pages.history.description}</p>
        </div>
      </div>

      <section className="card filters-card" aria-label={t.filters}>
        <div className={`filters-grid ${isAdmin ? 'with-user' : ''}`}>
          <div className="ui-field filter-search">
            <label className="field-label-ui" htmlFor="f-q">{t.search}</label>
            <div className="search-input">
              <Icon name="search" size={18} />
              <input
                id="f-q"
                type="search"
                className="input"
                placeholder={t.searchPlaceholder}
                value={q}
                onChange={(e) => change(setQ)(e.target.value)}
                maxLength={50}
              />
            </div>
          </div>
          <div className="ui-field filter-date">
            <label className="field-label-ui" htmlFor="f-from">{t.from}</label>
            <DateInput id="f-from" name="from" value={from} onChange={change(setFrom)} invalid={!fromOk} />
            {!fromOk && <span className="inline-error">{ps.date.invalid}</span>}
          </div>
          <div className="ui-field filter-date">
            <label className="field-label-ui" htmlFor="f-to">{t.to}</label>
            <DateInput id="f-to" name="to" value={to} onChange={change(setTo)} invalid={!toOk} />
            {!toOk && <span className="inline-error">{ps.date.invalid}</span>}
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="f-currency">{t.currency}</label>
            <div className="select-with-icon">
              <Icon name="coins" size={18} />
              <select id="f-currency" className="select" value={currency} onChange={(e) => change(setCurrency)(e.target.value)}>
                <option value="">{ps.common.all}</option>
                {CURRENCY_CODES.map((c) => <option key={c} value={c}>{t.currencies[c]}</option>)}
              </select>
            </div>
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="f-status">{t.status}</label>
            <div className="select-with-icon">
              <Icon name="filter" size={18} />
              <select id="f-status" className="select" value={status} onChange={(e) => change(setStatus)(e.target.value)}>
                <option value="">{ps.common.all}</option>
                <option value="issued">{t.statuses.issued}</option>
                <option value="voided">{t.statuses.voided}</option>
              </select>
            </div>
          </div>
          {isAdmin && (
            <div className="ui-field">
              <label className="field-label-ui" htmlFor="f-user">{t.user}</label>
              <div className="select-with-icon">
                <Icon name="user" size={18} />
                <select id="f-user" className="select" value={userId} onChange={(e) => change(setUserId)(e.target.value)}>
                  <option value="">{ps.common.all}</option>
                  {(users || []).map((u) => <option key={u._id} value={u._id}>{u.name} ({u.code})</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="totals" aria-label={t.totalsLabel}>
        <div className="stat-grid" data-testid="stat-cards">
          {stats.map((s) => (
            <div
              key={s.currency}
              className={`card stat-card ${s.currency === leading ? 'is-leading' : ''}`}
              data-currency={s.currency}
              data-testid={`stat-${s.currency}`}
            >
              <div className="stat-head">
                <CurrencyGlyph code={s.currency} />
                <span className="stat-label">{t.currencies[s.currency]}</span>
                <span className="stat-code">{s.currency}</span>
              </div>
              <div className="stat-caption">{t.validTotal}</div>
              <div className="stat-amount num">{fromMinor(s.totalAmount, s.currency)}</div>
              <div className="stat-lines">
                <div className="stat-line"><span>{t.count}</span><span className="num">{s.count}</span></div>
                <div className="stat-line"><span>{t.totalCommission}</span><span className="num">{fromMinor(s.totalCommission, s.currency)}</span></div>
              </div>
            </div>
          ))}
        </div>
        <p className="totals-note">{onlyVoided ? t.onlyVoidedShown : t.voidedExcluded}</p>
      </section>

      <section className="card card-flush results-card">
        {isLoading && <div className="loading-state">{ps.common.loading}</div>}
        {isError && <div className="alert alert-error results-error">{t.networkError}</div>}
        {data && data.items.length === 0 && !isLoading && <div className="empty-state">{t.empty}</div>}

        {data && data.items.length > 0 && (
          <div className="table-wrap">
            <table className="data-table stack-table history-table">
              <thead>
                <tr>
                  <th>{t.colNo}</th>
                  <th>{t.colDate}</th>
                  <th>{t.colSender}</th>
                  <th>{t.colReceiver}</th>
                  <th className="col-num">{t.colAmount}</th>
                  <th>{t.colStatus}</th>
                  <th className="col-actions">{t.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr
                    key={r._id}
                    className={`clickable-row ${r.status === 'voided' ? 'row-voided' : ''}`}
                    onClick={(e) => { if (!e.target.closest('a')) navigate(`/receipts/${r._id}`); }}
                  >
                    <td data-label={t.colNo}>
                      <Link className="receipt-link ltr" to={`/receipts/${r._id}`}>{r.receiptNo}</Link>
                    </td>
                    <td data-label={t.colDate}><span className="num">{r.receiptDate}</span></td>
                    <td data-label={t.colSender}>
                      <span className="party">
                        <span className="party-name">{r.sender.name}</span>
                        <span className="party-phone num">{r.sender.phone}</span>
                      </span>
                    </td>
                    <td data-label={t.colReceiver}>
                      <span className="party">
                        <span className="party-name">{r.receiver.name}</span>
                        <span className="party-phone num">{r.receiver.phone}</span>
                      </span>
                    </td>
                    <td data-label={t.colAmount} className="col-num">
                      <span className="amount num">{fromMinor(r.amountMinor, r.currency)}</span>
                    </td>
                    <td data-label={t.colStatus}><StatusPill status={r.status} /></td>
                    <td data-label={t.colActions} className="col-actions">
                      <span className="row-actions">
                        <Link to={`/receipts/${r._id}`} className="row-action" aria-label={`${t.view}: ${r.receiptNo}`}>
                          <Icon name="eye" size={17} />
                          <span>{t.view}</span>
                        </Link>
                        <Link to={`/receipts/${r._id}?print=1`} className="row-action" aria-label={`${ps.receipt.print}: ${r.receiptNo}`}>
                          <Icon name="printer" size={17} />
                          <span>{ps.receipt.print}</span>
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {data && data.total > 0 && (
        <nav className="pagination" aria-label="pagination">
          <button type="button" className="ui-btn ui-btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <Icon name="chevronRight" size={18} />
            <span>{t.prev}</span>
          </button>
          <span className="page-info num">{page} / {totalPages}</span>
          <button type="button" className="ui-btn ui-btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            <span>{t.next}</span>
            <Icon name="chevronLeft" size={18} />
          </button>
        </nav>
      )}
    </div>
  );
}
