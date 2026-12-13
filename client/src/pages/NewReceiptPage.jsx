import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { todayKabul } from '../lib/kabulDate';
import { toMinor, fromMinor } from '../lib/money';
import { PROVINCES } from '../../../server/src/lib/provinces.js';
import { api } from '../api';
import ReviewStep from '../components/ReviewStep';
import './NewReceiptPage.css';

const CURRENCIES = [
  { value: 'AFN', label: 'افغانی' },
  { value: 'USD', label: 'ډالر' },
  { value: 'PKR', label: 'روپۍ' },
];

function NewReceiptForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reissueId, setReissueId] = useState(null);
  const [reissueNo, setReissueNo] = useState(null);
  const [prefillDone, setPrefillDone] = useState(false);
  const [reissueBlocked, setReissueBlocked] = useState(null);
  const clientRequestIdRef = useRef(uuidv4());

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      receiptDate: todayKabul(),
      senderName: '',
      senderPhone: '',
      receiverName: '',
      receiverPhone: '',
      province: '',
      tazkiraNo: '',
      amount: '',
      currency: 'AFN',
      commission: '',
      amountInWords: '',
    },
  });

  useEffect(() => {
    const rid = searchParams.get('reissue');
    if (!rid || prefillDone) return;
    api.getReceipt(rid)
      .then((r) => {
        // Only a voided receipt that has not been replaced yet can be reissued.
        if (r.status !== 'voided' || r.replacedBy) {
          setReissueBlocked({
            receiptNo: r.receiptNo,
            message: r.replacedBy
              ? 'دا باطل رسید دمخه بیا صادر شوی دی'
              : 'یوازې باطل شوي رسیدونه بیا صادر کیدلی شي',
            replacedBy: r.replacedBy || null,
          });
          setPrefillDone(true);
          return;
        }
        setReissueId(r._id);
        setReissueNo(r.receiptNo);
        clientRequestIdRef.current = uuidv4();
        reset({
          receiptDate: todayKabul(),
          senderName: r.sender.name,
          senderPhone: r.sender.phone,
          receiverName: r.receiver.name,
          receiverPhone: r.receiver.phone,
          province: r.province,
          tazkiraNo: r.receiver.tazkiraNo || '',
          amount: fromMinor(r.amountMinor, '').replace(/\s+$/, ''),
          currency: r.currency,
          commission: fromMinor(r.commissionMinor, '').replace(/\s+$/, ''),
          amountInWords: r.amountInWords,
        });
        setPrefillDone(true);
      })
      .catch(() => {
        setPrefillDone(true);
      });
  }, [searchParams, prefillDone, reset]);

  const formValues = watch();

  function validateAmount(val) {
    const result = toMinor(val);
    if (!result.ok) return 'ناسم مقدار';
    return true;
  }

  function validateCommission(val) {
    const result = toMinor(val, { allowZero: true });
    if (!result.ok) return 'ناسم کمیشن';
    return true;
  }

  function onReview() {
    setError('');
    setReviewing(true);
  }

  function onBackToEdit() {
    setReviewing(false);
  }

  async function onSave() {
    if (saving) return;
    setSaving(true);
    setError('');

    const v = formValues;
    const body = {
      receiptDate: v.receiptDate,
      sender: { name: v.senderName, phone: v.senderPhone },
      receiver: {
        name: v.receiverName,
        phone: v.receiverPhone,
        ...(v.tazkiraNo ? { tazkiraNo: v.tazkiraNo } : {}),
      },
      province: v.province,
      amount: v.amount,
      commission: v.commission,
      currency: v.currency,
      amountInWords: v.amountInWords,
      clientRequestId: clientRequestIdRef.current,
      ...(reissueId ? { replacesReceiptId: reissueId } : {}),
    };

    try {
      const receipt = await api.createReceipt(body);
      navigate(`/receipts/${receipt._id}`, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      if (!err.status) {
        // fetch itself failed: the server could not be reached
        setError('د شبکې تېروتنه، بیا هڅه وکړئ');
      } else if (err.status >= 400 && err.status < 500) {
        // the server refused the request (bad data, already reissued, ...): show its reason
        setError(err.error || 'ناسم معلومات، بیا وڅیړئ');
      } else {
        setError('د سرور تېروتنه، لږ وروسته بیا هڅه وکړئ');
      }
      setSaving(false);
    }
  }

  if (reviewing) {
    const amountMinor = toMinor(formValues.amount).value;
    const commissionMinor = toMinor(formValues.commission, { allowZero: true }).value;
    return (
      <ReviewStep
        data={{
          ...formValues,
          amountFormatted: fromMinor(amountMinor, formValues.currency),
          commissionFormatted: fromMinor(commissionMinor, formValues.currency),
        }}
        error={error}
        saving={saving}
        onBack={onBackToEdit}
        onSave={onSave}
      />
    );
  }

  if (reissueBlocked) {
    return (
      <div className="new-receipt-page" dir="rtl" lang="ps">
        <h2 className="page-title">بیا صادرول</h2>
        <div className="reissue-banner reissue-blocked" role="alert">
          <span className="reissue-no" dir="ltr">{reissueBlocked.receiptNo}</span>: {reissueBlocked.message}
          {reissueBlocked.replacedBy && (
            <>
              {' '}(<Link to={`/receipts/${reissueBlocked.replacedBy._id}`} dir="ltr">{reissueBlocked.replacedBy.receiptNo}</Link>)
            </>
          )}
        </div>
        <Link to="/" className="btn">نوی رسید</Link>
      </div>
    );
  }

  return (
    <div className="new-receipt-page" dir="rtl" lang="ps">
      <h2 className="page-title">{reissueId ? 'بیا صادرول' : 'نوی رسید'}</h2>
      {reissueNo && (
        <div className="reissue-banner">
          د <span className="reissue-no" dir="ltr">{reissueNo}</span> ځایناستی رسید
        </div>
      )}
      <form onSubmit={handleSubmit(onReview)} noValidate>
        {/* Receipt number (read-only) */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">د رسید شمېره</label>
            <input
              type="text"
              className="form-input ltr-input"
              value="د خوندي کولو وروسته ورکول کیږي"
              readOnly
              tabIndex={-1}
            />
          </div>
          <div className="form-group">
            <label className="form-label">نېټه</label>
            <input
              type="date"
              className="form-input ltr-input"
              {...register('receiptDate', { required: 'نېټه اړینه ده' })}
            />
            {errors.receiptDate && <span className="form-error">{errors.receiptDate.message}</span>}
          </div>
        </div>

        <hr className="form-divider" />

        {/* Sender */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">لیږونکی نوم</label>
            <input
              type="text"
              className="form-input"
              {...register('senderName', {
                required: 'د لیږونکي نوم اړین دی',
                minLength: { value: 2, message: 'لږ تر لږه ۲ توري' },
                maxLength: { value: 100, message: 'اعظمي ۱۰۰ توري' },
              })}
            />
            {errors.senderName && <span className="form-error">{errors.senderName.message}</span>}
          </div>
          <div className="form-group">
            <label className="form-label">د لیږونکي تلیفون</label>
            <input
              type="tel"
              className="form-input ltr-input"
              dir="ltr"
              {...register('senderPhone', { required: 'د لیږونکي تلیفون اړین دی' })}
            />
            {errors.senderPhone && <span className="form-error">{errors.senderPhone.message}</span>}
          </div>
        </div>

        <hr className="form-divider" />

        {/* Receiver */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">اخیستونکی نوم</label>
            <input
              type="text"
              className="form-input"
              {...register('receiverName', {
                required: 'د اخیستونکي نوم اړین دی',
                minLength: { value: 2, message: 'لږ تر لږه ۲ توري' },
                maxLength: { value: 100, message: 'اعظمي ۱۰۰ توري' },
              })}
            />
            {errors.receiverName && <span className="form-error">{errors.receiverName.message}</span>}
          </div>
          <div className="form-group">
            <label className="form-label">د اخیستونکي تلیفون</label>
            <input
              type="tel"
              className="form-input ltr-input"
              dir="ltr"
              {...register('receiverPhone', { required: 'د اخیستونکي تلیفون اړین دی' })}
            />
            {errors.receiverPhone && <span className="form-error">{errors.receiverPhone.message}</span>}
          </div>
        </div>

        <hr className="form-divider" />

        {/* Province and tazkira */}
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">ولایت</label>
            <select
              className="form-input"
              {...register('province', { required: 'ولایت اړین دی' })}
            >
              <option value="">—</option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            {errors.province && <span className="form-error">{errors.province.message}</span>}
          </div>
          <div className="form-group">
            <label className="form-label">د اخیستونکي د تذکرې شمېره</label>
            <input
              type="text"
              className="form-input ltr-input"
              dir="ltr"
              {...register('tazkiraNo')}
            />
          </div>
        </div>

        <hr className="form-divider" />

        {/* Amount, currency, commission */}
        <div className="form-row money-row-form">
          <div className="form-group amount-group">
            <label className="form-label">مقدار</label>
            <input
              type="text"
              className="form-input ltr-input amount-input-form"
              dir="ltr"
              inputMode="decimal"
              {...register('amount', {
                required: 'مقدار اړین دی',
                validate: validateAmount,
              })}
            />
            {errors.amount && <span className="form-error">{errors.amount.message}</span>}
          </div>
          <div className="form-group currency-group">
            <label className="form-label">اسعار</label>
            <div className="currency-radios-form">
              {CURRENCIES.map((c) => (
                <label
                  key={c.value}
                  className={`currency-box-form ${formValues.currency === c.value ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    value={c.value}
                    {...register('currency')}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="form-group commission-group">
            <label className="form-label">کمیشن</label>
            <input
              type="text"
              className="form-input ltr-input"
              dir="ltr"
              inputMode="decimal"
              {...register('commission', {
                required: 'کمیشن اړین دی',
                validate: validateCommission,
              })}
            />
            {errors.commission && <span className="form-error">{errors.commission.message}</span>}
          </div>
        </div>

        {/* Amount in words */}
        <div className="form-group words-group">
          <label className="form-label">مقدار په حروفو</label>
          <input
            type="text"
            className="form-input"
            {...register('amountInWords', { required: 'مقدار په حروفو اړین دی' })}
          />
          {errors.amountInWords && <span className="form-error">{errors.amountInWords.message}</span>}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-review">
            بیاکتنه
          </button>
        </div>
      </form>
    </div>
  );
}

// A fresh form for every ?reissue= value, so going from a reissue form to "/" never
// carries the old replacesReceiptId, prefill or clientRequestId over to a new receipt.
export default function NewReceiptPage() {
  const [searchParams] = useSearchParams();
  return <NewReceiptForm key={searchParams.get('reissue') || 'new'} />;
}
