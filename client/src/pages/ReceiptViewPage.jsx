import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import { fromMinor } from '../lib/money';
import { formatKabulDateTime } from '../lib/kabulDate';
import ReceiptSheet from '../components/ReceiptSheet';
import Icon from '../components/Icon';
import { useToast } from '../components/useToast';
import { StatusPill } from './HistoryPage';
import ps from '../i18n/ps';
import './ReceiptViewPage.css';

export default function ReceiptViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [voidDialogOpen, setVoidDialogOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [voiding, setVoiding] = useState(false);

  function fetchReceipt() {
    setLoading(true);
    api.getReceipt(id)
      .then((data) => { setReceipt(data); setNotFound(false); })
      .catch((err) => {
        if (err.status === 401) {
          navigate('/login', { replace: true });
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getReceipt(id)
      .then((data) => { if (!cancelled) setReceipt(data); })
      .catch((err) => {
        if (!cancelled) {
          if (err.status === 401) {
            navigate('/login', { replace: true });
          } else {
            setNotFound(true);
          }
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, navigate]);

  async function handleVoid() {
    if (voidReason.length < 3) {
      setVoidError('دلیل باید لږ تر لږه ۳ توري ولري');
      return;
    }
    setVoiding(true);
    setVoidError('');
    try {
      await api.voidReceipt(id, voidReason);
      setVoidDialogOpen(false);
      setVoidReason('');
      toast.success(ps.toast.receiptVoided);
      fetchReceipt();
    } catch (err) {
      const message = err.status === 409
        ? 'دا رسید دمخه باطل شوی دی'
        : (err.error || (err.status ? 'تېروتنه' : ps.common.networkError));
      setVoidError(message);
      toast.error(message);
    } finally {
      setVoiding(false);
    }
  }

  // Opened from the History "print" action (?print=1): print once the receipt is on screen, then drop
  // the parameter so a reload does not print again.
  const printRequested = searchParams.get('print') === '1';
  useEffect(() => {
    if (!printRequested || !receipt) return undefined;
    const timer = setTimeout(() => {
      window.print();
      setSearchParams({}, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [printRequested, receipt, setSearchParams]);

  if (loading) {
    return <div className="loading-state" dir="rtl" lang="ps">{ps.common.loading}</div>;
  }

  if (notFound) {
    return (
      <div className="page" dir="rtl" lang="ps">
        <div className="card not-found-card">
          <h2 className="card-title">رسید ونه موندل شو</h2>
          <p className="page-description">دا رسید شتون نلري یا تاسو ورته لاسرسی نلرئ.</p>
          <Link to="/" className="ui-btn ui-btn-primary">اصلي پاڼه</Link>
        </div>
      </div>
    );
  }

  const isVoided = receipt.status === 'voided';
  const isAdmin = user?.role === 'admin';
  const isOwner = user?.id === receipt.ownerId;
  const canVoid = isAdmin && !isVoided;
  const canReissue = isOwner && isVoided && !receipt.replacedBy;

  return (
    <div className="page receipt-view-page" dir="rtl" lang="ps">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">
            <span>{ps.pages.receipt.title}</span>
            <span className="ltr receipt-no-title">{receipt.receiptNo}</span>
            <StatusPill status={receipt.status} />
          </h1>
          <p className="page-description">{ps.pages.receipt.description}</p>
        </div>
      </div>

      {/* Wide screens: actions and void details beside the receipt; otherwise stacked as before. */}
      <div className="receipt-view-layout">
        <div className="receipt-view-side no-print">
          <div className="action-bar no-print" role="toolbar" aria-label={ps.pages.receipt.title}>
            <button type="button" className="ui-btn ui-btn-primary" onClick={() => window.print()}>
              <Icon name="printer" size={18} />
              <span>{ps.receipt.print}</span>
            </button>
            <Link to="/" className="ui-btn ui-btn-secondary">
              <Icon name="receiptPlus" size={18} />
              <span>{ps.receipt.newReceipt}</span>
            </Link>
            {canVoid && (
              <button type="button" className="ui-btn ui-btn-danger" onClick={() => { setVoidError(''); setVoidDialogOpen(true); }}>
                <Icon name="ban" size={18} />
                <span>{ps.receipt.void}</span>
              </button>
            )}
            {canReissue && (
              <Link to={`/?reissue=${receipt._id}`} className="ui-btn ui-btn-secondary">
                <Icon name="reissue" size={18} />
                <span>{ps.receipt.reissue}</span>
              </Link>
            )}
          </div>

          {isVoided && (
            <section className="card void-card no-print" aria-label="باطل شوی">
              <div className="void-grid">
                <div className="void-item">
                  <span className="void-label">دلیل:</span>
                  <span className="void-value">{receipt.voidReason}</span>
                </div>
                <div className="void-item">
                  <span className="void-label">باطل کوونکی:</span>
                  <span className="void-value">{receipt.voidedByName || '—'}</span>
                </div>
                <div className="void-item">
                  <span className="void-label">نېټه:</span>
                  <span className="void-value num">{receipt.voidedAt ? formatKabulDateTime(receipt.voidedAt) : ''}</span>
                </div>
                {receipt.replacedBy && (
                  <div className="void-item">
                    <span className="void-label">ځایناستی رسید:</span>
                    <Link to={`/receipts/${receipt.replacedBy._id}`} className="receipt-link ltr">
                      {receipt.replacedBy.receiptNo}
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}

          {receipt.replaces && (
            <div className="alert alert-info replaces-info no-print">
              <Icon name="reissue" size={18} />
              <span>
                د <Link to={`/receipts/${receipt.replaces._id}`} className="receipt-link ltr">{receipt.replaces.receiptNo}</Link> ځایناستی
              </span>
            </div>
          )}
        </div>

        <section className="card sheet-card">
          <ReceiptSheet
            readOnly
            voided={isVoided}
            data={{
              receiptNo: receipt.receiptNo,
              receiptDate: receipt.receiptDate,
              senderName: receipt.sender.name,
              senderPhone: receipt.sender.phone,
              receiverName: receipt.receiver.name,
              receiverPhone: receipt.receiver.phone,
              province: receipt.province,
              tazkiraNo: receipt.receiver.tazkiraNo || '',
              amount: fromMinor(receipt.amountMinor, '').replace(/\s+$/, ''),
              currency: receipt.currency,
              commission: fromMinor(receipt.commissionMinor, '').replace(/\s+$/, ''),
              amountInWords: receipt.amountInWords,
            }}
          />
        </section>
      </div>

      {/* Void dialog */}
      {voidDialogOpen && (
        <div className="modal-backdrop no-print" onClick={() => !voiding && setVoidDialogOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="void-title" dir="rtl" lang="ps" onClick={(e) => e.stopPropagation()}>
            <h3 id="void-title" className="modal-title">د رسید باطلول</h3>
            <p className="modal-text">
              ایا تاسو ډاډه یاست چې دا رسید باطلوئ؟ دلیل ولیکئ:
            </p>
            <textarea
              className="textarea"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="د باطلولو دلیل..."
              maxLength={300}
              rows={3}
              autoFocus
              aria-label="د باطلولو دلیل"
            />
            {voidError && <div className="alert alert-error void-error" role="alert">{voidError}</div>}
            <div className="modal-actions">
              <button
                type="button"
                className="ui-btn ui-btn-danger-solid"
                onClick={handleVoid}
                disabled={voiding}
              >
                {voiding ? 'باطلیږي...' : 'باطلول'}
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary"
                onClick={() => setVoidDialogOpen(false)}
                disabled={voiding}
              >
                لغوه
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
