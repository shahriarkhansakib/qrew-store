---
trigger: glob
globs: "src/lib/**, src/features/**"
---

# The Storefront API client

- `src/lib/qrew-storefront.ts` is a **verbatim copy** of the client in section 3 of Qrew's
  `docs/storefront-integration.md`, with a header comment naming that source. Never edit it by hand.
  To update it, re-copy the whole section.
- If the client or the doc is wrong (types, errors, behaviour), stop and report it for the Qrew repo.
  Do not patch around it here: this site exists to prove that the doc works for an outside developer.
- App code wraps the client in `src/lib/` (configuration, error-to-message mapping, retries). Features
  use the wrapper, never `fetch` directly.
- Prices are integers in **minor units** until displayed. Never do float arithmetic on amounts.
- Checkout: one `Idempotency-Key` per order attempt (`crypto.randomUUID()`), reused on retry of the
  same cart and details and replaced when anything changes. After any failed checkout, reset the
  Turnstile widget and wait for a new token.
- No `@qrew/*` imports and no copying of Qrew's private code: only the published doc.
