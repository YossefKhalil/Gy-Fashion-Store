# GY Fashion — Session Status Snapshot

_Last updated: 2026-12-02 ~15:35 (admin refined: manual per-platform stock by default with auto in More, auto price default, per-platform price option, floating save-all, 5s hold-to-confirm panic, simpler navbar; schema + Worker updated). Purpose: safe compaction. This file is the authoritative handoff for the current build session._

---

## 1. Project intent (confirmed)

- **GY Fashion** — Egypt-based fashion brand. Arabic primary, English secondary.
- Selling on **noon Egypt** and **Amazon.eg** since **2022**. Existing storefronts/listings already exist.
- **No direct checkout** on the site. Product CTAs open the marketplace listing.
- Orders are **notification-only**: admin shows order alerts + "continue on noon/Amazon" links. No fulfillment workflow in the admin.
- Self-fulfilled: **noon FBPI** + **Amazon FBM**. No FBN/FBA, no noon express.
- Scale: **0–1 orders/day**, **10–30 total stock units**, **10–20 SKUs**, about **4 variants**, **size only**. Amazon is priority.
- Approved **Priority mirror**: stock `2+` → both channels show full qty; stock `1` → Amazon `1`, noon `0`; stock `0` → both `0`.
- Admin/PIM: single account, no roles. Product/variant/price/stock, channel mappings, sync status, WhatsApp notifications. No orders management.
- Stack: **Astro** storefront + **Supabase** Postgres/Auth/Storage + **Cloudflare Worker** sync engine, free `*.pages.dev`. No Vercel, GitHub Pages, Framer, R2, Cloudflare Access, Telegram, paid email/SMS. **WhatsApp only**. Truly `$0` cash.
- User has a card but must not spend. Card-on-file may be unavoidable for AWS/Amazon; GS1 barcode possible only if exemption denied.
- User is experienced with noon/Amazon; do not re-ask basic marketplace questions.
- GY is a broader fashion label; the puffer is the first drop. **No Cairo references anywhere** ("drop cairo").
- Workflow preference: "mobile first, desktop after"; "show try build it, we will iterate after".

---

## 2. Authoritative docs and skills

- `PROJECT-FACTS.md` at project root — full marketplace research, API facts, architecture, phases. Read before major decisions.
- `README.md` links to it.
- `AGENTS.md`: use `astro dev --background`, manage with `astro dev stop/status/logs`. In practice `astro` is not global; use `npm run dev -- --host 127.0.0.1 --port 4321`.
- Installed globally: **MengTo/Skills** at `C:\Users\Admin\.config\opencode\skills\mengto` (commit `a207db3`, 239 skills, MIT). Update: `git -C "$env:USERPROFILE\.config\opencode\skills\mengto" pull`.
- Active design skill: `build-awwwards-quality-sites`. Also relevant: `video-to-superprompt`, `no-ai-design-slop`, `cinematic-gsap-lenis-motion-system`, `unsplash-asset-images`, `clean-minimal-beige-light-mode`.

---

## 3. Live product research (truthful data only)

### Amazon merchant storefront `AOCZPPPPEXZY4`
- 3 ASINs, all **Kids Hooded Jacket For Boys And Girls**, **EGP 500**, **EGP 26 delivery**, sold by **Gy Fashion**, delivered by Amazon.
- Orange `B0BP8FFY5Z`; Red `B0BPJKCCN8`; Navy `B0BPJPKR2T`.
- Details: 3 layers, faux-fur hood, 2 zip pockets, lining.
- Sizes 1–4: length/chest cm `41/32`, `45/36`, `48/40`, `51/44`.

### noon brand page `https://www.noon.com/egypt-en/p-67451/`
- Brand page "G.y fashion": 4 listings, all hooded kids puffer jacket **EGP 500**.
- Orange `ZE19A32E179C3F92B2891Z`; Pink `ZDAC5E1A01F82F0C0202BZ`; Red `ZF797474323DC1DD58E7EZ`; Navy `Z7720AE02392048BCA2BDZ`.
- JSON-LD: sizes 1–4, age 1–5, material microfiber/mercerised blend, seller G.y fashion, country of origin Egypt, free returns 15 days.
- Do **not** invent stock or prices. Use only verified data. Pink has **no** Amazon listing.

---

## 4. Assets

