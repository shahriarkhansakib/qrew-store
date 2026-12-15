import { Link } from 'react-router';
import { formatPrice, type Product } from '../../lib/qrew-storefront';
import { hasPriceRange, imageFor, isSoldOut, lowestPriceVariant } from '../../lib/product';

export function ProductCard({ product }: { product: Product }) {
  const image = imageFor(product, null);
  const price = lowestPriceVariant(product);
  const soldOut = isSoldOut(product);
  return (
    <li>
      <Link
        to={`/products/${encodeURIComponent(product.id)}`}
        className="block overflow-hidden rounded-lg border border-stone-200 bg-white hover:shadow-md"
      >
        <div className="aspect-square bg-stone-100">
          {image && (
            <img
              src={image.url}
              alt={image.alt ?? product.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="p-3">
          <h2 className="line-clamp-2 text-sm font-medium">{product.name}</h2>
          <p className="mt-1 text-sm text-stone-700">
            {price ? (
              <>
                {hasPriceRange(product) && 'From '}
                {formatPrice(price.priceMinor, price.currency)}
              </>
            ) : null}
          </p>
          {soldOut && <p className="mt-1 text-xs font-semibold text-red-700">Sold out</p>}
        </div>
      </Link>
    </li>
  );
}
