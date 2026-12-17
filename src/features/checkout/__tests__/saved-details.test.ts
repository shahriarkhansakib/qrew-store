import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import {
  clearSavedDetails,
  loadSavedDetails,
  SAVED_DETAILS_KEY,
  saveDetails,
} from '../saved-details';

const fictional = {
  name: 'Test Shopper',
  phone: '01712345678',
  district: 'Dhaka',
  address: '1 Demo Road, Example Area',
};

describe('saved-details', () => {
  describe('happy paths', () => {
    it('saves and loads the four delivery fields', () => {
      const storage = new MemoryStorage();
      saveDetails(fictional, storage);
      expect(loadSavedDetails(storage)).toEqual(fictional);
    });

    it('removes the storage key completely when cleared', () => {
      const storage = new MemoryStorage();
      saveDetails(fictional, storage);
      expect(storage.getItem(SAVED_DETAILS_KEY)).not.toBeNull();

      clearSavedDetails(storage);
      expect(storage.getItem(SAVED_DETAILS_KEY)).toBeNull();
      expect(storage.length).toBe(0);
      expect(loadSavedDetails(storage)).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('returns null when nothing is saved', () => {
      expect(loadSavedDetails(new MemoryStorage())).toBeNull();
    });

    it('drops extra keys such as note when saving or loading', () => {
      const storage = new MemoryStorage();
      saveDetails({ ...fictional, note: 'Leave at gate' } as typeof fictional, storage);
      const raw = JSON.parse(storage.getItem(SAVED_DETAILS_KEY) ?? '{}') as Record<string, unknown>;
      expect('note' in raw).toBe(false);
    });

    it('preserves Bangla names and addresses', () => {
      const storage = new MemoryStorage();
      const bangla = {
        name: 'পরীক্ষা ক্রেতা',
        phone: '01712345678',
        district: 'ঢাকা',
        address: '১ ডেমো রোড, ঢাকা',
      };
      saveDetails(bangla, storage);
      expect(loadSavedDetails(storage)).toEqual(bangla);
    });
  });

  describe('error cases', () => {
    it('returns null on corrupt JSON or wrong shape', () => {
      const storage = new MemoryStorage();
      storage.setItem(SAVED_DETAILS_KEY, '{not json');
      expect(loadSavedDetails(storage)).toBeNull();

      storage.setItem(SAVED_DETAILS_KEY, JSON.stringify({ name: 'Test', phone: 123 }));
      expect(loadSavedDetails(storage)).toBeNull();
    });

    it('degrades gracefully when storage throws or is null', () => {
      const blocked = {
        getItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
        setItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
        removeItem() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      } as unknown as Storage;

      expect(() => saveDetails(fictional, blocked)).not.toThrow();
      expect(loadSavedDetails(blocked)).toBeNull();
      expect(() => clearSavedDetails(blocked)).not.toThrow();
      expect(loadSavedDetails(null)).toBeNull();
    });
  });
});
