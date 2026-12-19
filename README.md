# qrew-store

A reference shop website for the **Qrew Storefront API**. It shows a shop's catalogue and takes
**guest cash-on-delivery orders**, which land in the shop's Orders in Qrew. It is built exactly the
way a client's own website would be: a static single-page app that calls the API from the browser
with a publishable key.

It serves three purposes: testing the whole order flow end to end, proving Qrew's integration guide
(`docs/storefront-integration.md` in the Qrew repo), and giving client developers working code to copy.

## Run locally

Requirements: Node 22 and pnpm (`corepack enable`).

```sh
pnpm install
cp .env.example .env.local   # then fill in VITE_QREW_STOREFRONT_KEY
pnpm dev                     # http://localhost:5173
```

You need a running Qrew API and a storefront channel whose allowed origin is
`http://localhost:5173`. Locally, use Cloudflare's Turnstile test site key `1x00000000000000000000AA`,
which always passes.

## Configuration

| Variable                   | What it is                                              |
| -------------------------- | ------------------------------------------------------- |
| `VITE_QREW_API_URL`        | Storefront API base URL, ending in `/api/storefront/v1` |
| `VITE_QREW_STOREFRONT_KEY` | The channel's publishable key (`pk_live_…`)             |
| `VITE_TURNSTILE_SITE_KEY`  | Cloudflare Turnstile site key                           |
| `VITE_DEMO_PREVIEW`        | Optional (`true` by default). Set `false` to hide client-walkthrough demo preview UI |

All values are **public**: they are built into the JavaScript every visitor downloads. Nothing secret
belongs in this repository.

## Demo preview UI

By default (`VITE_DEMO_PREVIEW` unset or `true`), the storefront renders clearly labeled demo preview
surfaces for walkthrough features that require Qrew backend API endpoints before production use:

- **Header Sign In & Wishlist previews** in the top bar (read-only `<dialog>` modals explaining
  required customer account/wishlist APIs; zero credential inputs)
- **Price sorting & promotional card badges** on `/` (in-memory sort over currently loaded items and
  sample discount / compare-at / `"Best Selling"` badges that never alter cart or checkout prices)
- **Coupon (`DEMO10`) and delivery fee estimates** on `/cart` and `/checkout` (separate from the real
  items total)
- **Online payment previews (`bKash`, `Nagad`, `Card`)** on `/checkout` (read-only `<dialog>` modal;
  real orders remain cash on delivery)
- **Order tracking preview** on `/track` (fictional 4-step status timeline)

Every demo surface shows a red `Demo preview only — backend API integration required.` notice and
never modifies `POST /checkout` payloads. Set `VITE_DEMO_PREVIEW=false` to hide every demo surface
and turn `/track` into a 404.

## Deploy (Cloudflare Pages)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick
   this repository.
2. Build settings: framework preset **None**, build command `pnpm build`, output directory `dist`.
   Add the environment variable `NODE_VERSION` = `22`.
3. Add the three `VITE_*` variables above for **Production** (and **Preview** if you use previews).
4. **Save and Deploy.** `public/_redirects` sends every route to `index.html`, so deep links work.
5. Give the Qrew operator the resulting `https://<project>.pages.dev` origin: it must be added to the
   storefront channel's allowed origins and to the Turnstile widget's hostnames.

## Store details and legal pages (`/contact`, `/privacy` and `/terms`)

The contact/delivery page (`src/features/contact/`) and privacy policy and terms of sale pages
(`src/features/legal/`) are **templates, not legal advice**. Before launching a store, replace
**every** placeholder in `src/lib/store-details.ts` (address, contact details, delivery terms,
cancellation and return rules) with your own business details so shoppers never see a half-filled
mix, and have the legal text reviewed as needed.

## Working on this repository

Changes start from an issue and go through a draft pull request. The rules for people and agents are
in [`AGENTS.md`](AGENTS.md).
