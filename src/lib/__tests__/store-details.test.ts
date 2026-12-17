import { describe, expect, it } from 'vitest';
import { STORE_DETAILS, TEMPLATE_PLACEHOLDER_KEYS } from '../store-details';

describe('STORE_DETAILS template', () => {
  describe('happy paths', () => {
    it('marks every editable template entry as a bracketed placeholder', () => {
      for (const key of TEMPLATE_PLACEHOLDER_KEYS) {
        expect(STORE_DETAILS[key]).toMatch(/^\[.+\]$/);
      }
    });

    it('provides a shared delivery fee note for the footer, /contact and /terms', () => {
      expect(STORE_DETAILS.deliveryFeeNote).toMatch(/cash on delivery/i);
      expect(STORE_DETAILS.deliveryFeeNote).toMatch(/delivery fee/i);
    });
  });

  describe('edge cases', () => {
    it('covers every non-deliveryFeeNote key in TEMPLATE_PLACEHOLDER_KEYS', () => {
      const allKeys = Object.keys(STORE_DETAILS).filter((key) => key !== 'deliveryFeeNote');
      expect([...TEMPLATE_PLACEHOLDER_KEYS].sort()).toEqual(allKeys.sort());
    });
  });

  describe('error cases', () => {
    it('contains no real-looking phone number or email address anywhere in the template', () => {
      const values = Object.values(STORE_DETAILS);
      for (const value of values) {
        expect(value).not.toMatch(/@/);
        expect(value).not.toMatch(/(?:\+?880|01[3-9])\d{7,}/);
      }
    });
  });
});
