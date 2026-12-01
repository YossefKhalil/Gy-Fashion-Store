# GY Fashion — Project Facts & Grilling Results

**Last updated:** 2026-12-01  
**Status:** Discovery complete · Astro storefront prototype built · Haru Fashion template under review  
**Working directory:** `E:\My Projects\Current\Gy Fashion Website`

This file is the single source of truth for what we know, what we decided, what is still open, and what was researched. It separates **confirmed user facts** from **research** and **recommendations**.

---

## 1. One-line summary

GY Fashion is an established Egyptian fashion brand selling on **noon Egypt** and **Amazon.eg** since 2022. It needs a **master brand website + single-user admin/PIM** that presents the brand, sends customers to the existing marketplace listings, and keeps **stock/pricing/content** in sync — without building a checkout, cart, or marketplace onboarding flow.

---

## 2. Brand & market

| Item | Fact |
|---|---|
| Brand | **GY Fashion** |
| Market | Egypt |
| Selling since | **2022** |
| Existing channels | **noon Egypt** and **Amazon.eg** — already established |
| Amazon position | **Amazon.eg sells more; it is the priority channel** |
| Products | Generic products the brand makes itself |
| Fulfilment | Self-fulfilled on both channels — noon **FBPI**, Amazon **FBM** |
| Warehousing | No noon Express/FBN, no Amazon-managed storage (FBA) |
| Domain | None yet. Domain only after decent revenue. Launch on free `*.pages.dev` |
| Traffic plan | None yet. Focus is the technical side first |
| Launch target | Winter / before summer |

---

## 3. Goals and non-goals

### Goals

- A polished, premium brand site that feels like a real fashion label.
- Arabic-first, English-secondary, RTL layout.
- Product catalogue with stock visibility.
- Every product links to the existing **noon** and **Amazon.eg** listing.
- A **single-user admin/PIM** to manage products, variants, prices, stock, media, and channel mappings.
- Automatic sync of stock, price, and (where possible) content to noon and Amazon.
- Order **notifications only** — with “continue on noon/Amazon” links.
- WhatsApp Business contact for customers.
- Truly **$0 cash** running cost within free tiers.
- Reliable enough for a small but real business: Supabase + Workers/edge functions, keep-alive cron.

### Non-goals

- No direct checkout on the GY site.
- No cart, no payments, no shipping calculator.
- No order fulfilment workflow in the admin.
- No returns workflow in the admin; returns are handled by the marketplace and manually restocked.
- No marketplace launch/onboarding help — the storefronts already exist.
- No multi-user roles or team permissions. Single admin only.
- No Telegram.
- No paid domain, ads, email service, or storage add-on for V1.

---

## 4. Customer, orders, and operations

| Topic | Confirmed fact |
|---|---|
| Daily orders | **0–1 per day** |
| Total physical stock | **10–30 units across all items** |
| SKUs | **10–20** |
| Variants | About **4 variants**, not all in stock |
| Variant type | **Size only** (colour may come later) |
| Order flow | Marketplace notifies the order; the shipment guy comes to the seller the next day or so |
| Order handling | Manual through Amazon/noon |
| QR codes | Printed at the local library / cyber-cafe |
| Returns | Managed through noon/Amazon; manually re-stocked |
| Customer contact | WhatsApp Business |
| Notifications | **No Telegram — WhatsApp only** |

The site/admin is **not** the fulfilment system. Its job is to show the brand, send buyers to the marketplace, and keep the catalogue/stock consistent.

---

## 5. Catalogue and inventory model

- Same physical stock backs both marketplace listings.
- The brand wants the **same quantity visible on both stores** (a true mirror), while acknowledging this is inherently unsafe.
- Daily volume is very low, which makes full mirroring pragmatically tolerable, but not mathematically safe.
- The user approved the **Priority mirror** guardrail:
  - **Stock 2+** → both noon and Amazon show the full quantity.
  - **Stock 1** → Amazon shows 1; noon shows 0 (Amazon is priority).
  - **Stock 0** → both show 0.
  - Any marketplace order triggers a near-real-time update to the other channel.
  - Panic button → set both channels to 0 immediately.
  - Optional **safety buffer** (`safety_stock`) can hide N units from both channels if the user wants extra protection.
