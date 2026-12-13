import ZakiPayLogo from './ZakiPayLogo'
import './ReceiptSheet.css'

const CURRENCIES = [
  { value: 'AFN', label: 'افغانی' },
  { value: 'USD', label: 'ډالر' },
  { value: 'PKR', label: 'روپۍ' },
]

export default function ReceiptSheet({ readOnly = false, data = {}, voided = false }) {
  const form = data;

  return (
    <div className="receipt-sheet" dir="rtl" lang="ps">
      {voided && (
        <div className="voided-watermark" aria-hidden="true">
          <span className="voided-text-ps">باطل شوی</span>
          <span className="voided-text-en">VOIDED</span>
        </div>
      )}
      <div className="green-bar"></div>
      {/* Header */}
      <header className="receipt-header">
        <div className="header-right">
          <h1 className="receipt-title">د حوالي رسید</h1>
          <span className="receipt-subtitle">HAWALA RECEIPT</span>
        </div>
        <div className="header-left">
          <ZakiPayLogo />
        </div>
      </header>

      {/* Receipt number and date row */}
      <div className="field-row">
        <div className="field">
          <label className="field-label">د رسید شمېره</label>
          <input
            type="text"
            value={form.receiptNo || ''}
            readOnly
            className="field-input ltr-input"
          />
        </div>
        <div className="field">
          <label className="field-label">نېټه</label>
          <input
            type={readOnly ? 'text' : 'date'}
            value={form.receiptDate || ''}
            readOnly
            className="field-input ltr-input"
          />
        </div>
      </div>

      <hr className="divider" />

      {/* Sender row */}
      <div className="field-row">
        <div className="field">
          <label className="field-label">لیږونکی نوم</label>
          <input
            type="text"
            value={form.senderName || ''}
            readOnly
            className="field-input"
          />
        </div>
        <div className="field">
          <label className="field-label">د لیږونکي تلیفون</label>
          <input
            type="tel"
            value={form.senderPhone || ''}
            readOnly
            className="field-input ltr-input"
            dir="ltr"
          />
        </div>
      </div>

      <hr className="divider" />

      {/* Receiver row */}
      <div className="field-row">
        <div className="field">
          <label className="field-label">اخیستونکی نوم</label>
          <input
            type="text"
            value={form.receiverName || ''}
            readOnly
            className="field-input"
          />
        </div>
        <div className="field">
          <label className="field-label">د اخیستونکي تلیفون</label>
          <input
            type="tel"
            value={form.receiverPhone || ''}
            readOnly
            className="field-input ltr-input"
            dir="ltr"
          />
        </div>
      </div>

      <hr className="divider" />

      {/* Province and tazkira row */}
      <div className="field-row">
        <div className="field">
          <label className="field-label">ولایت</label>
          <input
            type="text"
            value={form.province || ''}
            readOnly
            className="field-input"
          />
        </div>
        <div className="field">
          <label className="field-label">د اخیستونکي د تذکرې شمېره</label>
          <input
            type="text"
            value={form.tazkiraNo || ''}
            readOnly
            className="field-input ltr-input"
            dir="ltr"
          />
        </div>
      </div>

      <hr className="divider" />

      {/* Amount, currency, commission row */}
      <div className="money-row">
        <div className="money-field amount-field">
          <label className="field-label">مقدار</label>
          <input
            type="text"
            value={form.amount || ''}
            readOnly
            className="field-input amount-input ltr-input"
            dir="ltr"
          />
        </div>

        <div className="money-field currency-field">
          <label className="field-label">اسعار</label>
          <div className="currency-radios">
            {CURRENCIES.map((c) => (
              <label
                key={c.value}
                className={`currency-box ${form.currency === c.value ? 'selected' : ''}`}
              >
                <input
                  type="radio"
                  name="currency"
                  value={c.value}
                  checked={form.currency === c.value}
                  readOnly
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="money-field commission-field">
          <label className="field-label">کمیشن</label>
          <input
            type="text"
            value={form.commission || ''}
            readOnly
            className="field-input ltr-input"
            dir="ltr"
          />
        </div>
      </div>

      {/* Amount in words */}
      <div className="words-row">
        <label className="field-label">مقدار په حروفو</label>
        <input
          type="text"
          value={form.amountInWords || ''}
          readOnly
          className="field-input words-input"
        />
      </div>

      <hr className="divider" />

      {/* Stamp area */}
      <div className="stamp-area">
        <div className="stamp-circle"></div>
        <span className="stamp-label">د مهر ځای</span>
      </div>
    </div>
  )
}
