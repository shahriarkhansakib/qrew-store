import { Link } from 'react-router';
import { Empty } from '../../components/States';
import { useApp, useCartLines } from '../../lib/app-context';
import { MAX_QUANTITY, totalMinor } from '../../lib/cart-store';
import { formatPrice } from '../../lib/qrew-storefront';
import { safeImageUrl } from '../../lib/product';

export function CartPage() {
  const { cart } = useApp();
  const lines = useCartLines();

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
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label htmlFor={`qty-${line.variantId}`} className="sr-only">
                    Quantity of {line.productName}
                  </label>
                  <input
                    id={`qty-${line.variantId}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_QUANTITY}
                    value={line.quantity}
                    onChange={(event) => {
                      // An empty or zero box while typing must not delete the line: Remove does that.
                      const next = Number(event.target.value);
                      if (next >= 1) cart.setQuantity(line.variantId, next);
                    }}
                    className="input w-20"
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