- There is no formula that makes full mirroring 100% safe. The real protections are sync speed, the last-unit rule, alerts, reconciliation, and the panic button.
- Exact stock quantities are for the admin. The public site can show stock status (`in stock`, `low stock`, `sold out`) rather than exact counts.

### Priority mirror example

| Physical available | noon quantity | Amazon quantity |
|---:|---:|---:|
| 0 | 0 | 0 |
| 1 | 0 | 1 |
| 2 | 2 | 2 |
| 5 | 5 | 5 |
| 5 with safety buffer 1 | 4 | 4 |

If both stores sell the same last unit in a race, one order may oversell. At 0–1 orders/day this is rare but possible. A one-unit buffer is the only way to reduce that risk further, at the cost of hiding stock.

---

## 6. Admin / PIM scope

**Single account, no roles.** One email/password login with TOTP MFA.

### Admin should manage

- Products: Arabic/English name, description, category, status, featured flag.
- Variants: SKU, size, colour (later), barcode, price, cost, stock.
- Media: upload/compress/order product images.
- Pricing: one price field, pushed to both channels; same end-user price on both.
- Inventory: stock adjustments, manual restock, safety buffer.
- Channel mappings: noon `partner_sku` / `sku_parent`, Amazon seller SKU / ASIN, external URLs.
- Publish/readiness state per channel.
- Sync centre: queued/running/done/failed jobs, last sync time, errors.
- Notification feed: marketplace orders with deep links to Seller Lab / Seller Central.
- Audit log.
- Settings: mirror policy, WhatsApp number, channel status, panic button.

### Admin should not manage

- Order fulfilment.
- Shipping labels.
- Returns/refunds.
- Customer accounts.
- Marketplace onboarding.
- Multi-user roles.

### Draft screens

1. Login + MFA.
2. Dashboard: stock health, sync status, recent orders, alerts.
3. Products list: search/filter/status/channel readiness.
4. Product editor tabs: General (AR/EN), Variants, Media, Pricing, Inventory, noon, Amazon, SEO.
5. Sync centre.
6. Notifications/orders feed.
7. Settings / audit / panic.

---

## 7. Language and content

| Item | Fact |
|---|---|
| Primary language | **Arabic** |
| Secondary language | **English** |
| Public routes | `/` Arabic (RTL) · `/en/` English |
| Admin fields | Arabic and English product copy |
| noon content | Localizable attributes require both `LANGUAGE_EN` and `LANGUAGE_AR` |
| Amazon copy | English copy is handled by Amazon per the user’s existing process |
| Arabic quality | Important — it is the main storefront language |

---

## 8. Budget and free-tier constraints

**Budget must stay fully free.** The user has a card but does not want to spend.

### Chosen free stack

| Layer | Choice | Cost |
|---|---|---|
| Hosting | **Cloudflare Pages** free, `*.pages.dev` | $0 |
| Serverless sync | **Cloudflare Workers** free | $0 |
| Database/Auth/Storage | **Supabase** free | $0 |
| Customer contact | **WhatsApp Business click-to-chat** | $0 |
| Analytics | Cloudflare Web Analytics | $0 |
| Uptime | UptimeRobot free | $0 |
| Domain | None at launch; free `*.pages.dev` | $0 |

### Avoid

- **Vercel Hobby** — restricted to non-commercial personal use.
- **GitHub Pages** — terms prohibit e-commerce/business use.
- **Framer free** — `*.framer.website` subdomain, “Made in Framer” badge, no custom domain; not viable for a commercial storefront/admin.
- **Cloudflare R2** — free storage but requires a card/payment method to enable.
- **Cloudflare Zero Trust/Access** — free tier exists but requires a card.
- Paid email/SMS, Resend, ads, paid photography, paid domain for V1.

### Free-tier facts

- **Supabase free:** 500 MB DB, 1 GB storage, 5 GB egress, 2 active projects, pauses after **7 days of low activity**. A keep-alive cron is recommended and the user has tested this.
- **Cloudflare Workers free:** 100k requests/day, **5 cron triggers per account**, minimum once per minute, **10 ms CPU per cron**, no built-in cron retries — implement internal retry/logging.
- **WhatsApp:** WhatsApp Business app/click-to-chat is free. Official automated alerts via WhatsApp Cloud API need a Meta app; as of Oct 2026 there is a free allowance of **1,000 service messages/month per business number**, then paid. Business-initiated template messages may be charged. At 0–1 orders/day the volume is tiny, but it is not guaranteed $0 by architecture. The admin feed remains the source of truth.

