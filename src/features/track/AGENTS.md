# track

## What
The `/track` demo preview page ("Where is my order?"): an order-number and optional Bangladesh
mobile lookup form that renders a fictional 4-step status timeline (`Pending → Confirmed → Shipped
→ Delivered`) alongside a red API-needed notice.

## How
- `TrackOrderPage.tsx` checks `isDemoPreviewEnabled(config)` (`src/lib/demo-preview.ts`); when
  `VITE_DEMO_PREVIEW=false`, `/track` renders `NotFoundPage` (`src/components/NotFoundPage.tsx`) so
  the demo route cleanly disappears alongside its header, footer, and order-confirmation links.
- Prefills the order-number field from `?order=` when navigated from `/order/:orderNumber`.
- Validates a numeric order number (`/^\d+$/`, ignoring an optional leading `#`) and, when filled
  in, a Bangladesh mobile number via `normalizePhone` (`src/lib/phone.ts`).
- Reads `?view=recent` to switch between the order-number lookup form (`Track by number`, default)
  and the session-scoped `Recent orders` view (`src/lib/receipt-store.ts`), driven by the Layer 2
  contextual sub-nav tabs (`src/components/SecondaryNavBar.tsx`), and shows a **Continue shopping**
  link to `/` after lookup submission or in the empty recent-orders state.
- Renders `DemoApiNotice` (`src/components/DemoApiNotice.tsx`) explaining that Qrew's Storefront
  API has no public guest order-status lookup endpoint yet, and displays purely fictional status
  steps without network calls or personal data.

## Why
Walkthrough clients ask how shoppers check whether an order has shipped, while Qrew's Storefront
API currently creates orders (`POST /checkout`) without a guest status lookup endpoint. Showing an
explicitly labeled demo preview communicates the planned UX without pretending live tracking works.
