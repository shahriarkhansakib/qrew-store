# qrew-store: agent operating contract

## What this repository is

A **reference shop website** for Qrew's public Storefront API. It shows a shop's catalogue and takes
**guest cash-on-delivery orders**, which land in one Qrew office's Orders. It behaves exactly like a
client's own website: a separate repo, a static single-page app, HTTPS calls with a publishable key,
and **no access to Qrew's code or `@qrew/*` packages**. It is also the working example that client
developers copy from.

- **Stack:** Vite + React + TypeScript (strict), Biome (format and lint), Vitest, pnpm, Node 22.
- **Hosting:** Cloudflare Pages (static `dist/`, SPA fallback in `public/_redirects`).
- **The API contract** is Qrew's `docs/storefront-integration.md`. `src/lib/qrew-storefront.ts` is a
  verbatim copy of its client (rule `storefront-client`). A mismatch is reported on the Qrew repo, not
  patched here.

## Structure

- `src/main.tsx`, `src/App.tsx`: entry and routes.
- `src/features/<feature>/`: one folder per feature (catalog, product, cart, checkout, order), each with its
  own `AGENTS.md` (`## What`, `## How`, `## Why`). No feature imports another feature's internals.
- `src/lib/`: shared code (the copied client, formatting, config). Tests live in `__tests__/` next to
  the code.
- `scripts/`: repo tooling (agent sync, agent guard) with their tests.

## Commands (repository root)

- `pnpm dev`: dev server on http://localhost:5173. Copy `.env.example` to `.env.local` first.
- `pnpm build` / `pnpm preview`: production build to `dist/` and a local preview of it.
- `pnpm format:check` / `pnpm format`, `pnpm lint`: Biome.
- `pnpm typecheck`, `pnpm test` (Vitest unit), `pnpm test:scripts` (repo scripts).
- `pnpm agents:sync` / `pnpm agents:check`: regenerate / check the Claude Code files.

## Configuration and secrets

- Configuration comes from `VITE_*` variables (`.env.example`). Every one of them ends up in the built
  JavaScript, so **only public values** belong there: the API URL, the publishable storefront key,
  the Turnstile _site_ key and the staff login URL.
- The Turnstile **secret**, Qrew credentials and anything else private never appear in this repo. It
  is **public**.
- Never read `.env*` files other than `.env.example`.

## How to work here

- Every change starts from a GitHub issue with **Acceptance criteria** (issue forms in
  `.github/ISSUE_TEMPLATE/`). Agents use the `task` skill for the whole loop: plan on the issue,
  implement, check, review, draft PR.
- Tests use **happy paths**, **edge cases**, **error cases** sections (`test-suite` skill).
- Before pushing, run the quick checks (`pre-pr-check` skill). CI is the full gate.

## Git

Trunk-based: `main` is the only long-lived branch. **Issue → branch `<type>/<issue>-<slug>` from
`origin/main` → plan on the issue → draft PR into `main` → CI → the owner squash-merges.** Issues run
in parallel, each in a worktree the owner creates and removes. Conventional commits
(`feat(cart): merge repeated variants`). Bring in `main` with `git fetch origin && git merge origin/main`.

### Hard rules (agents)

Never merge, approve or mark a PR ready; never push to `main`; never force-push; never rebase; never
`git reset --hard`; never discard someone's local work (`git restore .`, `git checkout -- .`,
`git clean -f`, `git stash drop`/`clear`, `git branch -D`); never remove or move a worktree; never
delete remote branches; never skip
hooks (`--no-verify`); never commit `.env` files or secrets. **No AI attribution** in commits, PR
titles or PR descriptions. Never tick "I can explain every line" in a PR: the human reviewer does.

`.claude/settings.json` and the `scripts/agent-guard.mjs` hook back these rules up in Claude Code.
They are a speed bump, not a wall: the owner is the real gate.

## Agent configuration

- **Sources (edit these):** `AGENTS.md` files, `.agents/rules/`, `.agents/skills/`,
  `.agents/claude-code.md`. **Generated (never edit):** `CLAUDE.md` files, `.claude/rules/`,
  `.claude/skills/`, `.claude/.generated-manifest.json`. Run `pnpm agents:sync` after editing a
  source; CI fails when they are out of date.
- **Hand-written Claude Code files:** `.claude/settings.json`, `.claude/agents/reviewer.md`.
