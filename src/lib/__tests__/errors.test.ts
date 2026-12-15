import { describe, expect, it } from 'vitest';
import { ConnectionError } from '../api';
import { describeError, lineErrorsByVariant, parseLineErrors } from '../errors';
import { StorefrontError } from '../qrew-storefront';

const api = (
  status: number,
  code: string,
  details: { field?: string; message: string }[] = [],
  retryAfterSeconds?: number,
) => new StorefrontError(status, code, 'server text', details, retryAfterSeconds);

describe('describeError', () => {
  describe('happy paths', () => {
    it('points validation errors at form fields', () => {
      const info = describeError(
        api(422, 'VALIDATION_ERROR', [
          { field: 'customer.phone', message: 'Enter a Bangladesh mobile number' },
          { field: 'customer.name', message: 'Required' },
          { field: 'address', message: 'Too short' },
          { field: 'district', message: 'Required' },
          { field: 'note', message: 'Too long' },
        ]),
      );
      expect(info.fieldErrors).toEqual({
        phone: 'Enter a Bangladesh mobile number',
        name: 'Required',
        address: 'Too short',
        district: 'Required',
        note: 'Too long',
      });
      expect(info.message).toBe('Please check the highlighted fields.');
    });

    it('points stock errors at cart lines', () => {
      const info = describeError(
        api(409, 'INSUFFICIENT_STOCK', [
          { field: 'lines.0.quantity', message: 'Only 2 left' },
          { field: 'lines.3.quantity', message: 'Only 1 left' },
        ]),
      );
      expect(info.lineErrors).toEqual({ 0: 'Only 2 left', 3: 'Only 1 left' });
      expect(info.fieldErrors).toEqual({});
    });

    it('shows the wait time when RATE_LIMITED includes retryAfterSeconds', () => {
      expect(describeError(api(429, 'RATE_LIMITED', [], 45)).message).toBe(
        'Too many attempts, try again in 45 seconds.',
      );
      expect(describeError(api(429, 'RATE_LIMITED', [], 1)).message).toBe(
        'Too many attempts, try again in 1 second.',
      );
    });
  });

  describe('edge cases', () => {
    it.each(['PRODUCT_NOT_FOUND', 'VARIANT_NOT_FOUND', 'RECORD_ARCHIVED'])(
      '%s asks for a cart refresh',
      (code) => {
        const info = describeError(api(code === 'RECORD_ARCHIVED' ? 409 : 404, code));
        expect(info.refreshCart).toBe(true);
        expect(info.message).toMatch(/no longer sold/);
      },
    );

    it('always asks for a Turnstile reset', () => {
      expect(describeError(api(422, 'VALIDATION_ERROR')).resetTurnstile).toBe(true);
      expect(describeError(new ConnectionError()).resetTurnstile).toBe(true);
      expect(describeError('boom').resetTurnstile).toBe(true);
    });

    it('asks for a new idempotency key only when the key was reused', () => {
      expect(describeError(api(409, 'IDEMPOTENCY_KEY_REUSED')).discardKey).toBe(true);
      expect(describeError(api(422, 'VALIDATION_ERROR')).discardKey).toBe(false);
    });

    it('keeps the first message when a field appears twice', () => {
      const info = describeError(
        api(422, 'VALIDATION_ERROR', [
          { field: 'address', message: 'first' },
          { field: 'address', message: 'second' },
        ]),
      );
      expect(info.fieldErrors.address).toBe('first');
    });

    it('ignores details without a known field', () => {
      const info = describeError(
        api(422, 'VALIDATION_ERROR', [{ message: 'general' }, { field: 'unknown', message: 'x' }]),
      );
      expect(info.fieldErrors).toEqual({});
      expect(info.lineErrors).toEqual({});
    });

    it('falls back to the generic rate-limit text when retryAfterSeconds is missing or zero', () => {
      expect(describeError(api(429, 'RATE_LIMITED')).message).toBe(
        'Too many attempts, try again in a minute.',
      );
      expect(describeError(api(429, 'RATE_LIMITED', [], 0)).message).toBe(
        'Too many attempts, try again in a minute.',
      );
      expect(describeError(api(429, 'RATE_LIMITED', [], Number.NaN)).message).toBe(
        'Too many attempts, try again in a minute.',
      );
    });
  });

  describe('error cases', () => {
    it.each([
      ['STOREFRONT_KEY_INVALID', 401, /not available/],
      ['STOREFRONT_ORIGIN_FORBIDDEN', 403, /not available/],
      ['MODULE_NOT_ENABLED', 403, /not taking orders/],
      ['TURNSTILE_FAILED', 400, /confirm you are a person/],
      ['MALFORMED_REQUEST', 400, /Something went wrong/],
      ['INSUFFICIENT_STOCK', 409, /enough stock/],
      ['IDEMPOTENCY_KEY_REUSED', 409, /cart changed/],
      ['PAYLOAD_TOO_LARGE', 413, /too large/],
      ['VALIDATION_ERROR', 422, /highlighted fields/],
      ['RATE_LIMITED', 429, /try again in a minute/],
      ['UNEXPECTED_RESPONSE', 502, /could not reach the shop/],
    ])('maps %s to shopper text', (code, status, text) => {
      expect(describeError(api(status, code)).message).toMatch(text);
    });

    it('never shows the server message', () => {
      expect(describeError(api(500, 'SOMETHING_NEW')).message).toBe(
        'Something went wrong. Please try again.',
      );
    });

    it('describes a connection failure', () => {
      expect(describeError(new ConnectionError()).message).toMatch(/could not reach the shop/);
    });

    it('survives details that are not an array', () => {
      const broken = api(422, 'VALIDATION_ERROR');
      Object.assign(broken, { details: null });
      expect(describeError(broken).fieldErrors).toEqual({});
    });

    it('falls back for an unknown thrown value', () => {
      expect(describeError('boom').message).toBe('Something went wrong. Please try again.');
      expect(describeError(undefined).refreshCart).toBe(false);
    });
  });
});

describe('lineErrorsByVariant', () => {
  const lines = [{ variantId: 'a' }, { variantId: 'b' }];

  it('maps request indexes to variant ids', () => {
    expect(
      lineErrorsByVariant({ lineErrors: { 1: 'Only 1 left' }, refreshCart: false }, lines),
    ).toEqual({
      b: 'Only 1 left',
    });
  });

  it('flags every line when items are no longer sold and no line is named', () => {
    const result = lineErrorsByVariant({ lineErrors: {}, refreshCart: true }, lines);
    expect(Object.keys(result)).toEqual(['a', 'b']);
  });

  it('ignores an index with no line and flags nothing for other errors', () => {
    expect(lineErrorsByVariant({ lineErrors: { 9: 'x' }, refreshCart: false }, lines)).toEqual({});
  });
});

describe('parseLineErrors', () => {
  it('reads string messages from router state', () => {
    expect(parseLineErrors({ lineErrors: { a: 'Only 1 left', b: 5 } })).toEqual({
      a: 'Only 1 left',
    });
  });

  it.each([null, undefined, 'text', {}, { lineErrors: null }, { lineErrors: 'x' }])(
    'gives nothing for %j',
    (state) => {
      expect(parseLineErrors(state)).toEqual({});
    },
  );
});
