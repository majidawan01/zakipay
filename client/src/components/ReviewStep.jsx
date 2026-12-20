import Icon from './Icon';
import ReceiptSheet from './ReceiptSheet';
import ps from '../i18n/ps';
import './ReviewStep.css';

const CURRENCY_LABELS = { AFN: 'افغانی', USD: 'ډالر', PKR: 'روپۍ' };

// Review before saving. Nothing is sent from here until "Save" (onSave) is pressed.
// Desktop: summary + actions on one side, the paper receipt preview (ReceiptSheet, read-only) on the other.
// Narrow screens: summary, preview, then the action bar sticky at the bottom.
export default function ReviewStep({ data, error, saving, onBack, onSave }) {
  const currencyLabel = CURRENCY_LABELS[data.currency] || data.currency;
  const rows = [
    { label: 'لیږونکی نوم', value: data.senderName },
    { label: 'د لیږونکي تلیفون', value: data.senderPhone, ltr: true },
    { label: 'اخیستونکی نوم', value: data.receiverName },
    { label: 'د اخیستونکي تلیفون', value: data.receiverPhone, ltr: true },
    { label: 'د اخیستونکي د تذکرې شمېره', value: data.tazkiraNo || '—', ltr: !!data.tazkiraNo },
    { label: 'ولایت', value: data.province },
    { label: 'نېټه', value: data.receiptDate, ltr: true },
  ];

  return (
    <div className="page review-step" dir="rtl" lang="ps">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">{ps.pages.review.title}</h1>
          <p className="page-description">{ps.pages.review.description}</p>
        </div>
      </div>

      <div className="review-layout">
        <section className="card review-summary" aria-labelledby="review-summary-title">
          <h2 id="review-summary-title" className="review-section-title">
            <Icon name="check" size={18} />
            <span>{ps.pages.reviewParts.summary}</span>
          </h2>

          <div className="review-hero" data-testid="review-hero">
            <span className="review-label">مقدار</span>
            <div className="review-hero-amount">
              <span className="review-amount num" dir="ltr">{data.amountNumber}</span>
              <span className="review-currency" title={currencyLabel}>
                <span className="review-currency-code ltr">{data.currency}</span>
                <span>{currencyLabel}</span>
              </span>
            </div>
            <span className="review-label review-words-label">مقدار په حروفو</span>
            <p className="review-words">{data.amountInWords}</p>
          </div>

          <dl className="review-list">
            {rows.map((r) => (
              <div className="review-row" key={r.label}>
                <dt className="review-label">{r.label}</dt>
                <dd className={`review-value${r.ltr ? ' num' : ''}`} dir={r.ltr ? 'ltr' : undefined}>{r.value}</dd>
              </div>
            ))}
            <div className="review-row review-row-commission">
              <dt className="review-label">کمیشن</dt>
              <dd className="review-value review-commission" data-testid="review-commission">
                <span className="num" dir="ltr">{data.commissionNumber}</span>
                <span className="review-currency-code ltr">{data.currency}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="card sheet-card review-preview" aria-labelledby="review-preview-title">
          <div className="review-preview-head">
            <h2 id="review-preview-title" className="review-section-title">
              <Icon name="eye" size={18} />
              <span>{ps.pages.reviewParts.preview}</span>
            </h2>
            <span className="review-preview-note">
              د رسید شمېره: {ps.receipt.numberPending}
            </span>
          </div>
          {/* Read-only picture of the paper receipt; every value is also in the summary for screen readers. */}
          <div className="review-sheet-wrap" inert aria-hidden="true">
            <ReceiptSheet
              readOnly
              data={{
                receiptNo: '',
                receiptDate: data.receiptDate,
                senderName: data.senderName,
                senderPhone: data.senderPhone,
                receiverName: data.receiverName,
                receiverPhone: data.receiverPhone,
                province: data.province,
                tazkiraNo: data.tazkiraNo || '',
                amount: data.amountNumber,
                currency: data.currency,
                commission: data.commissionNumber,
                amountInWords: data.amountInWords,
              }}
            />
          </div>
        </section>

        <div className="review-actions" data-testid="review-actions">
          {error && (
            <div className="alert alert-error review-error" role="alert">
              <Icon name="alert" size={18} />
              <span>{error}</span>
            </div>
          )}
          <div className="review-buttons">
            <button type="button" className="ui-btn ui-btn-primary review-save" onClick={onSave} disabled={saving}>
              <Icon name="check" size={20} />
              {saving ? 'خوندي کیږي...' : 'خوندي کول'}
            </button>
            <button type="button" className="ui-btn ui-btn-secondary review-back" onClick={onBack} disabled={saving}>
              <Icon name="chevronRight" size={18} />
              بېرته سمون ته
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
