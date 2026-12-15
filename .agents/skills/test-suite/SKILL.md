---
name: test-suite
description: Write or extend Vitest tests (cart and checkout logic, the API client wrapper, pure helpers, repo scripts) organised into happy paths, edge cases and error cases. Use whenever adding or changing logic in src/lib or a feature, or a repo script.
---

# Test suite

## Where tests go
- **Shared logic** (`src/lib/`): `src/lib/__tests__/<name>.test.ts`, run by `pnpm test`.
- **Feature logic** (`src/features/<feature>/`): `src/features/<feature>/__tests__/<name>.test.ts`.
  Test the pure helpers and state logic (cart reducer, checkout error mapping), not rendered markup.
- **Repo scripts:** `scripts/<name>.test.mjs`, run by `pnpm test:scripts` (Vitest globals).

## Shape of every new or changed suite
```ts
import { describe, expect, it } from 'vitest';

describe('<unit under test>', () => {
  describe('happy paths', () => {
    // the intended use, one test per distinct successful outcome
  });
  describe('edge cases', () => {
    // empty cart, limits, long and Bangla text, duplicates, repeated actions
  });
  describe('error cases', () => {
    // invalid input, API errors by code, network failure
  });
});
```

## Catalogue
Edge cases: an empty cart or catalogue; one item and many; quantity 1 and 20; the same variant added
twice; a product with no images or no available variant; long, Unicode and Bangla text (`বাংলা`);
`nextCursor` at the last page; corrupt or missing `localStorage`.

Error cases: each error code in the doc's Errors table; a non-JSON error body; a network failure;
an invalid phone (`01XXXXXXXXX` and `+880…` are valid); a fraction of a minor unit.

## Checklist
- Assert behaviour (returned values, resulting state, the request sent), not internals.
- No real network: mock `fetch` (`vi.stubGlobal('fetch', vi.fn())`) and assert the URL, headers
  (`X-Qrew-Storefront-Key`, `Idempotency-Key`) and that no credentials are sent.
- No real dates or random ids where they matter: inject them.
- Test names read as sentences: `it('keeps the idempotency key when retrying the same cart')`.
- Run the suites you changed and report the real result.
