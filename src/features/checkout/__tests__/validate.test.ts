import { describe, expect, it } from 'vitest';
import { emptyForm, NOTE_MAX, validateCheckout } from '../validate';

const good = {
  name: ' Test Shopper ',
  phone: '+880 1712-345678',
  address: ' 1 Demo Road ',
  district: ' Dhaka ',
  note: '',
};

describe('validateCheckout', () => {
  describe('happy paths', () => {
    it('returns trimmed values with the phone as 01XXXXXXXXX', () => {
      expect(validateCheckout(good)).toEqual({
        values: {
          name: 'Test Shopper',
          phone: '01712345678',
          address: '1 Demo Road',
          district: 'Dhaka',
          note: '',
        },
        errors: {},
      });
    });
  });

  describe('edge cases', () => {
    it('accepts Bangla text', () => {
      const result = validateCheckout({
        ...good,
        name: 'রহিম',
        address: 'ঢাকা, মিরপুর',
        district: 'ঢাকা',
      });
      expect(result.values?.name).toBe('রহিম');
    });

    it('accepts a note of exactly the maximum length', () => {
      expect(validateCheckout({ ...good, note: 'x'.repeat(NOTE_MAX) }).values).not.toBeNull();
    });

    it('treats whitespace-only fields as empty', () => {
      const { errors } = validateCheckout({ ...good, name: '   ', address: '\n' });
      expect(Object.keys(errors).sort()).toEqual(['address', 'name']);
    });
  });

  describe('error cases', () => {
    it('reports every missing field at once', () => {
      const { values, errors } = validateCheckout(emptyForm);
      expect(values).toBeNull();
      expect(Object.keys(errors).sort()).toEqual(['address', 'district', 'name', 'phone']);
    });

    it('rejects an invalid phone with a helpful message', () => {
      const { values, errors } = validateCheckout({ ...good, phone: '12345' });
      expect(values).toBeNull();
      expect(errors.phone).toMatch(/01712345678/);
    });

    it('rejects a note over the maximum length', () => {
      expect(
        validateCheckout({ ...good, note: 'x'.repeat(NOTE_MAX + 1) }).errors.note,
      ).toBeDefined();
    });
  });
});
