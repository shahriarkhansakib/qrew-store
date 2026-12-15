# checkout

## What
The checkout page `/checkout`: order summary, name, mobile, district, address, optional note, the
Turnstile human check, links to `/terms` and `/privacy`, and Place order (guest, cash on delivery).

## How
- `validate.ts` checks the form before any request: the API's limits (name 1 to 200, address 5 to 800,
  district 2 to 100 characters, after trimming) with plain messages, and the phone via
  `src/lib/phone.ts` (sent as `01XXXXXXXXX`).
- `useCartRefresh()` re-checks prices and availability when the page opens (same logic as the cart).
  Place order is disabled while this check runs, and gone or sold-out lines show a Remove button and block it until removed.
- `CheckoutPage.tsx` gets the key from `keyForOrder` (`src/lib/idempotency.ts`: kept in `sessionStorage`,
  reused while cart and details are unchanged, new when they change), calls `api.checkout`, and on
  success calls `clearAttempt`, clears the cart and goes to `/order/:orderNumber`.
- On any failure it shows `describeError(...)` (`src/lib/errors.ts`): the banner, field messages, and
  stock messages on the matching order lines (`lineErrorsByVariant`: keyed by variant id; when items are
  no longer sold and no line is named, every line is flagged). "Change in cart" passes them to `/cart`. It then clears the token and bumps `resetCount`.
- `Turnstile.tsx` loads the script once (`turnstile-loader.ts`), calls `turnstile.render` once the form
  is on screen and `turnstile.remove` on cleanup, so React StrictMode's double mount leaves one widget.
  A `resetCount` change calls `turnstile.reset()`; a widget error shows a message with "Try again". Place order stays disabled until a new token arrives.

## Why
A reload after a network error must not create a second order, hence the key outside React state.
A Turnstile token works once, hence the reset after every failure. `IDEMPOTENCY_KEY_REUSED` also clears
the saved key. The Turnstile secret is never here; only the public site key is.
