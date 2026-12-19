# checkout

## What
The checkout page `/checkout`: collapsible order summary with "Edit cart" and a subtotal / delivery
fee / total (items) breakdown, name, mobile, district (with suggestions), address, optional note
(with live character counter), opt-in saved delivery details, an explicit Payment method (Cash on
delivery) section, the Turnstile human check, links to `/terms` and `/privacy`, and Place order
(guest, cash on delivery).

## How
- `validate.ts` checks the form before any request: the API's limits (name 1 to 200, address 5 to 800,
  district 2 to 100 characters, after trimming) with plain messages, and the phone via
  `src/lib/phone.ts` (sent as `01XXXXXXXXX`).
- `districts.ts` holds shop-specific district suggestions (`DISTRICTS`) wired to `<datalist id="district-list">`; free text (2–100 chars) stays valid.
- `saved-details.ts` manages opt-in `localStorage` persistence (`qrew-store.delivery-details`) for
  name, phone, district and address only (never `note`). The checkbox is unchecked by default, saves
  only after a successful checkout, and "Forget saved details" clears the key.
- `useCartRefresh()` re-checks prices and availability when the page opens (same logic as the cart),
  rendered via shared `CartRefreshBanner` (`src/components/CartRefreshBanner.tsx`).
  The order summary uses a `<details>` element keeping the item count and total visible in `<summary>`,
  with shared `TotalsBreakdown` (`src/components/TotalsBreakdown.tsx`, `variant="embedded"`) below the
  items, and auto-expands if any line is blocking or has a stock error. Above Turnstile, a static
  Payment method card identifies Cash on delivery (COD). Place order is disabled while this check runs,
  and gone or sold-out lines show a Remove button and block it until removed.
- When `isDemoPreviewEnabled(config)` (`src/lib/demo-preview.ts`) is true, `CheckoutPage.tsx` adds a
  separate dashed demo estimate box below `<details>` (`DemoCouponBox` for `DEMO10` + district-based
  `demoDeliveryFeeMinor` + demo estimated grand total + `DemoApiNotice`) and three `type="button"`
  triggers (`bKash (Demo)`, `Nagad (Demo)`, `Card (Demo)`) opening `PaymentPreviewModal.tsx` (using
  shared `ModalDialog`, `DemoApiNotice`, and zero credential inputs). None of these controls
  submit the form or alter the `POST /checkout` request payload.
- `CheckoutPage.tsx` gets the key from `keyForOrder` (`src/lib/idempotency.ts`: kept in `sessionStorage`,
  reused while cart and details are unchanged, new when they change), calls `api.checkout`, and on
  success saves the non-personal order receipt (`src/lib/receipt-store.ts`), calls `clearAttempt`,
  clears the cart and goes to `/order/:orderNumber`.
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
