# Live stock & price (read-only)

The storefront shows live-ish stock and price **read from noon and Amazon**
(read-only). There is no checkout and nothing is ever written back to a
marketplace.

## How it works

```
noon Partner API ──(Catalog Offer read)──┐
                                         ├─► GitHub Action (every 6h) ─► public/live-stock.json
amazon.eg ──(Apify: saswave/amazon-…)────┘                                     │ publishes to
                                                                              ▼  `data` branch
storefront (browser) ──fetch public JSON (no secret)──► updates price + size cells
```

- The **GitHub Action** (`.github/workflows/live-stock.yml`) runs every 6 hours
  and on demand. It reads both sources and publishes `live-stock.json` to the
  **`data`** branch. It never triggers a Cloudflare Pages build.
- Each source is **independent and fault-tolerant**: if one fails (or its secret
  is missing), the other still publishes, and the previous published file is used
  as a base so a failing source never wipes good data.
- The **page** fetches the JSON at load (same-origin `/live-stock.json` → GitHub
  raw → jsDelivr). **No secret reaches the browser** — the JSON carries only
  public price/availability.

## The two sources

- **noon** — `POST /identity/public/v1/api/login` (RS256 JWT) then
  `GET /offer/v1/product/{partner_sku}` per SKU. Reads the Egypt offer's
  `price.amount`, `active_net_stock`, `live_status` and `is_active`. This is a
  **Catalog** read, so the **"catalog viewer"** scope is enough — no Pricing or
  warehouse scope is needed.
- **amazon** — Apify actor `saswave/amazon-product-scraper`, `.eg` ASINs, which
  returns `price`, `currency` and `availability` per ASIN.

## Granularity (important)

Both sources report at **product / SKU level, not per size**:

- noon `active_net_stock` is the net stock for the whole `partner_sku` (one per
  colour).
- Amazon `availability` is per ASIN (whole product).

So **all four size cells share one status** per channel. The exact per-size
counts live on the marketplace — the tray is a guide, and the buy button leads to
the authoritative listing. Per-size accuracy would require **per-size SKUs** on
noon and per-size **child ASINs** on Amazon.

## The JSON

```json
{
  "generated_at": "2026-12-03T12:00:00.000Z",
  "currency": "EGP",
  "sources": { "noon": "ok", "amazon": "ok" },
  "products": {
    "orange": {
      "price": 500,
      "noon":   { "price": 500, "sizes": { "1": "in_stock", "2": "in_stock", "3": "low_stock", "4": "sold_out" } },
      "amazon": { "price": 500, "sizes": { "1": "in_stock", "2": "in_stock", "3": "in_stock", "4": "in_stock" } }
    }
  }
}
```

- `products` is keyed by the colourway id (`orange`, `red`, `pink`, `navy`,
  `navy-red`).
- Size keys are the English size labels (`1`–`4`); a status is `in_stock` |
  `low_stock` | `sold_out`. A missing key means “no data” (the cell keeps its
  default).
- `price` (top level) drives the headline and prefers noon, then Amazon.
- `sources` shows whether each channel refreshed this run; `"stale"` means it kept
  its previous values.

## Secrets the Action needs

Set these as **repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Where from |
| --- | --- |
| `NOON_CREDENTIALS_JSON` | the noon service-account `.json`, pasted whole (needs the **catalog viewer** scope) |
| `APIFY_TOKEN` | Apify Console → Settings → Integrations → API token |

> `NOON_WAREHOUSE_CODE` is **not required** — the Catalog Offer read returns both
> price and stock, so the Stock/Pricing APIs (and the warehouse code) aren't used.
> The script still prints your warehouse list each run as a diagnostic.

## Single source for marketplace IDs

`src/data/marketplace.json` holds the noon SKUs, the Amazon ASINs, the amazon
domain and the noon URL slug. Both `src/data/catalog.ts` (to build the buy links)
and `scripts/live-stock.mjs` (to query the sources) read it, so they can never
drift apart.

## Run it locally

```powershell
$env:NOON_CREDENTIALS_JSON = Get-Content .noon-credentials.json -Raw
$env:APIFY_TOKEN = "apify_api_..."       # your Apify API token
node scripts/live-stock.mjs
```

It prints the raw responses and writes `public/live-stock.json`.
