---
trigger: always_on
---

# Security rules for agents

- **This repository is public.** Nothing secret goes in code, tests, docs, commits, issues or PRs.
- Public by design, and fine to commit: the Storefront API URL, the publishable storefront key
  (`pk_live_…`), the Turnstile **site** key, the staff login URL. Everything in a `VITE_*` variable
  ships to every visitor's browser, so only these values may go there.
- Never in this repo: the Turnstile **secret**, Qrew database or admin credentials, Cloudflare API
  tokens, or anything from Qrew's private repository other than its published integration doc.
- Never read `.env*` files other than `.env.example`.
- Demo data is fictional: no real shopper names, phones or addresses in tests, fixtures or docs.
- Render API data with React (no `dangerouslySetInnerHTML`): product names and fields come from shop
  staff and are untrusted here.
- **Never tick "I can explain every line"** in a pull request; it is the human reviewer's statement.
- The Git hard rules are in the root `AGENTS.md`.
