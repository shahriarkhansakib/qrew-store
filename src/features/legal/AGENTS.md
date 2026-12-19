# legal

## What
Template `/privacy` and `/terms` pages for client stores: plain-language privacy policy and cash-on-delivery terms of sale with clearly marked placeholders.

## How
- Shared template placeholders (`STORE_DETAILS`) live in `src/lib/store-details.ts` so `/privacy`, `/terms`, `/contact`, and the footer read from one source without features importing each other's internals.
- `LegalLayout.tsx` provides the shared single-column layout (`LegalLayout`) and bottom navigation
  links (breadcrumbs for `/privacy` and `/terms` are rendered by Layer 2 in
  `src/components/SecondaryNavBar.tsx`). `PrivacyPage.tsx` and
  `TermsPage.tsx` import store-identity helpers directly from `src/components/TemplateText.tsx`
  (`useStoreIdentity`, `Placeholder`, `DetailValue`, `BusinessName`), reading `storeName` and
  `currency` from the shared `useCatalog()` cache (`src/lib/catalog-store.ts`) without issuing a
  second `GET /catalog` request.
- While `api.catalog()` is loading or fails, `useStoreIdentity` uses neutral wording (`"this store"` / `"the store's currency"`) so live shoppers never see `[Business Name]` flash or stick on error; bracketed placeholders appear only when the API responds with an empty value.
- `PrivacyPage.tsx` states what is collected (`name`, `phone`, `address`, `district`, `note`, local cart/retry storage, plus IP addresses and basic browser/device data for Turnstile bot checks and Qrew API rate limiting), why, who processes it (the shop, Qrew storing and managing orders on the shop's behalf, hosting/security providers), and how to request deletion.
- `TermsPage.tsx` covers guest cash-on-delivery ordering, confirmation calls, delivery placeholders, and cancellation/return placeholders.

## Why
Every storefront collects personal delivery details and processes IP/browser security signals, so it needs accurate legal pages before launch. Keeping placeholders in `src/lib/store-details.ts` and neutral fallback text during loading/error avoids flashing template markers to shoppers on live stores while surfacing empty store configuration to operators.
