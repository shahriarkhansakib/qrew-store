# contact

## What
The `/contact` page: store contact details, delivery areas/fees, estimated delivery timeframe,
missed delivery policy, and cancellation/return instructions.

## How
- `ContactPage.tsx` reads `storeName` through `useStoreIdentity()` (`src/components/TemplateText.tsx`,
  backed by the shared `useCatalog()` cache) so it shows neutral `"this store"` while loading or on
  `/catalog` error and `[Business Name]` only when the API returns a blank `storeName`.
- All contact, delivery, and return placeholders plus the shared `deliveryFeeNote` come from
  `STORE_DETAILS` in `src/lib/store-details.ts`, the single source shared with `/privacy`, `/terms`,
  and the footer in `Layout.tsx`.
- Linked from the footer in `Layout.tsx`, the legal navigation bar in `LegalLayout.tsx`, and the
  post-order help note on `/order/:orderNumber`. The `Shop / Contact & delivery` breadcrumb is
  rendered by Layer 2 (`src/components/SecondaryNavBar.tsx`), while the page keeps its bottom
  `Back to shop` link for long-scroll convenience.

## Why
Shoppers look for contact and delivery rules directly rather than digging inside legal policies.
Reading from `src/lib/store-details.ts` keeps `/contact`, `/terms`, `/privacy`, and the footer
consistent without features importing each other's internals.
