import { describe, expect, it } from 'vitest';
import { formatMinor } from '../format';

// Intl puts a no-break space between the currency code and the number.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatMinor', () => {
  describe('happy paths', () => {
    it('formats minor units as the currency amount', () => {
      expect(plain(formatMinor(25000, 'BDT', 'en-US'))).toBe('BDT 250.00');
    });
  });

  describe('edge cases', () => {
    it('formats zero', () => {
      expect(plain(formatMinor(0, 'BDT', 'en-US'))).toBe('BDT 0.00');
    });

    it('keeps a single minor unit', () => {
      expect(formatMinor(1, 'USD', 'en-US')).toBe('$0.01');
    });
  });

  describe('error cases', () => {
    it('rejects a fraction of a minor unit', () => {
      expect(() => formatMinor(10.5, 'BDT')).toThrow(RangeError);
    });
  });
});