- `public/logo.png` — exact GY monogram. **Use this exact file; never redraw.** Bone-white via CSS filter on dark surfaces; unfiltered on light pages.
- **Current product images (user-supplied Photoroom cutouts):** `public/products/puffer-{orange,red,pink,navy,navy-red}.webp`, transparent WebP:
  - orange 1204×1246 (~250 KB), red 1205×1237 (~232 KB), pink 1200×1253 (~235 KB), navy (yellow lining) 1189×1251 (~223 KB), navy-red (red lining) 1058×1208 (~158 KB).
  - Sources were five Photoroom PNGs in `C:\Users\Admin\Downloads\` (`602a6e30…` orange, `fcd0bf5f…` red, `3878f8a0…` pink, `3fd31ea6…` navy, `0eb310cb…` navy-red). Trimmed with Pillow (bbox + 8px), saved WebP quality 92 method 6. Untouched originals preserved in `assets/product-sources/` (outside `public/`, not deployed).
  - `imageDims` in `catalog.ts` holds these dimensions; the viewer uses it for `width`/`height`.
- Earlier low-quality `public/products/puffer-*.jpg` remain but are **unused**. Extra JPGs: `detail-fleece.jpg`, `detail-inside.jpg`, `detail-zip.jpg`, `size-guide.jpg`. `public/favicon.svg` exists.
- Reference video: `C:\Users\Admin\Videos\awwwards-nike-15years-transition-product-microsite-clean.mp4` (918×656, 30fps, 89 frames, 2.97s). Extracted frames in `C:\Users\Admin\AppData\Local\Temp\opencode\gy-ref30\r-001..089.jpg`.

---

## 5. Rejected design attempts — do not restore

1. **Haru Fashion clone** (light airy Next.js style) → "thats a very awful looking site... nuke the current design".
2. **Bright orange/pink/navy poster-style GSAP/Lenis** → "i dont like that direction... not the breath taking experience".
3. **Quiet architectural bone/serif site** → "no this is awful... third attempt... grill me with what i want exactly".

After grilling, the user chose the Nike reference ("i guess thats the perfect one, i really like it overall"), a clean version ("mobile first, desktop after"), and five colourways.

---

## 6. Accepted reference and implementation brief

Reference: Nike SB Dunk 15 Years Awwwards product-transition microsite. Full-viewport product carousel/hero, fixed nav, one giant product on a colour field, huge condensed title, small meta, thin arrows, bottom UI.

### Frame-by-frame decode (corrected)
- **Object exit:** old product scales **up (~1.3)**, flies toward the camera and off the side, overlapping the title. No fade.
- **Object entry:** new product arrives from the other side **smaller (~0.8)** and grows into place with a slight settle.
- **Copy:** the **whole copy block** (eyebrow, date/line, product line, giant title) is stationary and **wiped by a moving vertical clip line** — letters do not translate. Exit clips from the start edge inward; entry reveals from the start edge outward. "More info" stays fixed outside the wipe.
- **Background:** the whole colour panel **tilts hard in 3D** through the transition (trapezoid, black wedges at edges), peaks mid-transition, settles flat.
- **Empty beat:** ~0.4–0.5 s where only the background tilts/crossfades; new copy reveals before the object enters. Total ≈1.0–1.2 s.
- **RTL mirrors everything**: Arabic exits/enters and wipes from the opposite side; chevrons and swipe mirror too.

### GY adaptation
- Mobile-first full-viewport hero, Arabic RTL primary, English LTR mirror. Five colourways.
- 2.5D cutouts, no fake 3D model. Swipe/arrow control, no autoplay. More-info drawer.
- Reduced motion = instant swap. Keyboard arrows/Escape. No Cairo mentions.
- **Below the hero** (user's later request, mobile first): a professional single-row e-commerce product slider with 1:1 white-background images, name/price and Details → full product page with buy-on-noon / buy-on-Amazon; an email subscribe section for a 10% promo code + WhatsApp reachout; a footer.

### Palette / fonts
- bg: orange `#8f4a2f`, red `#6f2b2d`, pink `#7d3550`, navy `#121a2b`; chips `#d9743f`, `#b04345`, `#c4608a`, `#3d5a8f`, `#4b3352`; fg `#f2ebdf`; muted `rgba(242,235,223,.52)`; hairline `rgba(242,235,223,.18)`; ink `#151412`; light page `#f5f0e7`.
- Anton (EN display), Reem Kufi 600 (AR display), IBM Plex Sans Arabic (body), DM Mono (labels).

---

## 7. Current code state (hero + storefront built; mobile and desktop reviewed)

- **Committed and pushed** to `https://github.com/YossefKhalil/Gy-Fashion-Store` on `main` (baseline commit `a5ae87b`, 2026-12-02). Working tree was clean before this status note.
- `package.json`: `astro ^7.4.14`, `@supabase/supabase-js ^2.120.0`, `gsap ^3.15.1`, `lenis ^1.3.30`. Node pinned by `.node-version` `24.22.1` (no `engines` field — Cloudflare reads it and resolves ranges to too-new versions).
- **`src/data/catalog.ts`** — `site` (WhatsApp placeholder `201000000000`, `github` repo URL), `ColorId`, five `colorways`, `imageDims`, `productHref(id, lang)`, `product` (`line` AR `"جاكيت أطفالي شتوي"` / EN `"Kids' Winter Jacket"`, `drop` both `"GY FASHION"`, `price: 500`), `sizes` 1–4, AR/EN `copy` blocks: `nav/meta/more/swipe/stage/drawer`, plus `shop`, `subscribe`, `footer`, `productPage`. No Cairo.
  - Copy uses **Amazon** only (no “Amazon Egypt”); Arabic uses **نون**, English keeps **noon**.
  - Product description now carries hood, lining and front zip inline; the old fact chips are gone.
  - `productPage` adds `availableSizes`, `selectSize`, `sizeLabel`, `inStock`, `lowStock`, `soldOut`, `stockNote`.
  - Pink has no `amazonUrl`; `navy-red` reuses navy Amazon/noon URLs (alternate lining of the same listing).
  - Subscribe titles contain explicit newlines: AR `"خصم ١٠٪\nعلى أول طلب."`, EN `"10% off\nyour first order."`
- **`src/components/Viewer.astro`** — the hero. Five stacked figures, fixed-looking top/bottom bars (now `position:absolute` so they scroll with the hero), tap zones, desktop arrows, swipe hint, five swatches + info button, drawers, `aria-live`, no-JS fallback. Copy block has `.copy__actions` with More info + a "تسوّق / Shop" link to `#shop`. Nav anchors: `#shop`, `#shop`, `#sizes`, `#footer`.
  - GSAP ≈1.2 s: object scales up/off side; whole copy wipes via `clipPath` in the swipe direction; long empty beat while `.viewer__panel` tilts to ~24° / scale 0.88 (perspective 900); new copy reveals; object enters from opposite side at scale 0.78 with `back.out(1.15)`. `mx = lang === "ar" ? -1 : 1` mirrors motion.
  - Keyboard arrows are **scoped to the hero**: ignored when `rect.bottom < 120 || rect.top > 0`, when a dialog is open, when the target is in an input/textarea/select, or with Alt/Ctrl/Meta.
  - Dev-only `window.__gyGsap` hook removed after motion verification; hero behaviour unchanged.
  - Object is wrapped in `.object__frame`; the shadow is now `bottom:-12px` inside the frame, so it sits under the jacket at every width instead of `4svh`/`8vh` below it.
  - Desktop drawer is now a centred **880px two-column modal** (head right in RTL, size table + links left), not a narrow 420px sheet; mobile stays a bottom sheet.