---

## 9. Marketplace research facts

> The user already runs both storefronts and does not need onboarding help. These facts are for the sync/admin integration.

### noon Partner API

- Docs: `https://noon-docs.noonpartners.dev`
- Credentials: `access.noon.partners`; free service account/API user.
- Auth: key/secret. Content API requires `X-Project` header.
- **Stock API:** `GetStock` `POST /v1/stock-list`; `UpdateStock` `POST /stock/v1/stock-update`; absolute quantity per `warehouse_code` + `partner_sku`; `processing_time`; rate limit 1,500 req/min.
- Item-level errors can appear inside HTTP 200 — always check `status.status_code`.
- **Pricing API:** `BatchUpsertPricing` `POST /pricing/v1/pricing/upsert` with `price`, `msrp`, `is_active` per country (`eg`); `BatchGetPricing`.
- **Content API:** `UpsertProduct` `POST /content/v1/product/upsert`; create/update products, multi-size groups (`skus` with `size`), bilingual `LANGUAGE_EN` / `LANGUAGE_AR` attributes, images, brand, category; returns `sku_parent`.
- `GetContent` returns completeness, image review, and QC status. `ListCategories` / `ListCategoryAttributes` provide category schemas.
- Variants: `sku_parent` groups size variants; `partner_sku` is per variant and globally unique; colour is an attribute.
- **FBPI:** self-fulfilled integration warehouse; noon routes orders to a webhook in real time and retries; seller picks/packs/ships; noon handles last-mile and returns after pickup.
- **Event Notifications API:** HTTPS webhook destinations.
- noon also has an MCP server for AI agents (not required for this build).
- FBN (noon warehouse) stock cannot be shared with Amazon.

### Amazon Egypt / SP-API

- Amazon.eg uses **SP-API**; Egypt is in the **EU region**: `https://sellingpartnerapi-eu.amazon.com`.
- Private app + **self-authorization**; free; no app-store review.
- Requires a **Professional Selling Account**; Individual accounts are not eligible. Amazon.eg currently advertises Professional accounts with no monthly subscription fee as a limited-time offer — verify.
- Setup requires an **AWS account/IAM user** (card required even on free tier), LWA app, roles, sandbox testing. SP-API itself is free.
- FBM quantity: **Listings Items API** `fulfillment_availability`.
- Product content: **Listings Items API** + **Product Type Definitions API** for category-specific JSON schema; use `VALIDATION_PREVIEW` before submission.
- Variations: parent/child listings with `relationships`, `variation_theme` e.g. `SIZE/COLOR`; children need parent SKU + variation attributes.
- Orders: poll **Orders API** every 5 minutes for MVP, or Notifications API to SQS/EventBridge for near-real-time.
- FBA inventory uses a different API (not the user’s case).

### GTIN / UPC / EAN

- GTIN = **Global Trade Item Number**, the number encoded in a retail barcode.
- UPC (US), EAN (Europe), JAN (Japan) are GTIN formats.
- Amazon uses it to identify/match a product/ASIN; noon may require a barcode too.
- A **GTIN exemption** is free to apply for brand owners but not guaranteed.
- If denied, the seller must buy **GS1 barcodes** (GS1 Egypt) — the most likely unavoidable cash cost.
- The user has sold since 2022, so **existing listings already have whatever ASINs/noon SKUs/barcodes they needed**. The admin should import/map existing identifiers rather than buy new ones.
- Only **new products** may hit the GTIN issue.

### “Locked cost” clarification

There is **no locked software cost**. Possible cash costs:

1. GS1 barcode only if new products are added and the GTIN exemption fails.
2. A domain later, if the user wants one.
3. Amazon/AWS may require a card on file, but the free tier does not charge.
4. Marketplace commissions are per sale, not upfront.

---

## 10. Recommended architecture

### One app, two surfaces

- **Public storefront:** Astro + custom CSS/Tailwind, Arabic RTL default + English.
- **Admin/PIM:** authenticated React/Astro admin at `/admin`.
- **Backend:** Supabase Postgres + Auth + Storage.
- **Sync engine:** Cloudflare Worker (cron + webhooks).
- **Notifications:** admin feed + WhatsApp contact; optional WhatsApp Cloud API later.
- **No Framer runtime, no Vercel, no GitHub Pages.**

