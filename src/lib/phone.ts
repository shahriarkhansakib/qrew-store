/**
 * Bangladesh mobile numbers: `01XXXXXXXXX` (operator digit 3 to 9), also written `+8801XXXXXXXXX`
 * or `8801XXXXXXXXX`. Spaces, dots and dashes are ignored.
 */
const LOCAL = /^01[3-9]\d{8}$/;

/** Returns the number as `01XXXXXXXXX`, or `null` when it is not a Bangladesh mobile. */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s.-]/g, '');
  const local = compact.replace(/^(\+?880|0088)/, '0');
  return LOCAL.test(local) ? local : null;
}

export const isValidPhone = (input: string) => normalizePhone(input) !== null;