- **`src/components/Shop.astro`** — light `#shop` section: header (eyebrow/title/lead), desktop arrows, `role="region" tabindex="0"` horizontal rail with five `li.card` (white 1:1 media, name, price, Details link via `productHref`), and a `#sizes` size-guide table. `.sizes__head` stacks on mobile so the EN eyebrow does not wrap.
- **`src/components/Subscribe.astro`** — orange `#subscribe` section: form (email input + button), success panel with code `GY10`, **icon-only copy button** (copy → check, `aria-label` swaps), privacy line now says offers only. WhatsApp is **removed from the form/success mechanic** and appears as a separate “Need help?” link below the panel. When `PUBLIC_SUPABASE_URL` + `PUBLIC_SUPABASE_ANON_KEY` are set it POSTs `{ email (lowercased), source }` to `rest/v1/subscribers` (409 = already subscribed = success; other failures show a retry message). With no env it reveals the code without claiming the email was stored. Keeps `localStorage['gy-subscriber-email']` for the visit.
- **`src/components/SiteFooter.astro`** — dark footer with bone logo, tagline, three columns (Shop / Buy / Contact), bottom row with rights, **Open source** GitHub link (`site.github`), back-to-top, language link. Accepts `altHref` for product pages.
- **`src/components/ProductDetail.astro`** — light product page: sticky opaque bar, 1:1 white media, h1 (line + colour), price + "السعر على المنصة", description with hood/zip/lining inline, **brand buy buttons** (Amazon orange `#ff9900` + amazon wordmark/smile; noon yellow `#feee00` + noon badge; WhatsApp ghost), **per-channel size stock panels** under each button (`public_channel_stock` fetch when Supabase env exists; chips show in/low/out, click updates the status line), size table, colour switcher, footer.
- **`src/layouts/BaseLayout.astro`** — SEO/meta/fonts, `theme-color #8f4a2f`.
- **Routes**: `src/pages/index.astro` / `en/index.astro` render `<Viewer/> <Shop/> <Subscribe/> <SiteFooter/>`; `src/pages/product/[id].astro` and `en/product/[id].astro` use `getStaticPaths` from `colorways`. **12 static pages**.
- **`src/styles/global.css`** — `html { scroll-behavior: smooth }`, `body { overflow-x: hidden }`; `.viewer` is `height:100svh; overflow:hidden`; panel/bar/arrow absolute; no-JS mode hides the interactive hero and shows the fallback. Full storefront styles (`.shop`, `.card`, `.subscribe`, `.site-footer`, `.product-page`), mobile-first with desktop `min-width:1024` (split hero mirrored RTL, shop arrows, 2-col sizes/subscribe/footer/product, sticky product media). Reduced-motion support.
- **Cleanup done:** `public/_preview.html` deleted; old low-quality `public/products/puffer-*.jpg`, unused `detail-*.jpg` / `size-guide.jpg`, and the 12 rejected components deleted (`Header`, `Footer`, `Details`, `ColorGrid`, `Marquee`, `Marketplace`, `HomePage`, `Hero`, `Statement`, `Sizes`, `Story`, `WhatsApp`). Only `ProductDetail`, `Shop`, `SiteFooter`, `Subscribe`, `Viewer` remain. `.tmp/` is gitignored. `public/products/` now holds only the five WebPs.

### Verified in-browser
- Hero remains exactly one viewport (844 at 390×844); page scrolls to shop/subscribe/footer; no horizontal overflow at 360, 390, 430 or desktop 1296.
- Five swatches / colourways, drawer, links, no Cairo, no index counter, info icon, top-bar border removed. All five WebPs load, zero console errors after a clean server restart.
- Hero motion verified with deterministic GSAP stepping: copy wipe follows swipe direction, panel tilts ~20–24° with black wedges, object exits scaled up and enters smaller from the opposite side. Panel is `absolute` and clipped by `.viewer`.
- Shop: 1:1 white media (302² at 390, 335² on product page, 300×382 card at desktop), correct RTL/LTR rail, 5 card links, sizes table 4 rows; EN eyebrow now one line.
- Subscribe: AR + EN form validation, success panel, code `GY10`, separate WhatsApp help link, localStorage set. Copy icon button toggles to a check when clipboard succeeds.
- Footer: 3 columns on mobile and desktop; open-source GitHub link present; links correct.
- Product pages: 1:1 media, h1 separator, correct price/size table/colour switcher; pink hides Amazon; EN mirrors. Sticky product bar 60px, media `top:84px`. Amazon/noon buttons carry their brand colours + marks; each has a 4-chip size stock panel. Chip click → `مقاس ٢ · متوفر` / low / sold-out; sold-out chips are disabled and ignored.
- Desktop hero shadow gap is now `-6px` under the jacket (was ~86px below); mobile `-6px`.
- Desktop drawer opens as an 880×530 centred modal with two 440px columns; no clipping or horizontal overflow.
- Mobile product page at 390: buttons 335×52, stock panels 335 wide, chips 44×38, `scrollWidth 375`; no overflow.
- Mobile footer at 390: footer 355px tall, bottom row 63px, meta 221px wide; `scrollWidth 375`.
- Keydown scoping: arrows change hero at scroll 0; no change at shop scroll or with drawer open.

### Shop arrows — resolved (no code bug)
- Desktop arrows now verified at 1296×849: `next` moves the RTL rail from `scrollLeft 0` to `-316` (revealing the fifth card); `prev` returns to `0`. At that width the rail max is ~`-339`, so a second `next` clamps — expected.
- The earlier “no movement” was a test-harness artifact: background-tab rAF throttling stalls CSS smooth scrolling. With the tab focused, clicks work. No code change needed.
- `npm run build` passes 12 pages after cleanup and the opaque product-bar edit.

### 7-2. Polish pass (2026-12-02, uncommitted before this note → committed as part of this push)

