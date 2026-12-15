# Review checklist (qrew-store)

Review `git diff origin/main...HEAD -- . ':!pnpm-lock.yaml'` (and `git log origin/main..HEAD`)
against the issue. Report findings as **Blockers**, **Should fix**, **Nits**:
`path:line - what is wrong, why it matters, what to do`. Say "no findings" for a section only after
checking it. Skip the generated agent files (`CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, the
manifest). Don't check what CI enforces (format, lint, types).

## Scope
- Every acceptance criterion is met, and nothing unrelated changed.

## The API client and the doc
- `src/lib/qrew-storefront.ts` is unchanged, or re-copied whole from the doc. A hand edit is a **blocker**.
- Features call the API only through the `src/lib/` wrapper; no `fetch` in features. No `@qrew/*` import.
- Requests send the storefront key and no credentials (no cookies).

## Money and checkout
- Amounts stay integers in minor units until display; no float arithmetic (**blocker** if broken).
- One `Idempotency-Key` per order attempt: reused on retry of the same cart and details, replaced
  when anything changes. Tests cover both.
- After every failed checkout the Turnstile widget is reset and a new token is required.
- Every error code in the doc's Errors table has a message. Stock, archive and variant errors point at
  the cart line; `VALIDATION_ERROR` points at the field; `RATE_LIMITED` respects `Retry-After`.
- Quantities stay within 1–20 per variant; the cart survives corrupt `localStorage`.

## Security (public repo)
- No secret, token, `.env` content or real personal data. Only public values in `VITE_*` variables.
- No `dangerouslySetInnerHTML` with API or user text.

## UI
- Loading, empty and error states on each page; usable at 360px; keyboard-reachable controls with
  accessible names and visible focus.

## Tests
- New or changed behaviour has tests in **happy paths**, **edge cases**, **error cases** sections.
  No real network: `fetch` is mocked.

## Docs and workflow
- Each changed feature folder's `AGENTS.md` matches what the code does; `pnpm agents:sync` was run.
- Commits and the PR carry no AI attribution.
