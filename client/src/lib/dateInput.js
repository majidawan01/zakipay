// Dates are always shown and stored as YYYY-MM-DD (never the browser's MM/DD/YYYY).

const PASHTO = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC = '٠١٢٣٤٥٦٧٨٩';

export function toLatinDigits(str) {
  return String(str)
    .replace(/[۰-۹]/g, (d) => String(PASHTO.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)));
}

// What the user typed -> "YYYY-MM-DD" as far as typed: digits only, dashes added after year and month.
export function formatTypedDate(raw) {
  const digits = toLatinDigits(raw).replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

// A real calendar date in YYYY-MM-DD form (2026-02-30 is not).
export function isValidYmd(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return y >= 1900 && y <= 2100 && dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
