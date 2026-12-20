import { useState, useRef, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { todayKabul } from '../lib/kabulDate';
import { toMinor, fromMinor } from '../lib/money';
import { PROVINCES } from '../../../server/src/lib/provinces.js';
import { api } from '../api';
import ReviewStep from '../components/ReviewStep';
import ZakiPayLogo from '../components/ZakiPayLogo';
import DateInput from '../components/DateInput';
import Icon from '../components/Icon';
import { useToast } from '../components/useToast';
import { isValidYmd } from '../lib/dateInput';
import ps from '../i18n/ps';
import '../components/ReceiptSheet.css';
import './NewReceiptPage.css';

const CURRENCIES = [
  { value: 'AFN', label: 'افغانی' },
  { value: 'USD', label: 'ډالر' },
  { value: 'PKR', label: 'روپۍ' },
];

function NewReceiptForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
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
    control,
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
      toast.success(reissueId ? ps.toast.receiptReissued : ps.toast.receiptSaved);
      navigate(`/receipts/${receipt._id}`, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      let message;
      if (!err.status) {
        // fetch itself failed: the server could not be reached
        message = 'د شبکې تېروتنه، بیا هڅه وکړئ';
      } else if (err.status >= 400 && err.status < 500) {
        // the server refused the request (bad data, already reissued, ...): show its reason
        message = err.error || 'ناسم معلومات، بیا وڅیړئ';
      } else {
        message = 'د سرور تېروتنه، لږ وروسته بیا هڅه وکړئ';
      }
      setError(message);
      toast.error(message);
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
          // Same number formatting as the saved receipt shows (ReceiptViewPage).
          amountNumber: fromMinor(amountMinor, '').trim(),
          commissionNumber: fromMinor(commissionMinor, '').trim(),
        }}
        error={error}
        saving={saving}
        onBack={onBackToEdit}
        onSave={onSave}
      />
    );
  }

  const pageInfo = reissueId || searchParams.get('reissue') ? ps.pages.reissue : ps.pages.newReceipt;
  const pageHeader = (
    <div className="page-header">
      <div className="page-header-text">
        <h1 className="page-title">{pageInfo.title}</h1>
        <p className="page-description">{pageInfo.description}</p>
      </div>
    </div>
  );

  if (reissueBlocked) {
    return (
      <div className="page new-receipt-page" dir="rtl" lang="ps">
        {pageHeader}
        <div className="card">
          <div className="alert alert-error reissue-blocked" role="alert">
            <Icon name="alert" size={18} />
            <span>
              <span className="ltr">{reissueBlocked.receiptNo}</span>: {reissueBlocked.message}
              {reissueBlocked.replacedBy && (
                <>
                  {' '}(<Link to={`/receipts/${reissueBlocked.replacedBy._id}`} className="ltr">{reissueBlocked.replacedBy.receiptNo}</Link>)
                </>
              )}
            </span>
          </div>
          <Link to="/" className="ui-btn ui-btn-primary blocked-new">
            <Icon name="receiptPlus" size={18} />
            <span>نوی رسید</span>
          </Link>
        </div>
      </div>
    );
  }

  const fieldError = (name) => errors[name] && <span className="rf-error" role="alert">{errors[name].message}</span>;

  return (
    <div className="page new-receipt-page" dir="rtl" lang="ps">
      {pageHeader}
      {reissueNo && (
        <div className="alert alert-info reissue-banner">
          <Icon name="reissue" size={18} />
          <span>د <span className="reissue-no ltr">{reissueNo}</span> ځایناستی رسید</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onReview)} noValidate>
        <section className="card sheet-card">
          {/* Same fields, order and labels as the paper receipt (components/ReceiptSheet.jsx). */}
          <div className="receipt-sheet receipt-form">
            <div className="green-bar"></div>
            <header className="receipt-header">
              <div className="header-right">
                <h2 className="receipt-title">د حوالي رسید</h2>
                <span className="receipt-subtitle">HAWALA RECEIPT</span>
              </div>
              <div className="header-left">
                <ZakiPayLogo />
              </div>
            </header>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="rf-no">د رسید شمېره</label>
                <div className="rf-control">
                  <input id="rf-no" type="text" className="field-input rf-pending" value={ps.receipt.numberPending} readOnly tabIndex={-1} />
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rf-date">نېټه</label>
                <div className="rf-control">
                  <Controller
                    name="receiptDate"
                    control={control}
                    rules={{
                      required: 'نېټه اړینه ده',
                      validate: (v) => isValidYmd(v) || ps.date.invalid,
                    }}
                    render={({ field }) => (
                      <DateInput
                        id="rf-date"
                        name="receiptDate"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        invalid={!!errors.receiptDate}
                        className="rf-date"
                      />
                    )}
                  />
                  {fieldError('receiptDate')}
                </div>
              </div>
            </div>

            <hr className="divider" />

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="rf-senderName">لیږونکی نوم</label>
                <div className="rf-control">
                  <input
                    id="rf-senderName"
                    type="text"
                    className="field-input"
                    aria-invalid={!!errors.senderName || undefined}
                    {...register('senderName', {
                      required: 'د لیږونکي نوم اړین دی',
                      minLength: { value: 2, message: 'لږ تر لږه ۲ توري' },
                      maxLength: { value: 100, message: 'اعظمي ۱۰۰ توري' },
                    })}
                  />
                  {fieldError('senderName')}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rf-senderPhone">د لیږونکي تلیفون</label>
                <div className="rf-control">
                  <input
                    id="rf-senderPhone"
                    type="tel"
                    className="field-input ltr-input"
                    dir="ltr"
                    aria-invalid={!!errors.senderPhone || undefined}
                    {...register('senderPhone', { required: 'د لیږونکي تلیفون اړین دی' })}
                  />
                  {fieldError('senderPhone')}
                </div>
              </div>
            </div>

            <hr className="divider" />

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="rf-receiverName">اخیستونکی نوم</label>
                <div className="rf-control">
                  <input
                    id="rf-receiverName"
                    type="text"
                    className="field-input"
                    aria-invalid={!!errors.receiverName || undefined}
                    {...register('receiverName', {
                      required: 'د اخیستونکي نوم اړین دی',
                      minLength: { value: 2, message: 'لږ تر لږه ۲ توري' },
                      maxLength: { value: 100, message: 'اعظمي ۱۰۰ توري' },
                    })}
                  />
                  {fieldError('receiverName')}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rf-receiverPhone">د اخیستونکي تلیفون</label>
                <div className="rf-control">
                  <input
                    id="rf-receiverPhone"
                    type="tel"
                    className="field-input ltr-input"
                    dir="ltr"
                    aria-invalid={!!errors.receiverPhone || undefined}
                    {...register('receiverPhone', { required: 'د اخیستونکي تلیفون اړین دی' })}
                  />
                  {fieldError('receiverPhone')}
                </div>
              </div>
            </div>

            <hr className="divider" />

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="rf-province">ولایت</label>
                <div className="rf-control">
                  <select
                    id="rf-province"
                    className="field-input"
                    aria-invalid={!!errors.province || undefined}
                    {...register('province', { required: 'ولایت اړین دی' })}
                  >
                    <option value="">—</option>
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  {fieldError('province')}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rf-tazkira">د اخیستونکي د تذکرې شمېره</label>
                <div className="rf-control">
                  <input
                    id="rf-tazkira"
                    type="text"
                    className="field-input ltr-input"
                    dir="ltr"
                    {...register('tazkiraNo')}
                  />
                </div>
              </div>
            </div>

            <hr className="divider" />

            <div className="money-row">
              <div className="money-field amount-field">
                <label className="field-label" htmlFor="rf-amount">مقدار</label>
                <div className="rf-control">
                  <input
                    id="rf-amount"
                    type="text"
                    className="field-input amount-input ltr-input"
                    dir="ltr"
                    inputMode="decimal"
                    aria-invalid={!!errors.amount || undefined}
                    {...register('amount', {
                      required: 'مقدار اړین دی',
                      validate: validateAmount,
                    })}
                  />
                  {fieldError('amount')}
                </div>
              </div>

              <div className="money-field currency-field">
                <span className="field-label" id="rf-currency-label">اسعار</span>
                <div className="currency-radios" role="radiogroup" aria-labelledby="rf-currency-label">
                  {CURRENCIES.map((c) => (
                    <label
                      key={c.value}
                      className={`currency-box ${formValues.currency === c.value ? 'selected' : ''}`}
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

              <div className="money-field commission-field">
                <label className="field-label" htmlFor="rf-commission">کمیشن</label>
                <div className="rf-control">
                  <input
                    id="rf-commission"
                    type="text"
                    className="field-input ltr-input"
                    dir="ltr"
                    inputMode="decimal"
                    aria-invalid={!!errors.commission || undefined}
                    {...register('commission', {
                      required: 'کمیشن اړین دی',
                      validate: validateCommission,
                    })}
                  />
                  {fieldError('commission')}
                </div>
              </div>
            </div>

            <div className="words-row">
              <label className="field-label" htmlFor="rf-words">مقدار په حروفو</label>
              <div className="rf-control">
                <input
                  id="rf-words"
                  type="text"
                  className="field-input words-input"
                  aria-invalid={!!errors.amountInWords || undefined}
                  {...register('amountInWords', { required: 'مقدار په حروفو اړین دی' })}
                />
                {fieldError('amountInWords')}
              </div>
            </div>

            <hr className="divider" />

            <div className="stamp-area">
              <div className="stamp-circle"></div>
              <span className="stamp-label">د مهر ځای</span>
            </div>
          </div>
        </section>

        <div className="form-actions">
          <button type="submit" className="ui-btn ui-btn-primary review-btn">
            <Icon name="eye" size={18} />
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
