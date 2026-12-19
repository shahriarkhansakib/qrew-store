# cart

## What
The cart page `/cart` and the slide-over mini-cart drawer (`src/components/CartDrawer.tsx`): lines
with `-`/`+` quantity steppers and remove, line totals, a subtotal / delivery fee / total (items)
breakdown, "Continue shopping", inline "Clear cart" confirmation, and a link to checkout.

## How
- `CartPage.tsx` reads lines with `useCartLines()` and calls the store (`src/lib/cart-store.ts`), which
  keeps the cart in `localStorage` inside try/catch and drops corrupt or tampered saved data. Line
  thumbnails in both `CartPage.tsx` and `CartDrawer.tsx` render via `ProductImage`
  (`src/components/ProductImage.tsx`) so imageless or broken items show the mountain-and-sun SVG
  placeholder instead of an empty box.
- Totals use `totalMinor` (integer minor units) and render through shared `TotalsBreakdown`
  (`src/components/TotalsBreakdown.tsx`, `variant="card"`) with `formatPrice` as a 3-row breakdown
  (`Subtotal`, `Delivery fee: Charged on delivery`, and `Total (items)`).
- When `isDemoPreviewEnabled(config)` (`src/lib/demo-preview.ts`) is true, `CartPage.tsx` renders a
  separate dashed demo block below the real `<dl>` containing `DemoCouponBox` (`DEMO10` 10% sample
  discount), sample Dhaka (`৳60`) / outside-Dhaka (`৳120`) delivery rates, and `DemoApiNotice`,
  without altering the real `Subtotal` or `Total (items)` rows.
- `QuantityInput` (`src/components/`) wraps the number box with `-` / `+` stepper buttons (disabled at
  1 and 20) and lets the box be cleared while typing; **Remove** deletes the line.
- **Clear cart** uses an inline confirmation ("Cancel" / "Confirm clear", no `window.confirm`) to
  empty the cart and `localStorage`.
- `CartDrawer.tsx` (`src/components/`) wraps a native `<dialog>` via shared `ModalDialog`
  (`src/components/ModalDialog.tsx`) opened from the header `"Cart (N)"` link on non-`/cart` and
  non-`/checkout` routes (keeping the link real for middle-click/no-JS). Totals in the drawer are
  labeled as estimated until refreshed on `/cart` or `/checkout`.
- Checkout links here with router state `{ lineErrors }` (by variant id); `parseLineErrors` shows them
  under the matching lines ("Only 1 left", "may no longer be sold").
- On open, `useCartRefresh()` (`src/lib/use-cart-refresh.ts`) re-fetches each line's product once,
  surfaces progress via shared `CartRefreshBanner` (`src/components/CartRefreshBanner.tsx`), saves
  changed prices into the cart and marks lines: price changed (old and new price shown), gone (product
  or variant missing) or sold out. Gone and sold-out lines block **Checkout** until removed. A failed
  fetch only shows "could not check" with Try again and does not block.

## Why
The header count, product page and checkout all share one store through `useSyncExternalStore`, so they
never disagree. Money never goes through floats. The page says the final total is confirmed when the
order is placed, because saved prices can be out of date.
