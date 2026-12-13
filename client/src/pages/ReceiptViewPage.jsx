import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import { fromMinor } from '../lib/money';
import { formatKabulDateTime } from '../lib/kabulDate';
import ReceiptSheet from '../components/ReceiptSheet';
import './ReceiptViewPage.css';

export default function ReceiptViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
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
      fetchReceipt();
    } catch (err) {
      if (err.status === 409) {
        setVoidError('دا رسید دمخه باطل شوی دی');
      } else {
        setVoidError(err.error || 'تېروتنه');
      }
    } finally {
      setVoiding(false);
    }
  }

  if (loading) {
    return <div className="loading-page" dir="rtl">لوډ کیږي...</div>;
  }

  if (notFound) {
    return (
      <div className="not-found-page" dir="rtl" lang="ps">
        <h2>رسید ونه موندل شو</h2>
        <p>دا رسید شتون نلري یا تاسو ورته لاسرسی نلرئ.</p>
        <Link to="/" className="btn btn-back-home">اصلي پاڼه</Link>
      </div>
    );
  }

  const isVoided = receipt.status === 'voided';
  const isAdmin = user?.role === 'admin';
  const isOwner = user?.id === receipt.ownerId;
  const canVoid = isAdmin && !isVoided;
  const canReissue = isOwner && isVoided && !receipt.replacedBy;

  return (
    <div className="receipt-view-page">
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

      {/* Void info panel */}
      {isVoided && (
        <div className="void-info no-print" dir="rtl" lang="ps">
          <div className="void-info-badge">باطل شوی</div>
          <div className="void-info-row">
            <span className="void-info-label">دلیل:</span>
            <span>{receipt.voidReason}</span>
          </div>
          <div className="void-info-row">
            <span className="void-info-label">باطل کوونکی:</span>
            <span>{receipt.voidedByName || '—'}</span>
          </div>
          <div className="void-info-row">
            <span className="void-info-label">نېټه:</span>
            <span dir="ltr">{receipt.voidedAt ? formatKabulDateTime(receipt.voidedAt) : ''}</span>
          </div>
          {receipt.replacedBy && (
            <div className="void-info-row">
              <span className="void-info-label">ځایناستی رسید:</span>
              <Link to={`/receipts/${receipt.replacedBy._id}`} className="void-link">
                {receipt.replacedBy.receiptNo}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Replaces link */}
      {receipt.replaces && (
        <div className="replaces-info no-print" dir="rtl" lang="ps">
          <span>د </span>
          <Link to={`/receipts/${receipt.replaces._id}`} className="void-link">
            {receipt.replaces.receiptNo}
          </Link>
          <span> ځایناستی</span>
        </div>
      )}

      <div className="receipt-view-actions no-print">
        <button type="button" className="btn btn-print" onClick={() => window.print()}>
          چاپ
        </button>
        {canVoid && (
          <button
            type="button"
            className="btn btn-void"
            onClick={() => setVoidDialogOpen(true)}
          >
            باطلول
          </button>
        )}
        {canReissue && (
          <Link
            to={`/?reissue=${receipt._id}`}
            className="btn btn-reissue"
          >
            بیا صادرول
          </Link>
        )}
        <Link to="/" className="btn btn-new-receipt">نوی رسید</Link>
      </div>

      {/* Void dialog */}
      {voidDialogOpen && (
        <div className="void-dialog-overlay" onClick={() => !voiding && setVoidDialogOpen(false)}>
          <div className="void-dialog" dir="rtl" lang="ps" onClick={(e) => e.stopPropagation()}>
            <h3 className="void-dialog-title">د رسید باطلول</h3>
            <p className="void-dialog-desc">
              ایا تاسو ډاډه یاست چې دا رسید باطلوئ؟ دلیل ولیکئ:
            </p>
            <textarea
              className="void-dialog-input"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="د باطلولو دلیل..."
              maxLength={300}
              rows={3}
            />
            {voidError && <div className="void-dialog-error">{voidError}</div>}
            <div className="void-dialog-actions">
              <button
                type="button"
                className="btn btn-cancel"
                onClick={() => setVoidDialogOpen(false)}
                disabled={voiding}
              >
                لغوه
              </button>
              <button
                type="button"
                className="btn btn-confirm-void"
                onClick={handleVoid}
                disabled={voiding}
              >
                {voiding ? 'باطلیږي...' : 'باطلول'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
