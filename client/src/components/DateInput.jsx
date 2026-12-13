import { forwardRef, useRef } from 'react';
import Icon from './Icon';
import { formatTypedDate, isValidYmd } from '../lib/dateInput';
import ps from '../i18n/ps';
import './DateInput.css';

// A date field that always shows YYYY-MM-DD. You can type it (Pashto digits work, dashes are added)
// or pick it with the calendar button (the browser's own picker; the result is shown as YYYY-MM-DD).
// value / onChange use the same YYYY-MM-DD text that is stored.
const DateInput = forwardRef(function DateInput(
  { value = '', onChange, onBlur, id, name, invalid = false, className = '', ...rest },
  ref,
) {
  const pickerRef = useRef(null);

  function openPicker() {
    const el = pickerRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') el.showPicker();
      else el.click();
    } catch {
      el.click();
    }
  }

  return (
    <div className={`date-input ${invalid ? 'is-invalid' : ''} ${className}`}>
      <input
        ref={ref}
        id={id}
        name={name}
        type="text"
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        placeholder={ps.date.format}
        maxLength={10}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange?.(formatTypedDate(e.target.value))}
        onBlur={onBlur}
        className="date-input-text"
        {...rest}
      />
      <button
        type="button"
        className="date-input-button"
        onClick={openPicker}
        aria-label={ps.date.openCalendar}
        title={ps.date.openCalendar}
      >
        <Icon name="calendar" size={18} />
      </button>
      <input
        ref={pickerRef}
        type="date"
        className="date-input-native"
        tabIndex={-1}
        aria-hidden="true"
        value={isValidYmd(value) ? value : ''}
        onChange={(e) => onChange?.(e.target.value)}
        data-testid={name ? `${name}-picker` : undefined}
      />
    </div>
  );
});

export default DateInput;
