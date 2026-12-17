import { useState } from 'react';
import { Link } from 'react-router';
import { useApp, useCartLines } from '../../lib/app-context';
import { canAddLine, MAX_LINES, MAX_QUANTITY } from '../../lib/cart-store';
import {
  hasPriceRange,
  imageFor,
  isSoldOut,
  lowestPriceVariant,
  safeImageUrl,
  variantLabel,
} from '../../lib/product';
import { formatPrice, type Product } from '../../lib/qrew-storefront';

type Feedback = { kind: 'added'; text: string } | { kind: 'limit'; text: string } | null;

export function ProductCard({ product }: { product: Product }) {
  const { cart } = useApp();
  const lines = useCartLines();
  const [feedback, setFeedback] = useState<Feedback>(null);

  const image = imageFor(product, null);
  const price = lowestPriceVariant(product);
  const soldOut = isSoldOut(product);
  const quickAddVariant =
    product.optionNames.length === 0 &&
    product.variants.length === 1 &&
    product.variants[0]?.available === true
      ? product.variants[0]
      : null;
  const optionCount =
    product.variants.length > 1 || product.optionNames.length > 0 ? product.variants.length : 0;

  function onQuickAdd() {
    if (!quickAddVariant) return;
    const check = canAddLine(lines, quickAddVariant.id, 1);
    if (check === 'max_quantity') {
      setFeedback({ kind: 'limit', text: `Max ${MAX_QUANTITY} per item.` });
      return;
    }
    if (check === 'max_lines') {
      setFeedback({ kind: 'limit', text: `Cart limit of ${MAX_LINES} items reached.` });
      return;
    }
    const variantImage = imageFor(product, quickAddVariant.id);
    cart.add(
      {
        variantId: quickAddVariant.id,
        productId: product.id,
        productName: product.name,
        variantLabel: variantLabel(quickAddVariant),
        priceMinor: quickAddVariant.priceMinor,
        currency: quickAddVariant.currency,
        imageUrl: variantImage ? safeImageUrl(variantImage.url) : null,
      },
      1,
    );
    setFeedback({ kind: 'added', text: 'Added to cart.' });
  }

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-white hover:shadow-md">
      <Link to={`/products/${encodeURIComponent(product.id)}`} className="block flex-1">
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
          {optionCount > 0 && (
            <p className="mt-1 text-xs text-stone-500">
              {optionCount} {optionCount === 1 ? 'option' : 'options'}
            </p>
          )}
          {soldOut && <p className="mt-1 text-xs font-semibold text-red-700">Sold out</p>}
        </div>
      </Link>

      {quickAddVariant && (
        <div className="border-t border-stone-100 p-3 pt-2">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label={`Quick add ${product.name}`}
            className="btn w-full"
          >
            Quick add
          </button>
          {feedback && (
            <p
              role="status"
              className={`mt-1.5 text-xs ${
                feedback.kind === 'limit' ? 'text-amber-800' : 'text-green-800'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
