# cart

## What
The cart page `/cart`: lines with quantity change and remove, line totals, the cart total and a link
to checkout.

## How
- `CartPage.tsx` reads lines with `useCartLines()` and calls the store (`src/lib/cart-store.ts`), which
  keeps the cart in `localStorage` inside try/catch and drops corrupt or tampered saved data.
- Totals use `totalMinor` (integer minor units) and are shown with `formatPrice`.
- `QuantityInput` (`src/components/`) lets the box be cleared while typing and only reports valid
  quantities (1 to 20); **Remove** deletes the line.
- Checkout links here with router state `{ lineErrors }` (by variant id); `parseLineErrors` shows them
  under the matching lines ("Only 1 left", "may no longer be sold").

## Why
The header count, product page and checkout all share one store through `useSyncExternalStore`, so they
never disagree. Money never goes through floats. The page says the final total is confirmed when the
order is placed, because saved prices can be out of date.
