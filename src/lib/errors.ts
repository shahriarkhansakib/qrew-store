import { ConnectionError } from './api';
import { StorefrontError } from './qrew-storefront';

/** Checkout form fields an API error can point at. */
export type FormField = 'name' | 'phone' | 'address' | 'district' | 'note';

export interface ErrorInfo {
  /** Shopper-facing text for the banner. */
  message: string;
  /** Messages to show next to form fields. */
  fieldErrors: Partial<Record<FormField, string>>;
  /** Messages to show on cart lines, keyed by the line's index in the request. */
  lineErrors: Record<number, string>;
  /** The cart holds something the store no longer sells: re-fetch it. */
  refreshCart: boolean;
  /** Always true: reset the Turnstile widget and wait for a new token before the next attempt. */
  resetTurnstile: true;
  /** The saved idempotency key is no good: use a new one on the next attempt. */
  discardKey: boolean;
}

const GENERIC = 'Something went wrong. Please try again.';
const COULD_NOT_REACH = 'We could not reach the shop. Check your connection and try again.';
const RATE_LIMITED_FALLBACK = 'Too many attempts, try again in a minute.';

const MESSAGES: Record<string, string> = {
  STOREFRONT_KEY_INVALID: 'The shop is not available right now. Please try again later.',
  STOREFRONT_ORIGIN_FORBIDDEN: 'The shop is not available right now. Please try again later.',
  MODULE_NOT_ENABLED: 'The shop is not taking orders right now. Please try again later.',
  TURNSTILE_FAILED:
    'We could not confirm you are a person. Please complete the check and try again.',
  PRODUCT_NOT_FOUND: 'Some items in your cart are no longer sold. Please review your cart.',
  VARIANT_NOT_FOUND: 'Some items in your cart are no longer sold. Please review your cart.',
  RECORD_ARCHIVED: 'Some items in your cart are no longer sold. Please review your cart.',
  MALFORMED_REQUEST: GENERIC,
  INSUFFICIENT_STOCK: 'Some items do not have enough stock. Please lower the quantity.',
  IDEMPOTENCY_KEY_REUSED: 'Your cart changed since the last attempt. Please place the order again.',
  PAYLOAD_TOO_LARGE: 'Your order is too large. Remove some items or shorten the note.',
  VALIDATION_ERROR: 'Please check the highlighted fields.',
  RATE_LIMITED: RATE_LIMITED_FALLBACK,
  UNEXPECTED_RESPONSE: COULD_NOT_REACH,
};

const REFRESH_CART = new Set(['PRODUCT_NOT_FOUND', 'VARIANT_NOT_FOUND', 'RECORD_ARCHIVED']);

const FIELD_BY_PATH: Record<string, FormField> = {
  'customer.name': 'name',
  'customer.phone': 'phone',
  address: 'address',
  district: 'district',
  note: 'note',
};

const LINE_PATH = /^lines\.(\d+)(\.|$)/;

const NO_LONGER_SOLD = 'This item may no longer be sold.';

/**
 * Line messages keyed by variant id (the request index could point at another line if the cart changed
 * meanwhile). When the API says something is no longer sold without naming a line, every line is flagged.
 */
export function lineErrorsByVariant(
  info: Pick<ErrorInfo, 'lineErrors' | 'refreshCart'>,
  lines: readonly { variantId: string }[],
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [index, message] of Object.entries(info.lineErrors)) {
    const line = lines[Number(index)];
    if (line) result[line.variantId] = message;
  }
  if (info.refreshCart && Object.keys(result).length === 0) {
    for (const line of lines) result[line.variantId] = NO_LONGER_SOLD;
  }
  return result;
}

/** Reads `{ lineErrors }` from router state passed to the cart page; anything else gives nothing. */
export function parseLineErrors(state: unknown): Record<string, string> {
  const raw = (state as { lineErrors?: unknown } | null)?.lineErrors;
  if (typeof raw !== 'object' || raw === null) return {};
  return Object.fromEntries(
    Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

function rateLimitMessage(retryAfterSeconds: number | undefined): string {
  if (
    typeof retryAfterSeconds === 'number' &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds > 0
  ) {
    return `Too many attempts, try again in ${retryAfterSeconds} ${retryAfterSeconds === 1 ? 'second' : 'seconds'}.`;
  }
  return RATE_LIMITED_FALLBACK;
}

/** Turns anything the API wrapper can throw into what the UI needs to show. */
export function describeError(error: unknown): ErrorInfo {
  const info: ErrorInfo = {
    message: GENERIC,
    fieldErrors: {},
    lineErrors: {},
    refreshCart: false,
    resetTurnstile: true,
    discardKey: false,
  };

  if (error instanceof ConnectionError) {
    info.message = COULD_NOT_REACH;
    return info;
  }
  if (!(error instanceof StorefrontError)) return info;

  info.message =
    error.code === 'RATE_LIMITED'
      ? rateLimitMessage(error.retryAfterSeconds)
      : (MESSAGES[error.code] ?? GENERIC);
  info.refreshCart = REFRESH_CART.has(error.code);
  info.discardKey = error.code === 'IDEMPOTENCY_KEY_REUSED';

  for (const detail of Array.isArray(error.details) ? error.details : []) {
    const path = detail.field ?? '';
    const line = LINE_PATH.exec(path);
    if (line) {
      info.lineErrors[Number(line[1])] ??= detail.message;
      continue;
    }
    const field = FIELD_BY_PATH[path];
    if (field) info.fieldErrors[field] ??= detail.message;
  }
  return info;
}