### Why Astro + Supabase + Workers

- Static public pages are fast and SEO-friendly.
- Supabase gives Postgres, Auth, MFA, Storage, and RLS on a free tier.
- Workers are free, support cron, and can hold marketplace secrets.
- The admin can be a client-side React app that talks to Supabase; the Worker does all marketplace API calls.
- Avoids the old Haru template’s cart/auth/API stack, which does not fit the no-checkout model.

### Data model (initial)

- `products` — bilingual name/description/category, status, featured.
- `product_images` — URL, alt AR/EN, position, primary.
- `variants` — SKU, size, colour, barcode, price, cost, stock, reserved, safety stock.
- `channels` — noon, Amazon.
- `variant_channels` — external SKU, parent SKU, ASIN/external ID, URL, sync status, last error.
- `inventory_ledger` — every stock delta, reason, channel, reference.
- `channel_orders` — minimal order notification record + deep link; **not** a fulfilment system.
- `sync_jobs` — queued stock/price/content jobs, attempts, run-after, dedupe key.
- `sync_runs` — sync summaries.
- `webhook_events` — inbound marketplace events.
- `settings` — mirror policy, priority channel, sync enabled.
- `audit_log` — admin actions.
- `admin_users` — single admin allow-list.

### Sync flow

1. Admin saves a product/variant in Supabase.
2. A trigger enqueues a `sync_job` (stock/price/content) per active channel.
3. Cloudflare Worker picks up the job (cron or queue).
4. Worker calls noon or Amazon API with idempotency.
5. Worker writes status, external IDs, and errors back to `variant_channels` / `sync_jobs`.
6. Admin UI shows per-channel state.
7. Periodic reconciliation + nightly full sync catches drift.
8. Telegram is **not** used. Alerts appear in the admin; WhatsApp is the customer channel.

### Security

- Supabase Auth + TOTP MFA.
- RLS on every PIM table; public can read only active products/images and a safe catalogue view.
- Service-role and marketplace secrets only in the Worker, never the browser.
- Login rate limits, audit log, session timeout, strong password.
- Nightly `pg_dump` backup to a private GitHub repo or local storage.
- Panic button to zero both channels.
- Single admin is a bus-factor risk; keep recovery codes offline.

---

## 11. Design direction

- Premium, editorial fashion feel — not a generic template.
- Arabic-first, RTL; English secondary.
- Mobile-first.
- Large imagery, quiet typography, generous whitespace.
- Lookbook / editorial sections.
- Product cards with stock status and “Buy on noon / Amazon”.
- WhatsApp contact visible but not intrusive.
- SEO: product schema, metadata, clean URLs, hreflang.
- Click tracking / UTM on marketplace buttons (later).
- The user specifically wants the site to feel like a **polished product from a polished brand**.

### Template note — Haru Fashion

User provided: `https://github.com/satnaing/haru-fashion`

Facts from inspection:

- Next.js 12 + React 17 + TypeScript + Tailwind CSS 2.
- Full e-commerce demo: cart, wishlist, auth, checkout, search, pagination, PWA, English/Burmese i18n.
- Backend is a separate **Haru API**; `getStaticProps` calls it at build time.
- `npm install` succeeds, but `npm run build` fails during prerender because the external API is unreachable.
- 43 npm audit vulnerabilities (including critical).
- Uses Vercel in its README; Vercel Hobby is not suitable for a commercial brand.
- Its visual language is a light, airy fashion storefront with a full-width slideshow, category tiles, product grids, testimonials, and a light footer.

**Working decision:** use Haru as the **visual/layout reference** and rebuild that look on the Astro + Supabase + Cloudflare foundation. Do **not** adopt its cart/auth/checkout/API stack, because those are either out of scope or incompatible with the $0/no-checkout model. If the user explicitly wants the exact Next.js codebase, the alternative is to strip cart/auth/checkout and replace the API with Supabase — but that carries an old stack and dead code.

**Open decision:** confirm whether to continue with the Astro/Haru-inspired rebuild or switch the whole project to the Next.js template.

---

## 12. Current build status

### Done