- **Favicon + site name:** `public/favicon.png` (1000×1000 GY monogram, copied from `C:\Users\Admin\Desktop\Gy Fashion.png`); `BaseLayout.astro` now points `icon` + `apple-touch-icon` at `/favicon.png` (was `/favicon.svg` + `/logo.png`). Every `<title>` is now exactly **“GY Fashion”** (`catalog.ts` meta titles + both product `[id].astro` routes no longer append the product/colour name).
- **Brand marks — `src/components/BrandIcon.astro`:** `amazon` = Font Awesome Free 6.5.2 “amazon-a”/wordmark (CC BY 4.0); `whatsapp` = Font Awesome WhatsApp glyph (CC BY 4.0); `noon` = the noon mark **without the yellow square** (paths only, from `C:\Users\Admin\Desktop\noon-com-seeklogo.svg`), 26×26 black on the noon-yellow button.
- **More-info drawer:** each drawer link (Amazon / noon / WhatsApp) now leads with its `BrandIcon` (`.drawer__link-label` + `.drawer__link-icon`, 16px, ink at 70%).
- **Subscribe:** the small `eyebrow` (“10% off” kicker) was **removed** from the form markup.
- **Available sizes — rebuilt a second time as a stock-board capsule (final):** the `size-run` row was rejected in review ("too plain / feels like a data table / doesn't match the vibe / looks unfinished"). Replaced with a **`.size-board`**: a fully-rounded **segmented capsule** (`border-radius:999px`, 4px pad, 4px gaps) in the platform **brand** colour (Amazon orange / noon yellow track, `--brand-wash` + `--brand-edge`), one pill cell per size showing a tiny `مقاس`/`Size` prefix over the numeral. Each cell is **filled green when in stock, red when sold out** (carefully muted tones: `ok #dcefe1 / #1b5236`, `no #f6e0db / #8a2b24`, each with an inset edge); sold-out numerals are struck through. A brand-soft chevron pill (`.size-board__go`) at the inline end signals **“tap opens the guide”** — the whole capsule is an `<a href="#sizes">` and `#sizes` has `scroll-margin-top:84px` for the sticky bar. Copy added: `productPage.viewGuide` (AR `عرض دليل المقاسات` / EN `View size guide`). Cells are `aria-hidden`; the link's `aria-label` is rebuilt by the script as `‹availableSizes›: مقاس ١ · مقاس ٣ — ‹viewGuide›` (out sizes dropped). The optional `public_channel_stock` fetch now only recolours cells (`in_stock`→in, `low_stock`→low[green], else→out[red]). Verified: AR + EN, mobile 390 (335×50, cells 69×40) and desktop 1296 (482×50); tap sets `#sizes` and scrolls; no overflow (`scrollWidth 375` / `1281`).
- **Desktop hero “more HERO”:** at `min-width:1024`, `.object__frame` is `width: min(44vw, 620px)` (was 34vw/520) with `translateY(-2vh)` and `.object__img { max-height: 68svh }`. Verified at 1440: frame 620×612, jacket fills the left field, title right.
- **Licence/branding (MIT code, reserved brand):** added `LICENSE` (MIT, name “GY Fashion”) + `NOTICE.md` (code MIT; GY name/logo/favicon/product photos/jacket designs/copy all rights reserved; Amazon–noon–WhatsApp marks belong to their owners); `README.md` gained a “License” section; `package.json` `license` → `MIT`.
- **Cloudflare:** added `.node-version` = `24.22.1` to pin the Pages build Node (matches `engines >=24`; the Pages build image ships Node 22 and 24, not 26). `public/_qa.html` QA harness deleted again — must never be committed.

### 7-3. Admin / PIM + marketplace sync (2026-12-02, after user feedback)

- **`/admin`** — static Astro page (`src/pages/admin/index.astro`) + `@supabase/supabase-js`. No SSR, no adapter: the storefront stays static/free. All access is enforced by Supabase Auth + RLS (`public.is_admin()`); the page only shows a login until a session exists. `noindex`.
- **Scope was cut to stock + price only** (user: "overcomplicated"). Three Arabic RTL, mobile-first tabs:
  - **المخزون** — every product's sizes on **one page**; `−`/`+` steppers (46px), green/red status pill, text like `نون 4 · أمازون 4`, debounced auto-save (500ms) → `variants.stock` + `inventory_ledger`. Shared variants (navy-red) show "يتبع مخزون GY-NVY-n" and no stepper.
  - **الأسعار** — one price per product; edits all variants (and both channels), debounced auto-save.
  - **المزيد** — buttons to manage titles/descriptions/images on **Amazon Seller Central** (`https://sellercentral.amazon.eg/`) and **noon Seller Lab** (`https://seller.noon.com/`), plus the priority / sync / panic policy. No product editor.
- **Readability pass:** base 16px IBM Plex Sans Arabic, labels 13–15px, no tiny uppercase Arabic, 46px touch targets, plain sentences. `src/styles/admin.css` rewritten lean.
- **Demo mode:** with no Supabase env it shows setup steps + "معاينة الواجهة" which loads seed-shaped sample data so the UI can be reviewed without a project.
- **`MARKETPLACE-API.md`** — researched integration spec (noon Partner API + Amazon SP-API): exact auth, endpoints, payloads and mapping. **`worker/`** — Cloudflare Worker scaffold: `src/noon.ts` (RS256 JWT → cookie, UpdateStock, BatchUpsertPricing, GetStock), `src/amazon.ts` (LWA token, `patchListingsItem` for `fulfillment_availability` and `purchasable_offer`, orders read), `src/index.ts` (cron claims `sync_jobs`, resolves target from `channel_quantities`/`variants.price`, writes back `variant_channels`), `wrangler.toml`, README. **`npx tsc --noEmit` passes**; not yet run against live credentials.
- **Key API facts:** noon base `https://noon-api-gateway.noon.partners`, `User-Agent` required, `POST /identity/public/v1/api/login`, `POST /stock/v1/stock-update` (absolute qty), `POST /pricing/v1/pricing/upsert` (country `eg`). Amazon EU endpoint `https://sellingpartnerapi-eu.amazon.com`; Egypt marketplace id **`ARBP9OOSHTCHU`**; stock = merge `/attributes/fulfillment_availability`, price = merge `/attributes/purchasable_offer` with `currency EGP`, `audience ALL`. `patchListingsItem` is 5 rps.
- **Dependency added:** `@supabase/supabase-js` (root). `.env` is still absent, so the site builds with the no-backend fallback. `dist/` is 13 pages.

### 7-4. Admin refinement — manual per-platform, save-all, hold-to-panic (2026-12-02)

