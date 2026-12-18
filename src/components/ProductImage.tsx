import { useState } from 'react';
import { safeImageUrl } from '../lib/product';

interface ProductImageProps {
  url: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Renders a validated `http(s)` product image, falling back to a neutral gray
 * mountain-and-sun SVG placeholder whenever no safe URL is provided or loading fails.
 */
export function ProductImage({
  url,
  alt,
  className = 'h-full w-full',
  imgClassName = 'h-full w-full object-cover',
  loading = 'lazy',
}: ProductImageProps) {
  const safeUrl = url ? safeImageUrl(url) : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = safeUrl !== null && failedUrl !== safeUrl;

  if (showImage) {
    return (
      <div className={`overflow-hidden bg-stone-100 ${className}`}>
        <img
          src={safeUrl}
          alt={alt}
          loading={loading}
          onError={() => setFailedUrl(safeUrl)}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center overflow-hidden bg-stone-200/75 text-stone-400 ${className}`}
    >
      <svg
        data-testid="product-image-placeholder"
        aria-hidden="true"
        viewBox="0 0 64 64"
        fill="none"
        className="h-1/2 w-1/2 max-h-14 max-w-14"
      >
        <rect
          x="10"
          y="10"
          width="44"
          height="44"
          rx="10"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <circle cx="24" cy="24" r="4.5" fill="currentColor" opacity="0.65" />
        <path
          d="M14 44 L26 32 L35 41 L43 31 L52 44 L52 46 C52 49.3137 49.3137 52 46 52 L18 52 C14.6863 52 12 49.3137 12 46 Z"
          fill="currentColor"
          opacity="0.55"
        />
      </svg>
    </div>
  );
}
