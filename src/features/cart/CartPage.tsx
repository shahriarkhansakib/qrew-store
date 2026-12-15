import { Link, useLocation } from 'react-router';
import { QuantityInput } from '../../components/QuantityInput';
import { Empty } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { totalMinor } from '../../lib/cart-store';
import { parseLineErrors } from '../../lib/errors';
import { safeImageUrl } from '../../lib/product';
import { formatPrice } from '../../lib/qrew-storefront';

export function CartPage() {
  const { cart } = useApp();
  const lines = useCartLines();
  // Checkout sends line problems here ("not enough stock", "no longer sold") when it fails.
  const lineErrors = parseLineErrors(useLocation().state);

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
  return (
    <>
      <h1 className="text-2xl font-bold">Your cart</h1>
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
                  <button type="button" onClick={() => cart.remove(line.variantId)} className="btn">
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

      <p className="mt-4 flex justify-between text-lg font-bold">
        <span>Total</span>
        <span>{formatPrice(totalMinor(lines), currency)}</span>
      </p>
      <p className="mt-1 text-sm text-stone-600">
        Delivery fee is charged on delivery. The final total is confirmed when you place the order.
      </p>
      <Link to="/checkout" className="btn btn-primary mt-4 w-full">
        Checkout
      </Link>
    </>
  );
}
