# Agent instructions for qrew-store

```
.agents/
├── README.md                    # This guide
├── claude-code.md               # Claude-Code-only notes, appended to the generated root CLAUDE.md
├── references/
│   └── web-standards/           # Vetted guides from Google Chrome's modern-web-guidance (Apache-2.0)
├── rules/
│   ├── security.md              # Always on: secrets, public repo, .env
│   └── storefront-client.md     # src/lib/qrew-storefront.ts is a verbatim copy
└── skills/
    ├── task/                    # One issue from plan to draft PR (+ review-checklist.md)
    ├── pre-pr-check/            # The quick CI checks, run locally before pushing
    ├── test-suite/              # Where tests go; happy / edge / error sections
    └── web-standards/           # Index of the guides in references/web-standards
```

These are the **sources**. `pnpm agents:sync` (`scripts/sync-agent-config.mjs`) mirrors them for
Claude Code into `CLAUDE.md`, `.claude/rules/` and `.claude/skills/`; never edit those generated files.
CI runs `pnpm agents:check` and fails when they are out of date.

Rules need frontmatter with `trigger: always_on`, or `trigger: glob` plus `globs: "a/**, b/**"`
(one comma-separated string), or the sync fails.

## Size limits

Root `AGENTS.md` at most about 75 lines, each rule about 40, each `SKILL.md` about 60 (task and
pre-pr-check excepted). Put long examples in a skill's own folder or `references/`. Never write prose
for what Biome, TypeScript or Vitest already check.

## Reviewer subagent model

`.claude/agents/reviewer.md` runs on `model: sonnet`: reviewing a bounded diff against a written
checklist does not need a larger model. If real defects start slipping through, set it to
`model: inherit`.
