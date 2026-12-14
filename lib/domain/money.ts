// Money is whole cents inside the app and a two-decimal string on the wire
// ("12.50"). It is never a floating-point number: 0.1 + 0.2 is not 0.3.

const AMOUNT_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;

/** "12.50" -> 1250. Returns null for anything that is not a plain positive amount. */
export function parseAmount(text: unknown): number | null {
  if (typeof text !== 'string' || !AMOUNT_PATTERN.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

/** 1250 -> "12.50". Works for negative totals too (-1250 -> "-12.50"). */
export function formatAmount(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}${whole}.${fraction}`;
}