- **Stock is manual per platform by default** (`settings.auto_stock = false`). Each size shows **two labelled steppers** — `نون` and `أمازون` — written to `variants.noon_qty` / `variants.amazon_qty`. The **auto** option lives in **المزيد** (`auto_stock = true`), where `channel_quantities` computes the priority mirror instead. Switching auto→manual seeds the manual columns from the current split (DB + local).
- **Prices: auto is the default** (`settings.auto_price = true`) — one price field per product for both channels. Turning it off in **المزيد** seeds `noon_price` / `amazon_price` and shows two fields.
- **Status pills removed** (متوفر / آخر قطعة / نفد) — they were noise next to the numbers. Availability is now read from the per-channel numbers; auto mode shows **readable brand chips** `نون 2` / `أمازون 2` (`.mirror`).
- **"4 مقاسات" removed** everywhere.
- **Admin navbar simplified**: logo + `لوحة التحكم` + a `خروج` pill. Subtitle, connection dot and status word removed.
- **Floating save-all** (`.savebar`, fixed above the tabs): edits are **staged** locally, the bar shows `1 تغيير` / `N تغييرات` with **حفظ الكل** and **تجاهل**. Stock changes still write `inventory_ledger` (per channel too); price changes patch all variants of the product.
- **Panic is now a 5-second hold-to-confirm button** (`[data-act="panic-hold"]`, `.hold`): pointerdown/keydown starts a `--p` progress fill over `HOLD_MS = 5000`; releasing early cancels; completing calls `set_panic`. It shows the active state and toggles it off with the same hold. Verified: `--p 0.52` mid-hold, flips at 5 s.
- **Schema additions** in `supabase/schema.sql`: `variants.noon_qty`, `amazon_qty`, `noon_price`, `amazon_price`; `settings.auto_stock` (default false), `settings.auto_price` (default true). `channel_quantities` branches on both; `variants_enqueue_sync` also fires on the new columns. **Not yet run on a real project** — update `supabase/README.md` §5 has the policy.
- **Worker**: `resolveTarget` now uses `noon_price` / `amazon_price` when present.
- **Verified in demo mode (mobile 390)**: manual two-stepper layout, group totals `نون 4 · أمازون 2`, staged bar appears (`1 تغيير`), prices show one field (`السعر (القناتان)`), auto switch → one stepper + mirror chips (`6 قطعة`), hold progress and panic toggle.

### 7-5. Admin UI pass — folded platform tabs, priority switch, language switch, accent market buttons (2026-12-02)

- **Folded platform header**: `.chan-cell__label` is now a **compact tab folded out of the input box** — `border-bottom: 0`, `margin-bottom: -1px`, `border-radius 9px 9px 0 0`, and the field below squares its `border-start-start-radius` to 0 so the label and box read as one folded unit. noon tab is filled `#feee00` (border `#e0d200`), Amazon `#ff9900` (border `#e68a00`), both with `#111` ink. Applied to both the stock steppers and the per-platform price fields (`.price-row` now spans `.chan-grid` full width too).
- **Priority platform switch** (`.priority`, `.seg--sm`): shown **only when `auto_stock` is on**, at the top of the Stock view — a label (`الأولوية عند قطعة واحدة`) plus an Amazon / noon segmented control writing `settings.priority_channel`. Reuses the existing `saveSettings({ priority_channel })` path.
- **Language switch in the admin navbar** (`.adm__lang`, `[data-act="lang"]`): pill in the app bar; **admin defaults to Arabic**; tapping toggles AR ⇄ EN, flipping `<html dir>` and re-rendering all copy from a single `COPY` table (`ar` / `en`) via `applyLang()`. Button label shows the *other* language (`EN` while in Arabic, `ع` while in English).
- **Marketplace links restyled as accent-filled buttons** (`.market`, `.market--amazon` / `.market--noon`): full-width 56px rows filled with the platform accent (`#ff9900` / `#feee00`), each with the platform **brand icon** (`ICON.amazon` / `ICON.noon` inline SVG), the platform name, a muted meta label (`لوحة البائع` / `Seller Lab`) and a trailing `↗`. Replaces the old white `.linkbtn` rows with small brand chips.
- **Also fixed**: the signed-out error screen's button now says `خروج` (was reusing the login `submit` label).
- **Verified in demo mode (mobile 390)**: AR default (`dir="rtl"`), noon tab yellow with squared field corner (`border-start-start-radius: 0`), prices view 2 labelled tabs, market buttons filled with both icons present, auto stock → priority switch renders with `أمازون` pressed, language switch → `dir="ltr"`, `Admin` / `Stock / Prices / More`. `npm run build` passes 13 pages.

---

## 7B. Size strip fused to the button + three stock modes + save animation (2026-12-02)

Supersedes the `.size-board` capsule from §7-2/§7-5. The old separate pill row was rejected again ("should feel as an extended part of the platform's button"). New accepted form is **E1**.

- **Fused buy unit (E1)** — `ProductDetail.astro` now renders one `.buyunit` per channel: the platform-filled button on top and a same-family **tint tray** underneath, sharing one border and `border-radius:14px` with `overflow:hidden`, so the sizes read as the button's footer, not a second control. Tray = Amazon `#fff1d6` on `#f2c983`, noon `#fffbd0` on `#e6dc72`. Cells are the numerals only (no `مقاس` prefix, no chevron); sold-out is muted + struck through, low stock is amber, and one `المقاسات` / `Sizes` label sits at the inline **start** at the same 15px size as the numerals. Tapping the tray still jumps to `#sizes`; the `aria-label` summary is unchanged. Verified mobile AR/EN (335×100, tray 44px) and desktop (two 413px units, no overflow).
- **New copy key** `productPage.sizesShort` (AR `المقاسات`, EN `Sizes`).
- **Three stock modes** — `settings.stock_mode` replaces the `auto_stock` boolean: `manual` (default), `mirror`, `split`. `channel_quantities` and the admin both branch on it:
  - **mirror**: `2+` full on both, `1` to priority only, `0` both zero.
  - **split**: `floor(available/2)` each, remainder (0/1) to priority — e.g. 5 → priority 3 / other 2.
  - `sync_enabled=false` or `panic` → both zero in every mode.
