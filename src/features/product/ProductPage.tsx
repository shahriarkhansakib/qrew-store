import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Empty, ErrorState, Loading } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { canAddLine, MAX_LINES, MAX_QUANTITY } from '../../lib/cart-store';
import { QuantityInput } from '../../components/QuantityInput';
import {
  defaultSelection,
  findVariant,
  imageFor,
  optionValues,
  safeImageUrl,
  textField,
  variantLabel,
} from '../../lib/product';
import { formatPrice, type Product, StorefrontError } from '../../lib/qrew-storefront';
import { useAsync } from '../../lib/use-async';
import { useDocumentTitle } from '../../lib/use-document-title';

export function ProductPage() {
  const { id = '' } = useParams();
  const { api } = useApp();
  const { state, retry } = useAsync(() => api.product(id), [api, id]);
  useDocumentTitle(state.status === 'ready' ? state.data.name : 'Product');

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    if (state.error instanceof StorefrontError && state.error.status === 404) {
      return (
        <Empty title="Product not found">
          <Link to="/" className="underline">
            Back to the shop
          </Link>
        </Empty>
      );
    }
    return <ErrorState error={state.error} onRetry={retry} />;
  }
  return <ProductDetail key={state.data.id} product={state.data} />;
}

function ProductDetail({ product }: { product: Product }) {
  const { cart } = useApp();
  const cartLines = useCartLines();
  const [selection, setSelection] = useState(() => defaultSelection(product));
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);

  const variant = findVariant(product, selection);
  const image = imageFor(product, variant?.id ?? null);
  const description = textField(product, 'description');
  const canBuy = variant?.available === true;

  function add() {
    if (!variant || !canBuy) return;
    const check = canAddLine(cartLines, variant.id, quantity);
    if (check === 'max_quantity') {
      setAdded(false);
      setLimitError(`You can order at most ${MAX_QUANTITY} of this item.`);
      return;
    }
    if (check === 'max_lines') {
      setAdded(false);
      setLimitError(`Your cart can hold at most ${MAX_LINES} different items.`);
      return;
    }
    setLimitError(null);
    cart.add(
      {
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        variantLabel: variantLabel(variant),
        priceMinor: variant.priceMinor,
        currency: variant.currency,
        imageUrl: image ? safeImageUrl(image.url) : null,
      },
      quantity,
    );
    setAdded(true);
  }

  return (
    <article className="grid gap-6 md:grid-cols-2">
      <div>
        <div className="aspect-square overflow-hidden rounded-lg bg-stone-100">
          {image && (
            <img
              src={image.url}
              alt={image.alt ?? product.name}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        {product.images.length > 1 && (
          <ul className="mt-2 flex gap-2 overflow-x-auto">
            {product.images.map((thumb) => {
              const url = safeImageUrl(thumb.url);
              return url ? (
                <li
                  key={thumb.url}
                  className="h-16 w-16 shrink-0 overflow-hidden rounded bg-stone-100"
                >
                  <img
                    src={url}
                    alt={thumb.alt ?? product.name}
                    className="h-full w-full object-cover"
                  />
                </li>
              ) : null;
            })}
          </ul>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-bold">{product.name}</h1>
        {variant && (
          <p className="mt-2 text-xl">{formatPrice(variant.priceMinor, variant.currency)}</p>
        )}
        {description && <p className="mt-3 whitespace-pre-line text-stone-700">{description}</p>}

        {product.optionNames.map((name) => (
          <fieldset key={name} className="mt-4">
            <legend className="text-sm font-medium">{name}</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {optionValues(product, name).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selection[name] === value}
                  onClick={() => {
                    setSelection({ ...selection, [name]: value });
                    setAdded(false);
                    setLimitError(null);
                  }}
                  className={`btn ${selection[name] === value ? 'btn-primary' : ''}`}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
        ))}

        <p className="mt-4 text-sm font-medium" aria-live="polite">
          {!variant ? 'This combination is not sold.' : canBuy ? 'Available' : 'Sold out'}
        </p>

        <div className="mt-4 flex items-end gap-3">
          <div>
            <span aria-hidden="true" className="block text-sm font-medium">
              Quantity
            </span>
            <QuantityInput
              id="quantity"
              label="Quantity"
              value={quantity}
              onCommit={(next) => {
                setQuantity(next);
                setAdded(false);
                setLimitError(null);
              }}
              className="input w-16 text-center"
            />
          </div>
          <button type="button" onClick={add} disabled={!canBuy} className="btn btn-primary">
            Add to cart
          </button>
        </div>

        {limitError && (
          <p role="alert" className="mt-3 text-sm text-amber-800">
            {limitError}
          </p>
        )}

        {added && (
          <p role="status" className="mt-3 text-sm text-green-800">
            Added to your cart.{' '}
            <Link to="/cart" className="underline">
              View cart
            </Link>
          </p>
        )}
      </div>
    </article>
  );
}
