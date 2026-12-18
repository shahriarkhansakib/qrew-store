import { describe, expect, it } from 'vitest';
import {
  applyDemoCoupon,
  DEMO_COUPON_CODE,
  DEMO_DHAKA_FEE_MINOR,
  DEMO_OUTSIDE_DHAKA_FEE_MINOR,
  demoDeliveryFeeMinor,
  demoProductPromo,
  isDemoPreviewEnabled,
  parseDemoPreview,
  sortLoadedProducts,
} from '../demo-preview';
import type { Product } from '../qrew-storefront';

const makeProduct = (id: string, pricesMinor: number[]): Product => ({
  id,
  name: `Product ${id}`,
  fields: {},
  optionNames: [],
  images: [],
  variants: pricesMinor.map((priceMinor, idx) => ({
    id: `${id}-v${idx}`,
    options: {},
    priceMinor,
    currency: 'BDT',
    available: true,
  })),
});

describe('parseDemoPreview and isDemoPreviewEnabled', () => {
  describe('happy paths', () => {
    it('enables demo preview by default when VITE_DEMO_PREVIEW is unset or true', () => {
      expect(parseDemoPreview({})).toBe(true);
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: 'true' })).toBe(true);
      expect(isDemoPreviewEnabled({})).toBe(true);
      expect(isDemoPreviewEnabled({ demoPreview: true })).toBe(true);
    });

    it('disables demo preview when VITE_DEMO_PREVIEW is false', () => {
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: 'false' })).toBe(false);
      expect(isDemoPreviewEnabled({ demoPreview: false })).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('handles whitespace and uppercase FALSE', () => {
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: '  FALSE ' })).toBe(false);
    });

    it('defaults unrecognized or non-string values to enabled', () => {
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: '' })).toBe(true);
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: undefined })).toBe(true);
    });
  });

  describe('error cases', () => {
    it('does not throw on unexpected object types in env', () => {
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: 0 })).toBe(true);
      expect(parseDemoPreview({ VITE_DEMO_PREVIEW: null })).toBe(true);
    });
  });
});

describe('demoDeliveryFeeMinor', () => {
  describe('happy paths', () => {
    it('returns 6000 minor units for Dhaka and 12000 for other districts', () => {
      expect(demoDeliveryFeeMinor('Dhaka')).toBe(DEMO_DHAKA_FEE_MINOR);
      expect(demoDeliveryFeeMinor('Sylhet')).toBe(DEMO_OUTSIDE_DHAKA_FEE_MINOR);
    });
  });

  describe('edge cases', () => {
    it('matches Dhaka case-insensitively with surrounding spaces', () => {
      expect(demoDeliveryFeeMinor('  dhaka ')).toBe(DEMO_DHAKA_FEE_MINOR);
    });

    it('treats compound names like Dhaka North as outside-city rate rather than exact Dhaka', () => {
      expect(demoDeliveryFeeMinor('Dhaka North')).toBe(DEMO_OUTSIDE_DHAKA_FEE_MINOR);
    });
  });

  describe('error cases', () => {
    it('returns null when district is blank or whitespace', () => {
      expect(demoDeliveryFeeMinor('')).toBeNull();
      expect(demoDeliveryFeeMinor('   ')).toBeNull();
    });
  });
});

describe('applyDemoCoupon', () => {
  describe('happy paths', () => {
    it('applies a 10% integer discount for DEMO10', () => {
      expect(applyDemoCoupon('DEMO10', 50000)).toEqual({
        ok: true,
        code: DEMO_COUPON_CODE,
        discountMinor: 5000,
      });
    });
  });

  describe('edge cases', () => {
    it('accepts lowercase and surrounding whitespace and floors fractional minor units', () => {
      expect(applyDemoCoupon('  demo10 ', 12345)).toEqual({
        ok: true,
        code: DEMO_COUPON_CODE,
        discountMinor: 1234,
      });
    });

    it('clamps non-positive subtotals to 0 discount', () => {
      expect(applyDemoCoupon('DEMO10', 0)).toEqual({
        ok: true,
        code: DEMO_COUPON_CODE,
        discountMinor: 0,
      });
    });
  });

  describe('error cases', () => {
    it('rejects empty input with a hint message', () => {
      const res = applyDemoCoupon('   ', 50000);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.message).toMatch(/DEMO10/);
    });

    it('rejects unknown coupon codes', () => {
      const res = applyDemoCoupon('SAVE50', 50000);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.message).toMatch(/Unknown code/i);
    });
  });
});

