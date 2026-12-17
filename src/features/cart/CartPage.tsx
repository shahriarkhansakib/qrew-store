import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { LineStatusNote } from '../../components/LineStatusNote';
import { QuantityInput } from '../../components/QuantityInput';
import { Empty } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { totalMinor } from '../../lib/cart-store';
import { isBlocking } from '../../lib/cart-refresh';
import { parseLineErrors } from '../../lib/errors';
import { safeImageUrl } from '../../lib/product';
import { formatPrice } from '../../lib/qrew-storefront';
import { useCartRefresh } from '../../lib/use-cart-refresh';
import { useDocumentTitle } from '../../lib/use-document-title';

export function CartPage() {
  useDocumentTitle('Cart');
  const { cart } = useApp();
  const lines = useCartLines();
  // Checkout sends line problems here ("not enough stock", "no longer sold") when it fails.
  const lineErrors = parseLineErrors(useLocation().state);
  // Prices and availability are re-checked against the API every time the cart is opened.
  const refresh = useCartRefresh();

  const [confirmClear, setConfirmClear] = useState(false);

  if (lines.length === 0) {
    return (
      <Empty title="Your cart is empty">
        <Link to="/" className="underline">
          Browse the shop
        </Link>
      </Empty>
    );
  }

  const currency = lines[0]?.currency ?? 'BDT';
  const formattedTotal = formatPrice(totalMinor(lines), currency);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Your cart</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Link to="/" className="underline">
            Continue shopping
          </Link>
          {confirmClear ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span>Clear all items?</span>
              <button type="button" onClick={() => setConfirmClear(false)} className="btn">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  cart.clear();
                  setConfirmClear(false);
                }}
                className="btn btn-primary"
              >
                Confirm clear
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className="underline">
              Clear cart
            </button>
          )}
        </div>
      </div>
      <div aria-live="polite" className="mt-1 text-sm text-stone-600">
        {refresh.checking && <p>Checking prices and availability…</p>}
        {!refresh.checking && refresh.unchecked && (
          <p>
            We could not check some items.{' '}
            <button type="button" onClick={refresh.recheck} className="underline">
              Try again
            </button>
          </p>
        )}
      </div>
      <ul className="mt-4 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
        {lines.map((line) => {
          const image = line.imageUrl ? safeImageUrl(line.imageUrl) : null;
          const problem = lineErrors[line.variantId];
          return (
            <li key={line.variantId} className="flex gap-3 p-3">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded bg-stone-100">
                {image && <img src={image} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/products/${encodeURIComponent(line.productId)}`}
                  className="font-medium underline"
                >
                  {line.productName}
                </Link>
                {line.variantLabel && <p className="text-sm text-stone-600">{line.variantLabel}</p>}
                <p className="text-sm">{formatPrice(line.priceMinor, line.currency)} each</p>
                <LineStatusNote
                  status={refresh.statuses[line.variantId]}
                  currency={line.currency}
                />
                {problem && (
                  <p role="alert" className="mt-1 text-sm text-red-700">
                    {problem}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <QuantityInput
                    id={`qty-${line.variantId}`}
                    label={`Quantity of ${line.productName}`}
                    value={line.quantity}
                    onCommit={(quantity) => cart.setQuantity(line.variantId, quantity)}
                  />
                  <button
                    type="button"
                    onClick={() => cart.remove(line.variantId)}
                    className={`btn ${isBlocking(refresh.statuses[line.variantId]) ? 'btn-primary' : ''}`}
                  >
                    Remove
                  </button>
                  <span className="ml-auto font-medium">
                    {formatPrice(line.priceMinor * line.quantity, line.currency)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="mt-4 space-y-1.5 rounded-lg border border-stone-200 bg-white p-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-stone-600">Subtotal</dt>
          <dd>{formattedTotal}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-stone-600">Delivery fee</dt>
          <dd className="text-stone-600">Charged on delivery</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-stone-200 pt-2 text-base font-bold">
          <dt>Total (items)</dt>
          <dd>{formattedTotal}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-stone-600">
        The final total is confirmed when you place the order.
      </p>
      {refresh.blocked ? (
        <>
          <p role="alert" className="mt-4 text-sm text-red-700">
            Remove the items marked above to continue.
          </p>
          <button type="button" disabled className="btn btn-primary mt-2 w-full">
            Checkout
          </button>
        </>
      ) : (
        <Link to="/checkout" className="btn btn-primary mt-4 w-full">
          Checkout
        </Link>
      )}
    </>
  );
}