- **Auto panel in Stock** (`.priority`, shown only when mode ≠ manual): two rows — priority platform (Amazon/noon) and distribution (mirror/split) — plus a one-line hint that changes with the mode. Priority label becomes `الأولوية للباقي` in split mode. **المزيد** holds the full three-way `يدوي / انعكاس / توزيع` segmented control with mode-specific hints, and **also shows the priority row inside that card** whenever mirror or split is selected (shared `priorityRow()`), so the choice is available wherever the mode is set.
- **Fluid save confirmation** (`flashSaved()` + CSS): on a successful save the floating bar slides in (`translateY + scale`, 440ms, transform only so underlying content cannot bleed through), the background **wipes green** from the inline start (560ms) and a white check circle draws its tick. It holds **1.5s**, then animates out and hides. A new edit cancels the success state and restores the normal bar. Demo save shows the same animation.
- **Schema/docs**: `supabase/schema.sql` (settings column + `channel_quantities`), `supabase/README.md` §5 and `MARKETPLACE-API.md` updated to `stock_mode`. **Not yet run on a real project.**
- **Known follow-up (before go-live):** switching `stock_mode` does **not** currently enqueue `sync_jobs`; add a trigger (or call a small RPC) so the worker pushes the newly computed quantities when the mode changes.
- **Verified:** build passes 13 pages; demo AR default `dir=rtl`, modes render and persist, mirror totals `نون 2/أمازون 2` for available 2, split totals `1/1`, priority label switches to `الأولوية للباقي`, save bar reaches `::before scaleX(1)` with check and hides at ~1.75s.

### 7C. Toolchain refresh to current (2026-12-02)

- **Node:** `.node-version` `22.23.4` → **`24.22.1`**. **Removed `package.json` `engines.node`** — Cloudflare's build reads that field and resolved the `>=24` range to 24.23.0, which its `node-build` has no definition for (`node-build: definition not found: 24.23.0`, failing builds in under a minute). The `.node-version` file is now the **single source of truth**; do **not** also set a `NODE_VERSION` env var, because the dashboard variable overrides the file.
- **Astro** `^7.4.13` → **`^7.4.14`** (latest; `npm outdated` now clean).
- **Already current:** `@supabase/supabase-js 2.120.0`, `gsap 3.15.1`, `lenis 1.3.30`. `npm audit`: **0 vulnerabilities**.
- **Verified:** `npm install` clean (removed 3 stale packages, changed 4), `npm run build` → 13 pages, dev server restarted on Astro 7.4.14, `/`, `/product/navy` and `/admin` all return 200.

---

### 7F. Stock/price automation DISABLED (2026-12-03) — manual for now

- **Decision:** the read-only stock/price automation is **dropped for now**; stock and price are maintained **manually** on noon/Amazon and not auto-reflected on the site.
- **Workflow disabled:** `live-stock` is **`disabled_manually`** (`gh workflow disable live-stock.yml`) — no cron runs. Re-enable with `gh workflow enable live-stock.yml`.
- **Site reverted to static:** `ProductDetail.astro` no longer fetches `live-stock.json`; the tray and price come from the catalogue (`product.price`; cells default to `in`).
- **Manual sync done (2026-12-03), snapshot:** read the live listings and set per-size stock in `catalog.ts` (`Colorway.stock`). Amazon shows **per-size** stock on each product's size twister (nothing left over 4 units); noon only shows **listing-level** stock, so every noon size carries the same `low`. Amazon sizes map 2/3→size 2, 3/4→size 3, 4/5→size 4; there is **no 1/2** Amazon size. Per colour (Amazon / noon):
  - orange `B0BP8FFY5Z` — 2,3,4 low (4 has 2 left); noon 1 left
  - red `B0BPJKCCN8` — 2,3,4 low (2 has 2 left); noon 1 left
  - pink `B0CR826QL9` (fur-lined) — 2,3 low, 1 & 4 out; noon 1 left ← **pink now has an Amazon ASIN**
  - navy `B0BPJPKR2T` — 2 low (1 left), 3 low (4 left), 1 & 4 out; noon 2 left
- **Photos:** added 3 marketplace photos per colour in `public/products/gallery/<colour>-{1,2,3}.jpg`, wired via `Colorway.photos` into a thumbnail strip on the product page (`ProductDetail.astro` + `.product__gallery/.product__thumbs` in `global.css`); clicking swaps the main image. Grid now uses `minmax(0,1fr)` so the thumbs cannot widen the page.
- **Description:** product page copy now matches the listings (fur-trimmed hood, mohair lining, front zip, two zipped pockets).
- **`data` branch deleted.**
- **Why (probe findings):** Amazon via Apify (`saswave/amazon-product-scraper`) returned **product-level only** (`size: null`, identical `availability`, incomplete child ASINs) → **cannot do per-size**. Per-size Amazon needs **SP-API** (Developer Profile). noon's Catalog Offer API rejected our codes (`Invalid partner SKU`) because `ZE19…` are noon *product* codes, not *seller* SKUs; per-size noon is possible once the real seller SKUs are known.
- **To re-enable later:** add seller SKUs to `src/data/marketplace.json`, re-add secrets (`NOON_CREDENTIALS_JSON`, `APIFY_TOKEN`), `gh workflow enable live-stock.yml`, run once. See [`LIVE-STOCK.md`](./LIVE-STOCK.md).
- **Secrets:** the user is removing `NOON_CREDENTIALS_JSON` and `APIFY_TOKEN` from GitHub. The pipeline code stays in the repo (`scripts/live-stock.mjs`, `.github/workflows/live-stock.yml`, `LIVE-STOCK.md`) for later.

---

### 7E. Live stock + price from noon (read-only) — GitHub Action → JSON → browser fetch (2026-12-03)

