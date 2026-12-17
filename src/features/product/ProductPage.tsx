import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { type BreadcrumbItem, Breadcrumbs } from '../../components/Breadcrumbs';
import { QuantityInput } from '../../components/QuantityInput';
import { Empty, ErrorState, Loading } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { canAddLine, MAX_LINES, MAX_QUANTITY } from '../../lib/cart-store';
import {
  defaultSelection,
  extraFields,
  findVariant,
  hasPriceRange,
  imageFor,
  isOptionAvailable,
  isSoldOut,
  lowestPriceVariant,
  optionValues,
  safeImages,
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
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);

  const variant = findVariant(product, selection);
  const thumbnails = safeImages(product);
  const defaultImage = imageFor(product, variant?.id ?? null);
  const pickedImage = selectedImageUrl
    ? (thumbnails.find((img) => img.url === selectedImageUrl) ?? null)
    : null;
  const activeImage = pickedImage ?? defaultImage;
  const mainImageUrl = activeImage ? safeImageUrl(activeImage.url) : null;

  const category = textField(product, 'category');
  const description = textField(product, 'description');
  const specs = extraFields(product);
  const canBuy = variant?.available === true;
  const inCart = variant
    ? (cartLines.find((line) => line.variantId === variant.id)?.quantity ?? 0)
    : 0;

  const crumbs: BreadcrumbItem[] = [{ label: 'Shop', to: '/' }];
  if (category) {
    crumbs.push({ label: category, to: `/?category=${encodeURIComponent(category)}` });
  }
  crumbs.push({ label: product.name, to: `/products/${encodeURIComponent(product.id)}` });

  function selectOption(name: string, value: string) {
    const nextSelection = { ...selection, [name]: value };
    const nextVariant = findVariant(product, nextSelection);
    setSelection(nextSelection);
    setAdded(false);
    setLimitError(null);
    // When switching to a variant that has its own safe image, show that image again.
    if (nextVariant && thumbnails.some((img) => img.variantId === nextVariant.id)) {
      setSelectedImageUrl(null);
    }
  }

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
        imageUrl: defaultImage ? safeImageUrl(defaultImage.url) : null,
      },
      quantity,
    );
    setAdded(true);
  }

  return (
    <>
      <Breadcrumbs items={crumbs} />

      <article className="grid gap-6 md:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-lg bg-stone-100">
            {mainImageUrl && (
              <img
                src={mainImageUrl}
                alt={activeImage?.alt ?? product.name}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          {thumbnails.length > 1 && (
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {thumbnails.map((thumb, index) => {
                const isActive = thumb.url === activeImage?.url;
                return (
                  <li key={thumb.url} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={isActive}
                      aria-label={thumb.alt ?? `View image ${index + 1} of ${product.name}`}
                      onClick={() => setSelectedImageUrl(thumb.url)}
                      className={`block h-16 w-16 overflow-hidden rounded border-2 bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                        isActive ? 'border-stone-900' : 'border-transparent hover:border-stone-400'
                      }`}
                    >
                      <img src={thumb.url} alt="" className="h-full w-full object-cover" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="text-2xl font-bold wrap-break-word">{product.name}</h1>
          {variant && (
            <p className="mt-2 text-xl">{formatPrice(variant.priceMinor, variant.currency)}</p>
          )}
          {description && (
            <p className="mt-3 whitespace-pre-line wrap-break-word text-stone-700">{description}</p>
          )}

          {product.optionNames.map((name) => (
            <fieldset key={name} className="mt-4">
              <legend className="text-sm font-medium">{name}</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {optionValues(product, name).map((value) => {
                  const isSelected = selection[name] === value;
                  const available = isOptionAvailable(product, selection, name, value);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={isSelected}
                      aria-disabled={!available || undefined}
                      onClick={() => selectOption(name, value)}
                      className={`btn ${isSelected ? 'btn-primary' : ''} ${
                        !available ? 'opacity-60' : ''
                      }`}
                    >
                      {value}
                      {!available && <span className="ml-1 text-xs">(sold out)</span>}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div
            className="mt-4 flex flex-wrap items-center gap-3 text-sm font-medium"
            aria-live="polite"
          >
            <p>{!variant ? 'This combination is not sold.' : canBuy ? 'Available' : 'Sold out'}</p>
            {inCart > 0 && (
              <p className="rounded bg-stone-200/70 px-2 py-0.5 text-xs text-stone-900">
                In cart: {inCart}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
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

          {specs.length > 0 && (
            <section className="mt-6 border-t border-stone-200 pt-4">
              <h2 className="text-sm font-semibold text-stone-900">Details</h2>
              <dl className="mt-2 divide-y divide-stone-200 text-sm">
                {specs.map((spec) => (
                  <div key={spec.label} className="flex flex-wrap justify-between gap-2 py-2">
                    <dt className="font-medium text-stone-600 wrap-break-word">{spec.label}</dt>
                    <dd className="text-stone-900 wrap-break-word">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </article>

      {category && <RelatedProducts productId={product.id} category={category} />}
    </>
  );
}

function RelatedProducts({ productId, category }: { productId: string; category: string }) {
  const { api } = useApp();
  const related = useAsync(() => api.products({ category, limit: 5 }), [api, category]);

  if (related.state.status !== 'ready') return null;
  const items = related.state.data.items.filter((item) => item.id !== productId).slice(0, 4);
  if (items.length === 0) return null;

  return (
    <section className="mt-10 border-t border-stone-200 pt-6">
      <h2 className="text-lg font-semibold text-stone-900">Related products</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => {
          const image = imageFor(item, null);
          const price = lowestPriceVariant(item);
          const soldOut = isSoldOut(item);
          return (
            <li
              key={item.id}
              className="overflow-hidden rounded-lg border border-stone-200 bg-white hover:shadow-md"
            >
              <Link to={`/products/${encodeURIComponent(item.id)}`} className="block">
                <div className="aspect-square bg-stone-100">
                  {image && (
                    <img
                      src={image.url}
                      alt={image.alt ?? item.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="p-3">
                  <h3 className="line-clamp-2 text-sm font-medium">{item.name}</h3>
                  {price && (
                    <p className="mt-1 text-sm text-stone-700">
                      {hasPriceRange(item) && 'From '}
                      {formatPrice(price.priceMinor, price.currency)}
                    </p>
                  )}
                  {soldOut && <p className="mt-1 text-xs font-semibold text-red-700">Sold out</p>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