describe('sortLoadedProducts', () => {
  const expensive = makeProduct('expensive', [50000]);
  const cheap = makeProduct('cheap', [12000]);
  const multi = makeProduct('multi', [35000, 20000]);
  const tieSecond = makeProduct('tie-second', [20000]);
  const noVariants = makeProduct('no-variants', []);

  describe('happy paths', () => {
    it('sorts ascending and descending by lowest variant price without mutating input', () => {
      const input = [expensive, cheap, multi];
      const snapshot = [...input];

      expect(sortLoadedProducts(input, 'newest').map((p) => p.id)).toEqual([
        'expensive',
        'cheap',
        'multi',
      ]);
      expect(sortLoadedProducts(input, 'price_asc').map((p) => p.id)).toEqual([
        'cheap',
        'multi',
        'expensive',
      ]);
      expect(sortLoadedProducts(input, 'price_desc').map((p) => p.id)).toEqual([
        'expensive',
        'multi',
        'cheap',
      ]);
      expect(input).toEqual(snapshot);
    });
  });

  describe('edge cases', () => {
    it('places products with no variants (null lowest price) last in both directions', () => {
      const input = [noVariants, expensive, cheap];
      expect(sortLoadedProducts(input, 'price_asc').map((p) => p.id)).toEqual([
        'cheap',
        'expensive',
        'no-variants',
      ]);
      expect(sortLoadedProducts(input, 'price_desc').map((p) => p.id)).toEqual([
        'expensive',
        'cheap',
        'no-variants',
      ]);
    });

    it('preserves original index order when lowest prices tie', () => {
      const input = [multi, tieSecond, cheap];
      expect(sortLoadedProducts(input, 'price_asc').map((p) => p.id)).toEqual([
        'cheap',
        'multi',
        'tie-second',
      ]);
      expect(sortLoadedProducts(input, 'price_desc').map((p) => p.id)).toEqual([
        'multi',
        'tie-second',
        'cheap',
      ]);
    });
  });

  describe('error cases', () => {
    it('handles an empty product list cleanly', () => {
      expect(sortLoadedProducts([], 'price_asc')).toEqual([]);
      expect(sortLoadedProducts([], 'price_desc')).toEqual([]);
    });
  });
});

describe('demoProductPromo', () => {
  describe('happy paths', () => {
    it('computes deterministic integer discount and compareAt minor units', () => {
      const first = demoProductPromo('prod-1', 25000);
      const second = demoProductPromo('prod-1', 25000);
      expect(first).toEqual(second);
      expect(first).not.toBeNull();
      if (first) {
        expect(Number.isInteger(first.discountMinor)).toBe(true);
        expect(Number.isInteger(first.compareAtMinor)).toBe(true);
        expect(first.compareAtMinor).toBe(25000 + first.discountMinor);
      }
    });
  });

  describe('edge cases', () => {
    it('returns null when integer discount rounds down to 0', () => {
      expect(demoProductPromo('prod-1', 5)).toBeNull();
    });
  });

  describe('error cases', () => {
    it('returns null for zero, negative, or non-integer prices', () => {
      expect(demoProductPromo('prod-1', 0)).toBeNull();
      expect(demoProductPromo('prod-1', -1000)).toBeNull();
      expect(demoProductPromo('prod-1', 12.5)).toBeNull();
    });
  });
});
