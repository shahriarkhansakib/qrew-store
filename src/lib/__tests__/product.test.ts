import { describe, expect, it } from 'vitest';
import {
  defaultSelection,
  findVariant,
  hasPriceRange,
  imageFor,
  isSoldOut,
  lowestPriceVariant,
  optionValues,
  safeImageUrl,
  textField,
  variantLabel,
} from '../product';
import type { Product, Variant } from '../qrew-storefront';

const variant = (
  id: string,
  options: Record<string, string>,
  priceMinor: number,
  available = true,
): Variant => ({
  id,
  options,
  priceMinor,
  currency: 'BDT',
  available,
});

const shirt: Product = {
  id: 'p1',
  name: 'Cotton shirt',
  fields: { category: 'Clothing', description: 'Soft shirt', stock: 5 },
  optionNames: ['Size', 'Colour'],
  images: [
    { url: 'https://img.example.test/a.jpg', alt: null, variantId: null },
    { url: 'https://img.example.test/red.jpg', alt: 'Red', variantId: 'v3' },
  ],
  variants: [
    variant('v1', { Size: 'M', Colour: 'Blue' }, 25000, false),
    variant('v2', { Size: 'L', Colour: 'Blue' }, 27000),
    variant('v3', { Size: 'L', Colour: 'Red' }, 26000),
  ],
};

const plain: Product = {
  id: 'p2',
  name: 'Mug',
  fields: {},
  optionNames: [],
  images: [],
  variants: [variant('m1', {}, 9950)],
};

describe('product helpers', () => {
  describe('happy paths', () => {
    it('finds the cheapest buyable variant', () => {
      expect(lowestPriceVariant(shirt)?.id).toBe('v3');
      expect(hasPriceRange(shirt)).toBe(true);
      expect(hasPriceRange(plain)).toBe(false);
    });

    it('lists option values in order without duplicates', () => {
      expect(optionValues(shirt, 'Size')).toEqual(['M', 'L']);
      expect(optionValues(shirt, 'Colour')).toEqual(['Blue', 'Red']);
    });

    it('starts on the first available variant and finds the matching variant', () => {
      const selection = defaultSelection(shirt);
      expect(selection).toEqual({ Size: 'L', Colour: 'Blue' });
      expect(findVariant(shirt, selection)?.id).toBe('v2');
    });

    it('describes a variant', () => {
      expect(variantLabel(shirt.variants[1] as Variant)).toBe('Size: L, Colour: Blue');
    });

    it('shows the selected variant image, else the first image', () => {
      expect(imageFor(shirt, 'v3')?.alt).toBe('Red');
      expect(imageFor(shirt, 'v2')?.url).toBe('https://img.example.test/a.jpg');
    });
  });

  describe('edge cases', () => {
    it('is sold out when no variant is available or there are none', () => {
      expect(isSoldOut(shirt)).toBe(false);
      expect(isSoldOut({ ...shirt, variants: [variant('x', {}, 1, false)] })).toBe(true);
      expect(isSoldOut({ ...shirt, variants: [] })).toBe(true);
    });

    it('falls back to the cheapest variant when all are sold out', () => {
      const soldOut = {
        ...shirt,
        variants: [variant('a', {}, 500, false), variant('b', {}, 300, false)],
      };
      expect(lowestPriceVariant(soldOut)?.id).toBe('b');
    });

    it('has no price for a product without variants', () => {
      expect(lowestPriceVariant({ ...shirt, variants: [] })).toBeNull();
      expect(defaultSelection({ ...shirt, variants: [] })).toEqual({});
    });

    it('uses the only variant of a product without options', () => {
      expect(findVariant(plain, {})?.id).toBe('m1');
      expect(variantLabel(plain.variants[0] as Variant)).toBe('');
    });

    it('returns null for a combination that is not sold', () => {
      expect(findVariant(shirt, { Size: 'M', Colour: 'Red' })).toBeNull();
    });

    it('has no image for a product without images', () => {
      expect(imageFor(plain, null)).toBeNull();
    });

    it('reads text fields only', () => {
      expect(textField(shirt, 'description')).toBe('Soft shirt');
      expect(textField(shirt, 'stock')).toBeNull();
      expect(textField(shirt, 'missing')).toBeNull();
      expect(textField({ ...shirt, fields: { description: '  ' } }, 'description')).toBeNull();
    });
  });

  describe('error cases', () => {
    it.each(['javascript:alert(1)', 'data:image/svg+xml,<svg/>', 'not a url', ''])(
      'refuses the image URL %j',
      (url) => {
        expect(safeImageUrl(url)).toBeNull();
      },
    );

    it('skips an unsafe first image', () => {
      const unsafe = {
        ...plain,
        images: [{ url: 'javascript:alert(1)', alt: null, variantId: null }],
      };
      expect(imageFor(unsafe, null)).toBeNull();
    });
  });
});
