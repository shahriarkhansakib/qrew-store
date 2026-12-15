---
name: pre-pr-check
description: Run the quick CI checks locally with quiet output (CI runs the full gate), then confirm the issue branch is safe to push and open as a draft pull request into main. Use before saying a task is finished, before pushing, and before opening a PR.
---

# Pre-PR check

## 1. Run the quick checks
CI (`.github/workflows/ci.yml`) runs every step on every PR and is the gate. Locally, run these once at
the end of the task, in this order, from the repository root. Stop at the first failure, fix it, and
start again from that step. Skip a step whose "When" does not match
`git diff --name-only origin/main...HEAD`. If CI changes, follow `ci.yml` and update this table.

| CI step | Local command | When |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` (if it fails: `pnpm install`, commit `pnpm-lock.yaml`) | `package.json` or the lockfile changed |
| Format | `pnpm format:check` (fix with `pnpm format`) | always |
| Lint | `pnpm lint` | always |
| Agent files in sync | `pnpm agents:check` (if it fails: `pnpm agents:sync`, commit the result) | `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `scripts/` changed, or a feature folder added |
| Script tests | `pnpm test:scripts --reporter=dot` | `.agents/`, `.claude/` or `scripts/` changed |
| Typecheck | `pnpm typecheck` | always |
| Unit tests | `pnpm exec vitest related --run --reporter=dot <changed src files>`; the full `pnpm test` when `src/lib/` or a config changed | always |
| Build | `pnpm build` | `vite.config.ts`, `index.html`, `public/`, `tsconfig*` or `package.json` changed; otherwise CI covers it |

Report each result as PASSED / FAILED / NOT RUN.

## 2. Confirm before pushing
- You are on `<type>/<issue>-<slug>`, never `main` (`git branch --show-current`).
- Conventional commits, no AI attribution. Several commits are fine: the PR is squash-merged.
- Every changed feature folder's `AGENTS.md` still describes the code.
- `git diff origin/main...HEAD` holds no `.env` file, secret, real personal data, debug log or
  unrelated change. Check the diff; never open a `.env` file.

## 3. Push and open the draft PR
Push the branch and open the draft PR as in step 8 of the `task` skill. Never push to `main`,
force-push, rebase, skip hooks, mark the PR ready or merge.
