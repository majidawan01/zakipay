const PASHTO_DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
const ARABIC_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

function normalizeDigits(str) {
  return str.replace(/[۰-۹]/g, (ch) => PASHTO_DIGITS[ch])
            .replace(/[٠-٩]/g, (ch) => ARABIC_DIGITS[ch]);
}

// Accept both ٫ (Arabic decimal separator) and . as decimal point
// Accept both ، (Arabic thousands separator) and , as thousands separator
function normalizeDelimiters(str) {
  return str.replace(/٫/g, '.').replace(/[،٬]/g, ',');
}

export function toMinor(raw, { allowZero = false } = {}) {
  if (typeof raw !== 'string') return { ok: false, error: 'must be a string' };
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: false, error: 'empty' };

  const normalized = normalizeDelimiters(normalizeDigits(trimmed));

  // reject negatives
  if (normalized.startsWith('-')) return { ok: false, error: 'negative' };

  // only digits, commas, and at most one dot
  if (!/^[0-9,]+(\.[0-9]*)?$/.test(normalized)) return { ok: false, error: 'invalid characters' };

  // split on decimal point
  const parts = normalized.split('.');
  if (parts.length > 2) return { ok: false, error: 'multiple decimals' };

  let intPart = parts[0];
  const decPart = parts[1] ?? '';

  // max 2 decimal places
  if (decPart.length > 2) return { ok: false, error: 'more than 2 decimal places' };

  // validate thousands separators
  if (intPart.includes(',')) {
    // must have groups of 3 digits separated by commas, first group can be 1-3 digits
    if (!/^[0-9]{1,3}(,[0-9]{3})*$/.test(intPart)) {
      return { ok: false, error: 'invalid thousands separator' };
    }
    intPart = intPart.replace(/,/g, '');
  }

  // no leading zeros unless it's just "0"
  if (intPart.length > 1 && intPart[0] === '0') {
    return { ok: false, error: 'leading zeros' };
  }

  if (intPart.length > 12) return { ok: false, error: 'number too large' };

  // pad decimal to 2 digits
  const paddedDec = decPart.padEnd(2, '0');
  const minor = parseInt(intPart + paddedDec, 10);

  if (!Number.isSafeInteger(minor)) return { ok: false, error: 'number too large' };
  if (!allowZero && minor === 0) return { ok: false, error: 'must be greater than zero' };
  if (minor < 0) return { ok: false, error: 'negative' };

  return { ok: true, value: minor };
}

export function fromMinor(minor, currency) {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new Error('invalid minor value');
  const whole = Math.floor(minor / 100);
  const frac = minor % 100;
  const wholePart = whole.toLocaleString('en-US');
  if (frac === 0) return `${wholePart} ${currency}`;
  return `${wholePart}.${String(frac).padStart(2, '0')} ${currency}`;
}
