import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAttempt, fingerprint, keyForOrder, type OrderDetails } from '../idempotency';
import { MemoryStorage } from './memory-storage';

const order: OrderDetails = {
  name: 'Test Shopper',
  phone: '01712345678',
  address: '1 Demo Road',
  district: 'Dhaka',
  note: '',
  lines: [
    { variantId: 'v1', quantity: 1 },
    { variantId: 'v2', quantity: 3 },
  ],
};

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
  clearAttempt(storage);
});

describe('keyForOrder', () => {
  describe('happy paths', () => {
    it('reuses the key for a retry of the same order', () => {
      expect(keyForOrder(order, storage)).toBe(keyForOrder({ ...order }, storage));
    });

    it('survives a page reload', async () => {
      const first = keyForOrder(order, storage);
      vi.resetModules(); // a reload loses module memory; only sessionStorage remains
      const fresh = await import('../idempotency');
      expect(fresh.keyForOrder(order, storage)).toBe(first);
    });

    it('uses a new key after success clears the attempt', () => {
      const first = keyForOrder(order, storage);
      clearAttempt(storage);
      expect(keyForOrder(order, storage)).not.toBe(first);
    });
  });

  describe('edge cases', () => {
    it('uses a new key when the cart changes', () => {
      const first = keyForOrder(order, storage);
      const changed = { ...order, lines: [{ variantId: 'v1', quantity: 2 }] };
      expect(keyForOrder(changed, storage)).not.toBe(first);
    });

    it.each([
      ['name', { name: 'Other Shopper' }],
      ['phone', { phone: '01812345678' }],
      ['address', { address: '2 Demo Road' }],
      ['district', { district: 'Sylhet' }],
      ['note', { note: 'ring twice' }],
    ])('uses a new key when the %s changes', (_field, change) => {
      const first = keyForOrder(order, storage);
      expect(keyForOrder({ ...order, ...change }, storage)).not.toBe(first);
    });

    it('keeps the key when only line order or surrounding spaces differ', () => {
      const first = keyForOrder(order, storage);
      const same = { ...order, name: ' Test Shopper ', lines: [...order.lines].reverse() };
      expect(keyForOrder(same, storage)).toBe(first);
    });

    it('does not store personal details in sessionStorage', () => {
      keyForOrder(order, storage);
      const saved = [...Array(storage.length).keys()].map((i) =>
        storage.getItem(storage.key(i) ?? ''),
      );
      expect(JSON.stringify(saved)).not.toMatch(/Test Shopper|01712345678|Demo Road/);
    });

    it('handles Bangla text', () => {
      const bangla = { ...order, name: 'রহিম', address: 'ঢাকা' };
      expect(fingerprint(bangla)).not.toBe(fingerprint(order));
      expect(keyForOrder(bangla, storage)).toBe(keyForOrder(bangla, storage));
    });
  });

  describe('error cases', () => {
    it('replaces corrupt saved data with a new key', () => {
      storage.setItem('qrew-store.checkout-attempt', '{not json');
      expect(keyForOrder(order, storage)).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('replaces saved data of the wrong shape', () => {
      storage.setItem('qrew-store.checkout-attempt', JSON.stringify({ key: 5 }));
      expect(keyForOrder(order, storage)).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('still reuses the key in this page when writes fail', () => {
      storage.failWrites = true;
      expect(keyForOrder(order, storage)).toBe(keyForOrder(order, storage));
    });

    it('works without any storage', () => {
      expect(keyForOrder(order, null)).toBe(keyForOrder(order, null));
    });
  });
});
