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

  if (!name) errors.name = 'Enter your name.';
  if (!phone) errors.phone = 'Enter a Bangladesh mobile number, like 01712345678.';
  if (!address) errors.address = 'Enter your delivery address.';
  if (!district) errors.district = 'Enter your district.';
  if (note.length > NOTE_MAX) errors.note = `Keep the note under ${NOTE_MAX} characters.`;

  if (Object.keys(errors).length > 0 || !phone) return { values: null, errors };
  return { values: { name, phone, address, district, note }, errors };
}
