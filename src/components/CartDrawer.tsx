import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useApp, useCartLines } from '../lib/app-context';
import { itemCount, totalMinor } from '../lib/cart-store';
import { safeImageUrl } from '../lib/product';
import { formatPrice } from '../lib/qrew-storefront';
import { QuantityInput } from './QuantityInput';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Slide-over mini-cart built on native `<dialog>` + `showModal()` for top-layer rendering,
 * focus containment, `Esc` dismissal and focus return. Prices shown are the saved cart snapshot
 * and are labeled as estimated until refreshed on `/cart` or `/checkout`.
 */
export function CartDrawer({ open, onClose }: CartDrawerProps) {
  const { cart } = useApp();
  const lines = useCartLines();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  const count = itemCount(lines);
  const currency = lines[0]?.currency ?? 'BDT';

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: native modal <dialog> handles Escape via showModal()
    <dialog
      ref={dialogRef}
      aria-labelledby="cart-drawer-title"
      onClose={onClose}
      onClick={(event) => {
        // Clicking the ::backdrop targets the <dialog> element itself.
        if (event.target === dialogRef.current) onClose();
      }}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-sm bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/45"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 p-4">
          <h2 id="cart-drawer-title" className="text-lg font-bold">
            Your cart ({count})
          </h2>
          <button type="button" onClick={onClose} className="btn">
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {lines.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-medium">Your cart is empty</p>
              <Link to="/" onClick={onClose} className="mt-2 inline-block text-sm underline">
                Browse the shop
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-stone-200">
              {lines.map((line) => {
                const image = line.imageUrl ? safeImageUrl(line.imageUrl) : null;
                return (
                  <li key={line.variantId} className="flex gap-3 py-3 first:pt-0">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded bg-stone-100">
                      {image && <img src={image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${encodeURIComponent(line.productId)}`}
                        onClick={onClose}
                        className="text-sm font-medium underline wrap-break-word"
                      >
                        {line.productName}
                      </Link>
                      {line.variantLabel && (
                        <p className="text-xs text-stone-600">{line.variantLabel}</p>
                      )}
                      <p className="mt-0.5 text-xs text-stone-700">
                        {formatPrice(line.priceMinor * line.quantity, line.currency)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <QuantityInput
                          id={`drawer-qty-${line.variantId}`}
                          label={`Quantity of ${line.productName}`}
                          value={line.quantity}
                          onCommit={(quantity) => cart.setQuantity(line.variantId, quantity)}
                        />
                        <button
                          type="button"
                          onClick={() => cart.remove(line.variantId)}
                          className="btn"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-stone-200 p-4">
            <p className="flex justify-between font-bold">
              <span>Estimated total</span>
              <span>{formatPrice(totalMinor(lines), currency)}</span>
            </p>
            <p className="mt-1 text-xs text-stone-600">
              Estimated total. Prices and availability are confirmed on the cart and checkout pages.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Link to="/checkout" onClick={onClose} className="btn btn-primary w-full">
                Checkout
              </Link>
              <Link to="/cart" onClick={onClose} className="btn w-full">
                View full cart
              </Link>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
