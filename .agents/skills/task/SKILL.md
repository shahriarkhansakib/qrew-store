---
name: task
description: Take one GitHub issue from start to a draft pull request - read it, branch from main, post a plan on the issue, implement with tests (stopping only when an open question would change what a shopper sees or can do), run the quick checks, review, push and open a draft PR. Use when asked to work on, implement or "/task" an issue number.
---

# /task <issue-number>

The whole loop for one issue. Follow the Git hard rules in the root `AGENTS.md` at every step. CI is
the full gate, so don't run or read back what it already does, and keep write-ups short.

## 1. Read the issue
`gh issue view <n> --comments`: the body and **every comment** (later comments can approve, amend or
narrow the plan).

## 2. Refuse to start when
- `git status --porcelain` prints anything. Report the files and stop; never stash, reset or discard.
- The issue is closed, or an open PR already exists for `#<n>` (`gh pr list --state open --search "<n>"`).
- The latest comment says blocked or waiting on the owner.
- The issue has no **Acceptance criteria**, or they are empty. Ask the owner to add them and stop.

## 3. Branch from the latest `origin/main`
```sh
git fetch origin && git switch -c <type>/<n>-<slug> origin/main
```
`<type>` is `feat|fix|chore|docs|refactor|test`; `<slug>` is two to four words from the title.
Never branch from a local `main`: in a worktree it is usually checked out elsewhere. Keep a clean
branch the owner already created for this issue. To resume, switch to the branch and
`git merge origin/main`. Never reuse a merged PR's branch.

**Worktrees** (issues run in parallel, one worktree each, created and removed by the owner): stay in
this folder and never touch another worktree; `.env*` files are not copied (ask the owner); start
`pnpm dev` on a free port if 5173 is taken; `git stash` is shared, so never pop another issue's
stash; run `pnpm install` if `node_modules` is missing.

## 4. Plan, post it, continue
Read only the code the issue touches, the nearest `AGENTS.md` of each folder you will edit, and the
rules that apply (`storefront-client` for anything calling the API). For UI work, open only the
`web-standards` guide you need. Write a plan of **at most about a page** that does not restate the
issue: what you found, files and approach, the tests (happy / edge / error), and open questions each
with your default answer. Write it to a temp file **outside the repository**, then
`gh issue comment <n> --body-file <file>` and **continue** with your defaults.

**Stop and wait** only when a question changes what a shopper sees or can do and nobody has decided
it, when the API or its doc seems wrong (report it for the Qrew repo), or when the owner asked you
to wait. Post amendments as a comment before implementing them.

## 5. Implement
- Follow the plan; if it has to change, say so and why.
- Tests in happy / edge / error sections (`test-suite` skill). While iterating, run only your test
  files (`pnpm exec vitest run <path>`).
- Create or update the `AGENTS.md` (`## What`, `## How`, `## Why`) of every feature folder whose
  behaviour changed. After editing any `AGENTS.md` or `.agents/` file, run `pnpm agents:sync` and
  commit the generated files.
- Commit per finished step with conventional messages. No AI attribution anywhere.

## 6. Check
Run the `pre-pr-check` skill once, at the end. Report every check as PASSED / FAILED / NOT RUN.
Never use `--no-verify`; when a hook fails, fix the cause or stop and ask.

## 7. Review (risky diffs only)
Review **only when the diff touches** `src/lib/` (the API client wrapper, money, configuration),
checkout or cart logic, `scripts/`, `.claude/`, `.agents/`, CI or build config. Otherwise skip it:
the owner reviews every PR.
- **Claude Code:** run the `reviewer` subagent.
- **Other tools:** go through [`review-checklist.md`](review-checklist.md) on `git diff origin/main...HEAD`.
Fix blockers and should-fix items; fix nits or list them as left open.

## 8. Push and open a draft PR
Write the PR body to a temp file outside the repository, following `.github/PULL_REQUEST_TEMPLATE.md`,
with `Closes #<n>`. Keep it short: what changed and why, a **Read these closely:** line naming the
hand-written logic files, how to test (routes and clicks), and the check results.
```sh
git push -u origin <type>/<n>-<slug>
gh pr create --draft --base main --title "<type>(<scope>): <what>" --body-file <file>
```
Leave "I can explain every line" unticked.

## 9. Report
The PR URL, the check results, the review findings and what you did about them, and anything left
open. Never mark the PR ready and never merge it: the owner does both.
