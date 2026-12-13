import './ReviewStep.css';

const CURRENCY_LABELS = { AFN: 'افغانی', USD: 'ډالر', PKR: 'روپۍ' };

export default function ReviewStep({ data, error, saving, onBack, onSave }) {
  return (
    <div className="review-step" dir="rtl" lang="ps">
      <h2 className="review-title">بیاکتنه</h2>
      <p className="review-subtitle">مهرباني وکړئ معلومات وڅیړئ</p>

      <div className="review-card">
        <div className="review-row">
          <span className="review-label">لیږونکی:</span>
          <span className="review-value">{data.senderName} — {data.senderPhone}</span>
        </div>
        <div className="review-row">
          <span className="review-label">اخیستونکی:</span>
          <span className="review-value">{data.receiverName} — {data.receiverPhone}</span>
        </div>
        <div className="review-row">
          <span className="review-label">ولایت:</span>
          <span className="review-value">{data.province}</span>
        </div>
        <div className="review-row amount-row">
          <span className="review-label">مقدار:</span>
          <span className="review-value review-amount">{data.amountFormatted}</span>
        </div>
        <div className="review-row">
          <span className="review-label">اسعار:</span>
          <span className="review-value">{CURRENCY_LABELS[data.currency] || data.currency}</span>
        </div>
        <div className="review-row">
          <span className="review-label">کمیشن:</span>
          <span className="review-value">{data.commissionFormatted}</span>
        </div>
        <div className="review-row words-row">
          <span className="review-label">مقدار په حروفو:</span>
          <span className="review-value review-words">{data.amountInWords}</span>
        </div>
      </div>

      {error && <div className="review-error">{error}</div>}

      <div className="review-actions">
        <button type="button" className="btn btn-back" onClick={onBack} disabled={saving}>
          بېرته سمون ته
        </button>
        <button
          type="button"
          className="btn btn-save"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? 'خوندي کیږي...' : 'خوندي کول'}
        </button>
      </div>
    </div>
  );
}
