import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ProductImage } from '../../components/ProductImage';
import { useApp, useCartLines } from '../../lib/app-context';
import { canAddLine, MAX_LINES, MAX_QUANTITY } from '../../lib/cart-store';
import { demoProductPromo, isDemoPreviewEnabled } from '../../lib/demo-preview';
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
  const { cart, config } = useApp();
  const demoEnabled = isDemoPreviewEnabled(config);
  const lines = useCartLines();
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState<Feedback>(null);

  const image = imageFor(product, null);
  const price = lowestPriceVariant(product);
  const soldOut = isSoldOut(product);
  const productUrl = `/products/${encodeURIComponent(product.id)}`;
  const singleVariant =
    product.optionNames.length === 0 &&
    product.variants.length === 1 &&
    product.variants[0]?.available === true
      ? product.variants[0]
      : null;
  const optionCount =
    product.variants.length > 1 || product.optionNames.length > 0 ? product.variants.length : 0;
  const promo =
    demoEnabled && price && !soldOut ? demoProductPromo(product.id, price.priceMinor) : null;

  function addSingleVariant(): 'added' | 'max_quantity' | 'max_lines' {
    if (!singleVariant) return 'max_lines';
    const check = canAddLine(lines, singleVariant.id, 1);
    if (check !== 'ok') return check;
    const variantImage = imageFor(product, singleVariant.id);
    cart.add(
      {
        variantId: singleVariant.id,
        productId: product.id,
        productName: product.name,
        variantLabel: variantLabel(singleVariant),
        priceMinor: singleVariant.priceMinor,
        currency: singleVariant.currency,
        imageUrl: variantImage ? safeImageUrl(variantImage.url) : null,
      },
      1,
    );
    return 'added';
  }

  function onAddToCart() {
    if (soldOut || !price) return;
    if (!singleVariant) {
      navigate(productUrl);
      return;
    }
    const result = addSingleVariant();
    if (result === 'max_quantity') {
      setFeedback({ kind: 'limit', text: `Max ${MAX_QUANTITY} per item.` });
      return;
    }
    if (result === 'max_lines') {
      setFeedback({ kind: 'limit', text: `Cart limit of ${MAX_LINES} items reached.` });
      return;
    }
    setFeedback({ kind: 'added', text: 'Added to cart.' });
  }

  function onBuyNow() {
    if (soldOut || !price) return;
    if (!singleVariant) {
      navigate(productUrl);
      return;
    }
    const result = addSingleVariant();
    if (result === 'max_lines') {
      setFeedback({ kind: 'limit', text: `Cart limit of ${MAX_LINES} items reached.` });
      return;
    }
    // If already at MAX_QUANTITY in the cart, proceed directly to checkout without exceeding 20.
    navigate('/checkout');
  }

  return (
    <li className="relative flex flex-col gap-4 overflow-hidden rounded-xl border border-stone-200 bg-white p-4 hover:shadow-md sm:flex-row sm:items-center">
      {promo?.bestSeller && (
        <span className="absolute right-0 top-0 rounded-bl-lg bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white">
          Best Selling · Demo
        </span>
      )}

      <Link
        to={productUrl}
        className="relative block aspect-square w-full shrink-0 overflow-hidden rounded-lg sm:w-36 md:w-40"
      >
        <ProductImage url={image?.url} alt={image?.alt ?? product.name} className="h-full w-full" />
        {promo && price && (
          <span className="absolute right-2 top-2 rounded-full bg-stone-900/90 px-2 py-0.5 text-[11px] font-semibold text-white">
            -{formatPrice(promo.discountMinor, price.currency)}
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div>
          <Link
            to={productUrl}
            className="line-clamp-2 text-base font-semibold text-stone-900 hover:underline"
          >
            {product.name}
          </Link>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            {price && (
              <p className="text-base font-bold text-stone-900">
                {hasPriceRange(product) && 'From '}
                {formatPrice(price.priceMinor, price.currency)}
              </p>
            )}
            {promo && price && (
              <span className="text-sm text-stone-500 line-through">
                {formatPrice(promo.compareAtMinor, price.currency)}
              </span>
            )}
          </div>

          {promo && price && (
            <p className="mt-1 inline-block rounded-full bg-stone-200/80 px-2.5 py-0.5 text-xs font-medium text-stone-800">
              Save {formatPrice(promo.discountMinor, price.currency)} (Demo)
            </p>
          )}

          {optionCount > 0 && (
            <p className="mt-1 text-xs text-stone-500">
              {optionCount} {optionCount === 1 ? 'option' : 'options'}
            </p>
          )}
          {soldOut && <p className="mt-1 text-xs font-semibold text-red-700">Sold out</p>}
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAddToCart}
              disabled={soldOut || !price}
              aria-label={`Add ${product.name} to cart`}
              className="btn flex-1 gap-1.5 px-3"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0"
              >
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="17" cy="20" r="1.5" />
                <path d="M3 4h2.2l2.2 10.5a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 7H6.2" />
              </svg>
              <span>Add To Cart</span>
            </button>
            <button
              type="button"
              onClick={onBuyNow}
              disabled={soldOut || !price}
              aria-label={`Buy ${product.name} now`}
              className="btn btn-primary flex-1 gap-1.5 px-3"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0"
              >
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span>Buy now</span>
            </button>
          </div>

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
      </div>
    </li>
  );
}