- **Direction reversed.** The storefront now reflects the **marketplaces** instead of pushing to them: live-ish stock and price are **read from noon** (read-only), no writes back, no admin. See [`LIVE-STOCK.md`](./LIVE-STOCK.md).
- **Pipeline:** `scripts/live-stock.mjs` reads **both** sources — noon (RS256 JWT → `GET /offer/v1/product/{sku}`, a **Catalog** read: `price` + `active_net_stock` + `live_status`) and Amazon (Apify actor `saswave/amazon-product-scraper`, `.eg` ASINs) — and writes `public/live-stock.json`; `.github/workflows/live-stock.yml` publishes it to the **`data`** branch every 6h (and on demand); the product page fetches it in the browser and updates the **price** and **size cells**. Each source is fault-tolerant (the previous published file is used as a base). No secret reaches the browser. **No Cloudflare build** is triggered.
- **Verified 2026-12-03 (first Action run):** Amazon ✅ (3 ASINs, EGP 500, `availability: true`); noon login ✅ but the warehouse call used the wrong path. Fixed: the noon read now uses the Catalog Offer API with the **catalog viewer** scope, so neither the Pricing scope nor `NOON_WAREHOUSE_CODE` is needed.
- **Granularity:** both sources are **product/SKU-level, not per-size** (noon `active_net_stock` is per `partner_sku`; Amazon `availability` is per ASIN), so all four size cells share one status per channel.
- **Single source for marketplace IDs:** `src/data/marketplace.json` (noon SKUs, Amazon ASINs, noon slug). `catalog.ts` builds the buy links from it and the script queries from it. Verified: dist URLs unchanged (`ZE19…`, `ZF79…`, `ZDAC…`, `Z772…`; `B0BP8FFY5Z`, `B0BPJKCCN8`, `B0BPJPKR2T`).
- **Site change:** `ProductDetail.astro` — the old Supabase `public_channel_stock` fetch was replaced with the JSON fetch (sources: same-origin → GitHub raw → jsDelivr; catalogue defaults kept if all fail). Added `data-live-price` and `data-colour-id`.
- **Secrets (GitHub → Settings → Secrets and variables → Actions):** `NOON_CREDENTIALS_JSON` (the service-account `.json`, pasted whole; needs the **catalog viewer** scope) + `APIFY_TOKEN` (Amazon). **`NOON_WAREHOUSE_CODE` is not required.**
- **First run is a smoke test:** the script prints the raw noon responses so the exact payload shape (per-size vs per-colour stock) can be confirmed before the mapping is finalised.
- **Amazon wired via Apify** (`saswave/amazon-product-scraper`, per-result ~$0.001 → ≈$0.36/mo, inside Apify's $5 free credit). Returns product-level price + availability: all four Amazon size cells share one status, price is exact. **ToS caveat:** scraping Amazon breaches its Conditions of Use (low practical risk at this volume). SP-API can replace this later without changing the JSON shape or the site.
- **Data fix:** **navy-red is not listed** on noon or Amazon (user, 2026-12-03). `src/data/marketplace.json` no longer maps it and `catalog.ts` guards `noonUrl`, so the navy-red page shows **no marketplace buy buttons** (WhatsApp only). Only `navy` (yellow lining) is listed. Verified: navy = 2 buy units, navy-red = 0.
- **Warehouse diagnostic:** the script calls noon `POST /warehouse-platform/v1/warehouses/list` each run and logs it (best-effort). Correct path confirmed from the docs; it is diagnostic only and not needed for price/stock.

---

### 7D. Admin deferred → "coming soon"; issue opened (2026-12-03)

- **Admin `/admin` replaced** with a professional **"coming soon" placeholder** (`src/pages/admin/index.astro`): brand-coded card, logo, `قريبًا / Coming soon` pill, an AR⇄EN toggle (localStorage `gy-admin-lang`), links to noon Seller Lab + Amazon Seller Central, and back to the store. `noindex`, does not touch Supabase.
- **`src/styles/admin.css` deleted** (now unused; recoverable from git history at `92fdb9c`).
- **The full PIM + noon/Amazon sync is deferred**, tracked in **issue #1** ("Deferred: automatic stock & price sync to noon + Amazon (API)"). `worker/`, `supabase/schema.sql`, `MARKETPLACE-API.md` and `API-SETUP.md` stay in the repo, ready to reconnect.
- **Why Amazon is blocked:** creating a *production* app client in the Solution Provider Portal requires an approved **Developer Profile** (identity verification + profile/permissions review). Amazon Professional is currently free in Egypt (limited-time promo).
- **WhatsApp number is now env-driven** (`PUBLIC_WHATSAPP_NUMBER`, digits only, no `+`); the CTAs hide when it is unset. It must be set in Cloudflare Pages or the buttons will not render. Local `.env` holds the real number; `.env.example` documents it.
- **Bug fixed:** navy/navy-red noon URLs were `…/egypt-en/null/<SKU>/p/`; corrected to `children-s-jacket-with-a-hood` (in `catalog.ts` and `supabase/seed.sql`).

---

## 7A. Supabase backend foundation (added 2026-12-02)

- **`supabase/schema.sql`** — full initial schema: `products`, `product_images`, `variants`, `channels`, `variant_channels`, `inventory_ledger`, `channel_orders`, `sync_jobs`, `sync_runs`, `webhook_events`, `settings`, `audit_log`, `admin_users`, `subscribers`.
- **Single admin:** `admin_users` uses a boolean primary key, so only one allow-list row can exist. Every PIM table uses `public.is_admin()` in RLS.
- **Public read:** only active products + their images; `public_stock` exposes `in_stock` / `low_stock` / `sold_out`, never exact counts, price, cost, or SKU. `public_channel_stock` adds `noon_status` / `amazon_status` per size for the product-page stock viewer, applying the same priority mirror.
- **Priority mirror:** `channel_quantities` applies `available = greatest(stock - reserved - safety_stock, 0)`; `0 → 0/0`, `1 → priority 1 / other 0`, `2+ → both full`, `panic` or `sync_enabled = false` → both 0. Validated against all cases.
- **Shared stock:** `variants.stock_group` + `is_stock_owner` handle navy/navy-red as one pool. A unique partial index allows one owner per `coalesce(stock_group, sku)`. Display options inherit the owner's stock status; only owners appear in `channel_quantities`.
- **Sync queue:** stock/price/reservation/safety/active/stock-group changes on an owner enqueue `stock` + `price` jobs per active channel. A unique partial index on `dedupe_key` allows one live job per variant/channel/kind. `set_panic(true)` flips `settings.panic` and queues zero-stock jobs.
- **Newsletter:** `subscribers` is insert-only for anon (`email`, `source` column grants, lowercase + regex check), readable only by admin. Unique index on `lower(email)`. Promo default `GY10`.
- **`supabase/seed.sql`** — five draft products, five primary images, 20 size variants (stock 0), 12 Amazon mappings and 16 noon mappings. Navy-red variants share navy's `stock_group` and have no mappings of their own. Seller `external_sku` is intentionally blank until filled from Seller Central/noon. Validated: 5 products, 5 images, 20 variants, 16 owners, 12 Amazon + 16 noon mappings, 16 mirror rows, 20 public-stock rows, all stock 0.
- **`supabase/README.md`** — setup steps (create project, run schema, optional seed, create admin user, insert UUID, env vars), table reference, stock policy, next backend steps.
- **`.env.example`** — `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`; explicitly no service-role key in the browser.
- **Validation:** schema executed in PGlite/Postgres 17 with stubbed `auth.users`/`auth.uid()`/roles. All mirror cases, shared-stock status, owner-only quantities, `public_channel_stock` statuses, and anonymous subscriber insert passed. Subscribe fetch path tested against a local mock Supabase: 201 → success, 409 → success, 500 → error message; payload lowercased and headers correct. `.env` removed again afterwards, so the build is back to the WhatsApp fallback.
- **`API-SETUP.md`** — step-by-step credential guide for noon (Partner Portal scopes, project/key/secret, warehouse code) and Amazon.eg (Professional account, AWS IAM, Developer Central private app, LWA refresh token, EU endpoint, marketplace ID via `marketplaceParticipations`), plus where the Worker secrets go.
- **Not done yet:** no live Supabase project, no admin UI, no Worker. The schema is ready to run.

---

## 8. API access guide

Full step-by-step guide in **`API-SETUP.md`**. **No credentials yet**, so the sync engine remains blocked.

- **noon**: sign in at `access.noon.partners`, request Content/Pricing/Stock/FBPI/Event Notifications access; docs `https://noon-docs.noonpartners.dev`; generate key+secret, note project id (`X-Project`), get `warehouse_code`; test `GetStock`/`BatchGetPricing`/`GetContent` before writes (`UpdateStock`, `BatchUpsertPricing`, `UpsertProduct`); secrets only in Worker env.
- **Amazon.eg**: Professional Selling Account required; AWS account + IAM (card on file, free tier); Seller Central → Developer Central → private app → self-authorization; EU endpoint `https://sellingpartnerapi-eu.amazon.com`; Listings Items + Product Type Definitions (`VALIDATION_PREVIEW`), Orders API poll ~5 min; existing ASINs have GTINs, new ones may need free exemption or paid GS1; secrets only in Worker.

---

## 9. Immediate next work (in order)

1. **Create the Supabase project** (blocked on user): run `supabase/schema.sql` + `supabase/seed.sql`, create the admin user, insert `admin_users`, put the real URL + anon key in `.env`. This is what makes `/admin` real (it is built and working in demo mode).
2. **Replace** placeholder WhatsApp number `201000000000` with the real business number (blocked on user).
3. **Cloudflare Pages "Production branch" error (diagnosed).** It is the known Cloudflare↔GitHub App fault ("There was a problem retrieving this data"), not a repo problem. Fix: refresh, or uninstall/reinstall the *Cloudflare Workers and Pages* GitHub App with repo access. Fallback: `npx wrangler pages deploy dist --project-name=gy-fashion-store`. Repo side is ready: `.node-version` `24.22.1`, build `npm run build`, output `dist/`, 13 pages, no oversized files. Set `NODE_VERSION=24.22.1` in the Pages project env as belt-and-braces.
4. **Amazon API** (see §8 and `MARKETPLACE-API.md`): Professional account + AWS IAM (card on file) + Developer Central private app + self-authorisation. The site and admin do **not** need this to launch.
5. **Wire the Worker** (`worker/`): `npm install`, `wrangler login`, set the secrets, deploy. Fill `variant_channels.external_sku` for every mapping first. Test one SKU with `POST /run`.
6. **noon**: request Stock/Pricing/FBPI access, create the service-account `.json`, note the warehouse code, test reads before writes.
7. Deploy the site to Cloudflare Pages once the WhatsApp number and Supabase env are real.
8. Optional polish: swipe-hint only-on-first-visit; pointer parallax (±8px, ±4deg) on fine pointers; bottom-right ruler icon; verify `back.out` overshoot at desktop.

---

## 10. Useful commands

```powershell
# dev server (astro is not global)
npm run dev -- --host 127.0.0.1 --port 4321

# build
npm run build

# git status
git status --short
```

Current dev server: running at `http://127.0.0.1:4321` (PID 12384). Use `astro dev stop` or kill that PID if needed. The temporary QA iframe harness was deleted; browser tab `tab_c42d07b1-c479-472f-b0e5-b7d7e98d0404` is the live AR tab (1296×849).

Schema validation (temporary, outside the repo): `C:\Users\Admin\AppData\Local\Temp\opencode\gy-schema-check\check.mjs` runs `supabase/schema.sql` in PGlite and asserts the mirror cases + shared stock + anon subscriber insert. The mock Supabase is `mock-supabase.mjs` in the same folder (port 54321).

---

## 11. Marketplace / architecture reference links

- noon Partner API docs: `https://noon-docs.noonpartners.dev`
- noon partner login: `https://access.noon.partners`
- Amazon SP-API EU endpoint: `https://sellingpartnerapi-eu.amazon.com`
- Amazon merchant storefront: `https://www.amazon.eg/s?i=merchant-items&me=AOCZPPPPEXZY4&language=en`
- noon brand page: `https://www.noon.com/egypt-en/p-67451/`
- Project facts: `PROJECT-FACTS.md`
