# order

## What
The confirmation page `/order/:orderNumber`: order number, ordered items and total (when available),
"Pay cash on delivery", "Copy order number", "Print receipt", and "Continue shopping".

## How
- `OrderPage.tsx` reads the order number from the URL and resolves the receipt via `resolveReceipt`
  (`src/lib/receipt-store.ts`), checking router `state` first and falling back to `sessionStorage`
  (`qrew-store.last-order`) only when the stored `orderNumber` matches the route.
- "Copy order number" copies `#<orderNumber>` with `navigator.clipboard.writeText` and shows visible
  confirmation or a manual-select fallback when clipboard access is unavailable.
- "Print receipt" calls `window.print()`; header, footer (`Layout.tsx`) and action buttons carry
  `print:hidden`, and `src/index.css` sets print-friendly background/text colours.
- Links to `/contact` for post-order help (`print:hidden`). When `isDemoPreviewEnabled(config)` is
  true, also renders a `"Track order (Demo)"` link to `/track?order=<orderNumber>`.
- The cart was already cleared by checkout.

## Why
The API has no order lookup for shoppers, so saving only the non-personal receipt summary in
`sessionStorage` preserves the receipt across a same-tab reload without ever showing a stale receipt
under another order number or guessing totals for unknown orders.
