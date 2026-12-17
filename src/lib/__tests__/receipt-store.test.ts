import { describe, expect, it } from 'vitest';
import {
  loadReceipt,
  type OrderReceipt,
  RECEIPT_STORAGE_KEY,
  resolveReceipt,
  saveReceipt,
} from '../receipt-store';
import { MemoryStorage } from './memory-storage';

const receipt: OrderReceipt = {
  orderNumber: 1001,
  totalMinor: 50000,
  currency: 'BDT',
  lines: [
    {
      productName: 'Cotton shirt',
      variantLabel: 'Size: M',
      quantity: 2,
      priceMinor: 25000,
      currency: 'BDT',
    },
  ],
};

describe('receipt-store', () => {
  describe('happy paths', () => {
    it('saves and loads a receipt when the order number matches', () => {
      const storage = new MemoryStorage();
      saveReceipt(receipt, storage);
      expect(loadReceipt('1001', storage)).toEqual(receipt);
      expect(loadReceipt(1001, storage)).toEqual(receipt);
    });

    it('prefers matching router state over sessionStorage', () => {
      const storage = new MemoryStorage();
      saveReceipt({ ...receipt, totalMinor: 10000 }, storage);
      expect(resolveReceipt('1001', receipt, storage)).toEqual(receipt);
    });
  });

  describe('edge cases', () => {
    it('returns null when the stored order number does not match the route', () => {
      const storage = new MemoryStorage();
      saveReceipt(receipt, storage);
      expect(loadReceipt('9999', storage)).toBeNull();
      expect(resolveReceipt('9999', receipt, storage)).toBeNull();
    });

    it('returns null for missing or non-numeric order numbers', () => {
      const storage = new MemoryStorage();
      saveReceipt(receipt, storage);
      expect(loadReceipt(undefined, storage)).toBeNull();
      expect(loadReceipt('abc', storage)).toBeNull();
    });

    it('falls back to sessionStorage when router state is missing (reload)', () => {
      const storage = new MemoryStorage();
      saveReceipt(receipt, storage);
      expect(resolveReceipt('1001', null, storage)).toEqual(receipt);
    });
  });

  describe('error cases', () => {
    it('returns null on corrupt JSON or tampered receipt data', () => {
      const storage = new MemoryStorage();
      storage.setItem(RECEIPT_STORAGE_KEY, 'not-json');
      expect(loadReceipt('1001', storage)).toBeNull();

      storage.setItem(
        RECEIPT_STORAGE_KEY,
        JSON.stringify({ orderNumber: 1001, totalMinor: -5, currency: 'BDT', lines: [] }),
      );
      expect(loadReceipt('1001', storage)).toBeNull();
    });

    it('degrades gracefully when sessionStorage is blocked', () => {
      const blocked = {
        getItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
        setItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      } as unknown as Storage;

      expect(() => saveReceipt(receipt, blocked)).not.toThrow();
      expect(loadReceipt('1001', blocked)).toBeNull();
      expect(resolveReceipt('1001', receipt, blocked)).toEqual(receipt);
    });
  });
});
