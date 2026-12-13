import Icon from './Icon';
import ps from '../i18n/ps';
import './ReviewStep.css';

const CURRENCY_LABELS = { AFN: 'افغانی', USD: 'ډالر', PKR: 'روپۍ' };

export default function ReviewStep({ data, error, saving, onBack, onSave }) {
  return (
    <div className="page review-step" dir="rtl" lang="ps">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">{ps.pages.review.title}</h1>
          <p className="page-description">{ps.pages.review.description}</p>
        </div>
      </div>

      <section className="card review-card">
        <div className="review-highlight">
          <div className="review-highlight-item">
            <span className="review-label">مقدار:</span>
            <span className="review-amount num">{data.amountFormatted}</span>
          </div>
          <div className="review-highlight-item">
            <span className="review-label">مقدار په حروفو:</span>
            <span className="review-words">{data.amountInWords}</span>
          </div>
        </div>

        <dl className="review-list">
          <div className="review-row">
            <dt className="review-label">لیږونکی:</dt>
            <dd className="review-value">{data.senderName} — <span className="num">{data.senderPhone}</span></dd>
          </div>
          <div className="review-row">
            <dt className="review-label">اخیستونکی:</dt>
            <dd className="review-value">{data.receiverName} — <span className="num">{data.receiverPhone}</span></dd>
          </div>
          <div className="review-row">
            <dt className="review-label">ولایت:</dt>
            <dd className="review-value">{data.province}</dd>
          </div>
          <div className="review-row">
            <dt className="review-label">اسعار:</dt>
            <dd className="review-value">{CURRENCY_LABELS[data.currency] || data.currency}</dd>
          </div>
          <div className="review-row">
            <dt className="review-label">کمیشن:</dt>
            <dd className="review-value"><span className="num">{data.commissionFormatted}</span></dd>
          </div>
        </dl>

        {error && (
          <div className="alert alert-error review-error" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="review-actions">
          <button type="button" className="ui-btn ui-btn-primary" onClick={onSave} disabled={saving}>
            <Icon name="check" size={18} />
            {saving ? 'خوندي کیږي...' : 'خوندي کول'}
          </button>
          <button type="button" className="ui-btn ui-btn-secondary" onClick={onBack} disabled={saving}>
            بېرته سمون ته
          </button>
        </div>
      </section>
    </div>
  );
}
