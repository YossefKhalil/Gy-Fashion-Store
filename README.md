# GY Fashion

A bilingual (Arabic-first / English) brand storefront for **GY Fashion**, with a
Supabase-backed product catalogue and a planned admin/PIM for syncing stock and
price to **noon Egypt** and **Amazon.eg**.

> **Project facts, decisions and research:** see [`PROJECT-FACTS.md`](./PROJECT-FACTS.md).

The storefront does **not** take payments. Product pages link to the existing
noon/Amazon listings.

## What is in this first version

- Arabic RTL homepage, English homepage
- Collection page and individual product pages for both languages
- Editorial hero, lookbook, brand story, marketplace CTAs, WhatsApp contact
- Responsive layout for mobile, tablet and desktop
- Local product data that is easy to replace with the Supabase catalogue
- Supabase schema for products, variants, channel mappings, inventory ledger,
  order notifications, sync jobs and audit log
- Priority mirror logic in the database view (`channel_stock`):
  - 0 available → 0 on both channels
  - 1 available → Amazon only (priority channel)
  - 2+ available → full quantity on both channels
  - optional `safety_stock` buffer per variant

## Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:4321>.

Use `astro dev --background`, `astro dev status`, `astro dev logs` and
`astro dev stop` if you prefer a managed background server.

## Customise the storefront

- Products, prices, sizes, images and marketplace search links:
  `src/data/products.ts`
- Store copy, navigation, WhatsApp number and marketplace URLs:
  `src/data/site.ts`
- Visual language and responsive rules: `src/styles/global.css`

The current images are editorial placeholders from Unsplash. Replace them with
the brand's own photography before launch. The WhatsApp number is also a
placeholder (`201000000000`) and must be replaced with the real WhatsApp
Business number.

## Supabase setup

1. Create a free Supabase project.
2. Open the SQL editor and run `supabase/schema.sql`.
3. Create the single admin user in **Authentication → Users**.
4. Insert that user into `public.admin_users` (the schema file contains the SQL).
5. Copy the project URL and anon key into `.env` (see `.env.example`).

The public site is still static/local-data for now. The admin/PIM will use the
Supabase client and the authenticated admin session.

The schema includes row-level security: the public can only read active
products/images and a safe catalogue view; the admin account has full access to
the PIM tables. Marketplace secrets and the service-role key belong in the sync
worker, never in the browser.

## Sync model (API-based)

Ongoing stock/price/content sync is **API-based**:

- Save in admin → write to Supabase → enqueue a `sync_jobs` row
- Cloudflare Worker picks up the job → noon/Amazon API → writes status/error back
- Admin shows per-channel state, last sync time and errors

CSV is **not** the sync mechanism. It is only an optional one-time import for
the initial product catalogue. If the product list is small, products can be
added manually in the admin instead. Existing noon/Amazon listings will be
mapped by `external_sku` / `external_id` in `variant_channels`.

## Deploy to Cloudflare Pages (free)

- Build command: `npm run build`
- Output directory: `dist`
- Free URL: `https://<project>.pages.dev`
- No custom domain required for launch
- No Vercel, GitHub Pages, Framer, Telegram, R2 or Cloudflare Access

## Next milestones

1. Admin/PIM UI: login + products + variant matrix + stock/price + channel mapping
2. noon API adapter: stock, price and content sync; QC status
3. Amazon SP-API adapter: listings, variations and FBM quantity
4. Order notifications: admin feed + WhatsApp contact; optional WhatsApp Cloud API
5. Mirror watchdog, panic button and reconciliation

## Notes on cost

The site/software stack is intended to stay at **$0**:

- Cloudflare Pages/Workers free tier
- Supabase free tier (keep-alive cron to avoid the 7-day pause)
- WhatsApp Business click-to-chat for customer contact
- No paid domain, ads, email service or storage add-on

Amazon SP-API requires an AWS account with a card on file, and a Professional
selling account; the APIs themselves are free. GS1 barcodes may be required for
new products if a GTIN exemption is not granted. Existing listings from the
brand's established storefronts already have their marketplace identifiers.
