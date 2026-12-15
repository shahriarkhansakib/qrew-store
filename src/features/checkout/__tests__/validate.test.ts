import { describe, expect, it } from 'vitest';
import { emptyForm, LIMITS, NOTE_MAX, validateCheckout } from '../validate';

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

describe('validateCheckout limits', () => {
  const field = (name: 'name' | 'address' | 'district', length: number) => ({
    ...good,
    [name]: 'x'.repeat(length),
  });

  describe('happy paths', () => {
    it.each([
      ['name', LIMITS.name.min],
      ['name', LIMITS.name.max],
      ['address', LIMITS.address.min],
      ['address', LIMITS.address.max],
      ['district', LIMITS.district.min],
      ['district', LIMITS.district.max],
    ] as const)('accepts a %s of exactly %i characters', (name, length) => {
      expect(validateCheckout(field(name, length)).errors[name]).toBeUndefined();
    });
  });

  describe('edge cases', () => {
    it('counts characters after trimming', () => {
      const padded = { ...good, address: `  ${'x'.repeat(LIMITS.address.min - 1)}  ` };
      expect(validateCheckout(padded).errors.address).toBeDefined();
      const longPadded = { ...good, name: ` ${'x'.repeat(LIMITS.name.max)} ` };
      expect(validateCheckout(longPadded).errors.name).toBeUndefined();
    });

    it('counts a Bangla address by its characters', () => {
      expect(validateCheckout({ ...good, address: 'ঢাকা১' }).errors.address).toBeUndefined();
      expect(validateCheckout({ ...good, address: 'ঢাকা' }).errors.address).toBeDefined();
    });
  });

  describe('error cases', () => {
    it.each([
      ['name', LIMITS.name.max + 1, /too long.*200/],
      ['address', LIMITS.address.min - 1, /at least 5/],
      ['address', LIMITS.address.max + 1, /too long.*800/],
      ['district', LIMITS.district.min - 1, /at least 2/],
      ['district', LIMITS.district.max + 1, /too long.*100/],
    ] as const)('rejects a %s of %i characters with a clear message', (name, length, message) => {
      const { values, errors } = validateCheckout(field(name, length));
      expect(values).toBeNull();
      expect(errors[name]).toMatch(message);
    });
  });
});
