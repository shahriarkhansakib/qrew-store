# legal

## What
Template `/privacy` and `/terms` pages for client stores: plain-language privacy policy and cash-on-delivery terms of sale with clearly marked placeholders.

## How
- `LegalLayout.tsx` provides the shared single-column layout (`useStoreIdentity`, `Placeholder`, `BusinessName`, `LegalLayout`), loading `api.catalog()` via `useAsync` to fill `storeName` (and `currency` on `/terms`).
- When `api.catalog()` is still loading, returns a blank name, or fails, `useStoreIdentity` falls back to `[Business Name]` so shoppers can always read both pages without an error screen.
- `PrivacyPage.tsx` states what is collected (`name`, `phone`, `address`, `district`, `note`, plus local cart/retry storage and Turnstile), why (delivery and contact), who processes it (the shop, Qrew, hosting/Turnstile providers), and how to request deletion.
- `TermsPage.tsx` covers guest cash-on-delivery ordering, confirmation calls, delivery placeholders, and cancellation/return placeholders.

## Why
Every storefront collects personal delivery details and needs accessible legal pages before launch. Client developers copy this repo and adapt the bracketed placeholders; rendering `storeName` through React avoids unsafe HTML injection while keeping the template working offline or before API configuration is live.