- Astro project initialized.
- Arabic RTL homepage, English homepage.
- Collection pages, product detail pages, story page, 404 not yet.
- Responsive CSS, editorial hero, lookbook, story, marketplace CTAs, WhatsApp float.
- Local product data for 8 placeholder products.
- Supabase schema with products, variants, channel mappings, inventory ledger, orders, sync jobs, audit log, RLS, and the priority-mirror view.
- README with setup/deploy notes.
- Git repository initialized with initial commit.

### Not done yet

- Admin/PIM UI and Supabase Auth.
- Real product data/photos and real WhatsApp number.
- noon API adapter.
- Amazon SP-API adapter.
- Order notification ingestion.
- Haru-style redesign/integration.
- Cloudflare Pages deployment.
- Keep-alive cron, backups, monitoring.
- Domain (later).

### Current placeholders

- WhatsApp: `201000000000`.
- Marketplace URLs: marketplace search URLs, not the real product listings.
- Images: Unsplash editorial placeholders.
- Email/Instagram: removed to honor “WhatsApp only”.
- Supabase env: empty.

---

## 13. Grilling results (user answers)

| # | Topic | Answer / decision |
|---:|---|---|
| 1 | Same physical stock for both listings? | Yes — physical stock is the brand’s. |
| 2 | Framer? | Dropped for now. |
| 3 | Mirroring | Wants the **same quantity on both stores**; knows it is unsafe; wants it “safe somehow”. |
| 4 | Fulfilment | Self-fulfils both; no noon Express, no Amazon-managed storage. |
| 5 | Orders | Notification-only; “continue on noon/Amazon” buttons. No admin order management. |
| 6 | APIs | None yet. |
| 7 | Admin users | Single account, no roles. |
| 8 | Languages | Arabic and English; Arabic main. |
| 9 | Daily orders | 0–1. |
| 10 | Total stock | 10–30 units. |
| 11 | SKUs | 10–20. |
| 12 | Variants | About 4; not all in stock; size only. |
| 13 | Marketplace priority | Amazon.eg sells more; Amazon is priority. |
| 14 | Pricing | Same end-user price on both; no promotions. |
| 15 | Returns | Managed through noon/Amazon; manually re-stocked. |
| 16 | Order handling | Manual through Amazon/noon; shipment guy next day; QR printed at local library/cyber-cafe. |
| 17 | Marketplace history | Selling since 2022 on established noon/Amazon storefronts. |
| 18 | Products | Generic products the brand makes itself. |
| 19 | Arabic/English copy | Arabic main; English copy “made by Amazon”; on noon writes both. |
| 20 | Domain | None now; only after decent revenue. |
| 21 | Traffic plan | None yet; focus technical. |
| 22 | Brand feel | Polished, premium, editorial; WhatsApp Business contact. |
| 23 | Budget | Card available, but budget must stay fully free. |
| 24 | Notifications | **No Telegram; WhatsApp only.** |
| 25 | CSV | Asked why CSV if sync is API-based. Clarified: CSV is only an optional one-time import, not the sync mechanism. |
| 26 | GTIN/UPC/EAN | Asked what it is and why needed. Existing listings likely already have identifiers; only new products may need exemption/GS1. |
| 27 | “Locked cost” | Asked what it meant. Clarified: no software lock-in; only possible barcode/domain/card-on-file costs. |
| 28 | Marketplace questions | “Stop asking normal noon/Amazon questions — I manage them since 2022. I just want a master site for my brand and easy management.” |
| 29 | Template | Provided Haru Fashion as the desired starting template. |
| 30 | Mirror guardrail | Liked the **Priority mirror** proposal. |

---

## 14. Open decisions / what we still need

### Product and brand

- [ ] Real logo / wordmark files.
- [ ] Brand colours and typography preferences (current direction: warm neutral + charcoal + sage/olive).
- [ ] Real product list: names, sizes, prices, stock, descriptions AR/EN.
- [ ] Product photography or approval to use placeholders until a shoot.
- [ ] Real WhatsApp Business number.
- [ ] Instagram/social links (optional).

### Marketplace

- [ ] Existing noon `partner_sku` / `sku_parent` list.
- [ ] Existing Amazon seller SKU / ASIN list.
- [ ] Real product URLs on both marketplaces.
- [ ] noon API access / service account.
- [ ] Amazon SP-API access, AWS account, LWA app, Professional account confirmation.
- [ ] GTIN/barcode status for existing and new products.
- [ ] Confirmation that Amazon.eg Professional monthly fee is currently waived.

