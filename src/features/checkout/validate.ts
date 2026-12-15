import type { FormField } from '../../lib/errors';
import { normalizePhone } from '../../lib/phone';

export interface CheckoutForm {
  name: string;
  phone: string;
  address: string;
  district: string;
  note: string;
}

export const emptyForm: CheckoutForm = { name: '', phone: '', address: '', district: '', note: '' };

export const NOTE_MAX = 500;

/** The API's checkout limits (characters, after trimming). Mirrored here so the shopper sees them first. */
export const LIMITS = {
  name: { min: 1, max: 200 },
  address: { min: 5, max: 800 },
  district: { min: 2, max: 100 },
} as const;

export interface Validated {
  /** Values to send: trimmed, with the phone as `01XXXXXXXXX`. Only set when there are no errors. */
  values: CheckoutForm | null;
  errors: Partial<Record<FormField, string>>;
}

/** Checks the form before any request. Messages are for the shopper. */
export function validateCheckout(form: CheckoutForm): Validated {
  const errors: Partial<Record<FormField, string>> = {};
  const name = form.name.trim();
  const address = form.address.trim();
  const district = form.district.trim();
  const note = form.note.trim();
  const phone = normalizePhone(form.phone);

  if (name.length < LIMITS.name.min) errors.name = 'Enter your name.';
  else if (name.length > LIMITS.name.max) {
    errors.name = `Your name is too long: use ${LIMITS.name.max} characters or fewer.`;
  }
  if (!phone) errors.phone = 'Enter a Bangladesh mobile number, like 01712345678.';
  if (address.length < LIMITS.address.min) {
    errors.address = `Enter your full delivery address (at least ${LIMITS.address.min} characters).`;
  } else if (address.length > LIMITS.address.max) {
    errors.address = `Your address is too long: use ${LIMITS.address.max} characters or fewer.`;
  }
  if (district.length < LIMITS.district.min) {
    errors.district = `Enter your district (at least ${LIMITS.district.min} characters).`;
  } else if (district.length > LIMITS.district.max) {
    errors.district = `The district is too long: use ${LIMITS.district.max} characters or fewer.`;
  }
  if (note.length > NOTE_MAX) errors.note = `Keep the note under ${NOTE_MAX} characters.`;

  if (Object.keys(errors).length > 0 || !phone) return { values: null, errors };
  return { values: { name, phone, address, district, note }, errors };
}
