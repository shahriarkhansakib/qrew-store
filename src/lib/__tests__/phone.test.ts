import { describe, expect, it } from 'vitest';
import { isValidPhone, normalizePhone } from '../phone';

describe('normalizePhone', () => {
  describe('happy paths', () => {
    it('keeps a local 01XXXXXXXXX number', () => {
      expect(normalizePhone('01712345678')).toBe('01712345678');
    });

    it('turns +880 and 880 forms into the local form', () => {
      expect(normalizePhone('+8801712345678')).toBe('01712345678');
      expect(normalizePhone('8801712345678')).toBe('01712345678');
    });
  });

  describe('edge cases', () => {
    it('ignores spaces, dashes and dots', () => {
      expect(normalizePhone(' 01712-345 678 ')).toBe('01712345678');
      expect(normalizePhone('+880 1712.345.678')).toBe('01712345678');
    });

    it('accepts every operator digit from 3 to 9', () => {
      for (const digit of '3456789') expect(isValidPhone(`01${digit}12345678`)).toBe(true);
    });
  });

  describe('error cases', () => {
    it.each([
      ['empty', ''],
      ['too short', '0171234567'],
      ['too long', '017123456789'],
      ['operator digit 1 or 2', '01212345678'],
      ['not starting with 01', '02712345678'],
      ['letters', '01712abc678'],
      ['another country code', '+9101712345678'],
      ['a trunk zero after +880', '+88001712345678'],
      ['Bangla digits', '০১৭১২৩৪৫৬৭৮'],
    ])('rejects %s', (_label, input) => {
      expect(normalizePhone(input)).toBeNull();
      expect(isValidPhone(input)).toBe(false);
    });
  });
});
