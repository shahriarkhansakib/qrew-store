// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProductImage } from '../ProductImage';

afterEach(() => {
  cleanup();
});

describe('ProductImage', () => {
  describe('happy paths', () => {
    it('renders the validated backend image when given a safe https URL', () => {
      render(<ProductImage url="https://cdn.example.test/mug.jpg" alt="Ceramic Mug" />);

      const img = screen.getByRole('img', { name: 'Ceramic Mug' }) as HTMLImageElement;
      expect(img.src).toBe('https://cdn.example.test/mug.jpg');
      expect(screen.queryByTestId('product-image-placeholder')).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('renders the mountain-and-sun SVG placeholder when url is null, empty, or unsafe', () => {
      const { rerender } = render(<ProductImage url={null} alt="Missing" />);
      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();
      expect(screen.queryByRole('img')).toBeNull();

      rerender(<ProductImage url="" alt="Empty" />);
      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();

      rerender(<ProductImage url="javascript:alert(1)" alt="Unsafe" />);
      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();
      expect(screen.queryByRole('img')).toBeNull();
    });
  });

  describe('error cases', () => {
    it('falls back to the SVG placeholder when the image fails to load and recovers on a new URL', () => {
      const { rerender } = render(
        <ProductImage url="https://cdn.example.test/broken.jpg" alt="Broken Mug" />,
      );

      const img = screen.getByRole('img', { name: 'Broken Mug' });
      fireEvent.error(img);

      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();
      expect(screen.queryByRole('img')).toBeNull();

      rerender(<ProductImage url="https://cdn.example.test/fixed.jpg" alt="Fixed Mug" />);
      expect(screen.getByRole('img', { name: 'Fixed Mug' })).toBeTruthy();
      expect(screen.queryByTestId('product-image-placeholder')).toBeNull();
    });
  });
});