### Product decisions

- [ ] Mirror buffer: 0 (full mirror) or 1 unit (safer). Priority mirror is approved.
- [ ] Exact stock status wording on the public site: exact count vs “in stock/low/sold out”.
- [ ] Whether the admin creates new marketplace listings or only maps existing ones. (Recommendation: map existing first; add creation later.)
- [ ] WhatsApp automated alerts: in-app feed only, or official WhatsApp Cloud API.
- [ ] Template integration: Haru-inspired Astro rebuild vs exact Next.js template.

### Technical

- [ ] Supabase project creation and `schema.sql` run.
- [ ] Admin auth email.
- [ ] Cloudflare Pages project + `*.pages.dev` name.
- [ ] Worker secrets and deployment.
- [ ] Keep-alive cron.
- [ ] Backup destination.
- [ ] Domain later.

---

## 15. Recommended phases

| Phase | Scope | Outcome |
|---|---|---|
| **0. Access & data** | Confirm noon/Amazon API access, GTIN status, import existing SKU/ASIN mappings, choose buffer | No surprises before integration |
| **1. Foundation** | Astro storefront + Haru-inspired layout + Supabase schema + admin shell + MFA + product CRUD + image upload | A real brand site + private admin |
| **2. noon sync** | Content/Pricing/Stock adapters, QC status, sync centre, alerts (no AWS needed) | noon stock/price stays in sync |
| **3. Amazon sync** | SP-API listings/variations/price/FBM quantity, validation, after AWS/seller/GTIN cleared | Amazon stock/price stays in sync |
| **4. Mirror engine** | Priority mirror, watchdog, panic button, order notifications, reconciliation | Safe-enough daily operation |
| **5. Launch** | Deploy `*.pages.dev`, click tracking, weekly reconciliation, backups | Live |

**Timeline:** 6–10 weeks part-time, plus marketplace API approval/QC calendar time.

---

## 16. Cost summary

| Item | V1 cost |
|---|---|
| Cloudflare Pages + Workers | $0 |
| Supabase free tier | $0 |
| WhatsApp Business click-to-chat | $0 |
| Domain | $0 (use `*.pages.dev`) |
| Analytics / uptime | $0 |
| UI images | $0 placeholders; real shoot later |
| Amazon SP-API | $0 API; AWS account with card on file |
| Amazon seller account | Existing; Professional fee currently advertised as waived (verify) |
| GS1 barcodes | $0 if existing barcodes/GTIN exemption; possible cost only for new products |
| Marketplace commissions | Per sale, not upfront |

**The real cost is time**, not software.

---

## 17. Glossary

- **PIM** — Product Information Management. The admin where products, variants, prices, stock and channel mappings live.
- **SKU** — internal stock-keeping unit.
- **ASIN** — Amazon’s product identifier.
- **GTIN / UPC / EAN** — barcode number formats used to identify products.
- **FBPI** — noon’s “Fulfilled by Partner Integration” model; seller ships, noon handles last-mile/returns after pickup.
- **FBM** — Fulfilled by Merchant (Amazon); seller ships.
- **FBN / FBA** — marketplace-managed warehousing (not used here).
- **SP-API** — Amazon Selling Partner API.
- **RLS** — Postgres Row Level Security.
- **Mirror** — showing the same stock quantity on both channels.
- **Priority mirror** — full mirror at 2+ units; last unit reserved for Amazon.
- **Safety buffer** — units hidden from both channels to reduce oversell risk.
- **Panic button** — one action that sets both marketplace quantities to 0.
- **Reconciliation** — periodic comparison of local stock vs marketplace stock.

---

## 18. Source links

- noon Partner API docs: <https://noon-docs.noonpartners.dev>
- noon partner access: <https://access.noon.partners>
- Amazon SP-API docs: <https://developer-docs.amazon.com/sp-api/>
- Amazon.eg: <https://www.amazon.eg/>
- noon Egypt: <https://www.noon.com/egypt-en/>
- Haru Fashion template: <https://github.com/satnaing/haru-fashion>
- Astro docs: <https://docs.astro.build>
- Supabase docs: <https://supabase.com/docs>
- Cloudflare Pages docs: <https://developers.cloudflare.com/pages/>
- Cloudflare Workers cron docs: <https://developers.cloudflare.com/workers/configuration/cron-triggers/>
