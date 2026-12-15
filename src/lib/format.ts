/** Formats an amount in minor units (25000 is ৳250.00) for display. */
export function formatMinor(minor: number, currency: string, locale = 'en-BD'): string {
  if (!Number.isInteger(minor)) throw new RangeError('Amounts are integers in minor units');
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}
