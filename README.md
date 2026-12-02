# GY Fashion

A bilingual (Arabic-first / English) brand storefront for **GY Fashion**, with a
Supabase-backed catalogue and a planned single-admin PIM for keeping stock and
price in sync with **noon Egypt** and **Amazon.eg**.

> **Project facts, decisions and research:** see [`PROJECT-FACTS.md`](./PROJECT-FACTS.md).
> **Marketplace API setup:** see [`API-SETUP.md`](./API-SETUP.md).
> **Current build status / handoff:** see [`SESSION-STATUS.md`](./SESSION-STATUS.md).

The storefront does **not** take payments. Product pages link to the existing
noon/Amazon listings.

## What is in this version

- Arabic RTL homepage and English homepage
- Full-viewport 2.5D hero: five colourways, swipe/keyboard/arrow control,
  information drawer, RTL/LTR mirrored wipe and 3D panel tilt
- Product rail with 1:1 white cutouts, names, prices and details links
- Individual product pages with size table, colour switcher, noon/Amazon buy
  buttons and a WhatsApp question link
- Newsletter section: 10% code `GY10`, optional Supabase signup, WhatsApp handoff
- Footer with shop, marketplace and contact links
- 13 static pages, mobile-first, reduced-motion support, no-JS hero fallback
- Admin at `/admin` is currently a **professional “coming soon” placeholder** —
  the stock/price PIM and the marketplace sync are deferred (tracked in the repo issues)
- Live-ish stock + price **read from noon and Amazon** (read-only) by a scheduled
  GitHub Action that publishes a public JSON the page fetches — see
  [`LIVE-STOCK.md`](./LIVE-STOCK.md)
- Cloudflare Worker scaffold for the noon/Amazon sync (`worker/`)
- Supabase schema for products, variants, shared stock pools, channel mappings,
  inventory ledger, order notifications, sync jobs, subscribers and audit log
- Priority-mirror logic in the `channel_quantities` view:
  - 0 available → 0 on both channels
  - 1 available → priority channel only (Amazon by default)
  - 2+ available → full quantity on both channels
  - optional `safety_stock` buffer per variant
  - panic switch zeroes both channels

## Run locally

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 4321
```

Open <http://127.0.0.1:4321>. Build with `npm run build`; output goes to `dist/`.

## Customise the storefront

- Products, prices, sizes, colourways, marketplace URLs and all AR/EN copy:
  `src/data/catalog.ts`
- Marketplace IDs (noon SKUs, Amazon ASINs, noon slug): `src/data/marketplace.json`
- Visual language and responsive rules: `src/styles/global.css`
- Product cutouts: `public/products/puffer-*.webp`
- Logo: `public/logo.png` (use this exact file, never redraw it)

The WhatsApp number comes from `PUBLIC_WHATSAPP_NUMBER` (digits only, no `+`) —
set it in `.env` and in the Cloudflare Pages environment. If it is not set, the
WhatsApp links are not rendered.

## Supabase setup

Full instructions: [`supabase/README.md`](./supabase/README.md).

1. Create a free Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Optional: run `supabase/seed.sql` to create the five colourways as draft
   products with zero stock and the known ASIN/noon identifiers.
4. Create the single admin user in **Authentication → Users**, then insert that
   UUID into `public.admin_users`.
5. Copy the project URL and anon key into `.env` (see `.env.example`).

The public site still reads its catalogue from `src/data/catalog.ts`. The admin
will read/write Supabase. The schema enforces RLS: the public can read active
products/images and a safe stock-status view; the single admin has full PIM
access; anonymous users may insert a newsletter email but cannot read the list.

Marketplace secrets and the service-role key belong in the sync worker, never in
the browser or the Astro env.

## Admin (`/admin`)

The full admin (stock + price PIM) is **deferred**. For now `/admin` serves a
professional **“coming soon”** placeholder (`src/pages/admin/index.astro`,
Arabic-first with an EN toggle). It states that the dashboard is in progress and
links to the noon Seller Lab / Amazon Seller Central panels and back to the
store. It is `noindex` and does not touch Supabase.

The previous PIM (per-platform stock, one price, mirror/split stock modes, the
hold-to-confirm panic stop) and the noon/Amazon sync are tracked as a later
update in the repository issues. The Supabase schema and the Cloudflare Worker
scaffold stay in the repo, ready to reconnect.

## Sync model (API-based)

- Save in admin → write to Supabase → enqueue a `sync_jobs` row
- Cloudflare Worker claims the job → noon/Amazon API → writes status/error back
- Exact endpoints, auth and payloads: [`MARKETPLACE-API.md`](./MARKETPLACE-API.md)
- Worker scaffold: [`worker/`](./worker/) (run it with `wrangler deploy`)
- Shared stock pools (`stock_group` + `is_stock_owner`) stop navy/navy-red from
  double-counting the same physical units

CSV is **not** the sync mechanism. It is only an optional one-time import for
the initial catalogue. Existing listings are mapped by `external_sku` /
`external_id` in `variant_channels`.

## Deploy to Cloudflare Pages (free)

- Build command: `npm run build`
- Output directory: `dist`
- Free URL: `https://<project>.pages.dev`
- No custom domain required for launch
- No Vercel, GitHub Pages, Framer, Telegram, R2 or Cloudflare Access

## Next milestones

1. Add the read secrets in GitHub (`NOON_CREDENTIALS_JSON`,
   `NOON_WAREHOUSE_CODE`, `APIFY_TOKEN`) and run the **live-stock** Action once —
   the first run prints the raw response so the stock mapping can be confirmed.
   See [`LIVE-STOCK.md`](./LIVE-STOCK.md).
2. Replace the placeholder WhatsApp number with the real business number (set
   `PUBLIC_WHATSAPP_NUMBER` in `.env` and in Cloudflare Pages).
3. Amazon is read via Apify (`APIFY_TOKEN`); upgrade to the official SP-API later
   if a Developer Profile is approved (no site or JSON-shape change needed).
4. Order notifications: admin feed + WhatsApp contact; optional WhatsApp Cloud API.
5. When/if the write path returns: restore the admin PIM and the Worker sync (see
   the tracking issue); the Supabase schema + Worker stay in the repo.

## License

The **source code** is [MIT licensed](./LICENSE).

The **brand assets are not**. The GY Fashion name, monogram/logo, product
photography, jacket designs, colourways, and copy remain © GY Fashion, all
rights reserved. See [`NOTICE.md`](./NOTICE.md). Amazon, noon, and WhatsApp
marks belong to their respective owners and are used only to link to GY
Fashion's own listings and contact channel.

## Notes on cost

The stack is intended to stay at **$0**:

- Cloudflare Pages/Workers free tier
- Supabase free tier (keep-alive cron to avoid the 7-day pause)
- WhatsApp Business click-to-chat for customer contact
- No paid domain, ads, email service or storage add-on

Amazon SP-API requires an AWS account with a card on file and a Professional
selling account; the APIs themselves are free. GS1 barcodes may be required for
new products if a GTIN exemption is not granted. Existing listings already have
their marketplace identifiers.