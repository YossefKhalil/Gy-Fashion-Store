# Live stock & price (read-only)

The storefront shows live-ish stock and price **read from noon and Amazon**
(read-only). There is no checkout and nothing is ever written back to a
marketplace.

## How it works

```
noon Partner API ──(GetStock + GetPricing)──┐
                                            ├─► GitHub Action (every 6h) ─► public/live-stock.json
amazon.eg ──(Apify: saswave/amazon-…)───────┘                                     │ publishes to
                                                                                 ▼  `data` branch
storefront (browser) ──fetch public JSON (no secret)──► updates price + size cells
```

- The **GitHub Action** (`.github/workflows/live-stock.yml`) runs every 6 hours
  (`cron: 0 */6 * * *`) and on demand. It reads both sources and publishes
  `live-stock.json` to the **`data`** branch. It never triggers a Cloudflare
  Pages build — the data lives on its own branch.
- Each source is **independent and fault-tolerant**: if one fails or its secret
  is missing, the other still publishes, and the previous published file is used
  as a base so a failing source never wipes good data.
- The **page** fetches the JSON at load, trying same-origin `/live-stock.json`,
  then `raw.githubusercontent.com/…/data/live-stock.json`, then
  `cdn.jsdelivr.net/gh/…@data/live-stock.json`. **No secret reaches the
  browser** — the JSON is only public price/availability. If every source fails,
  the page keeps its catalogue defaults.

## The JSON

```json
{
  "generated_at": "2026-12-03T12:00:00.000Z",
  "currency": "EGP",
  "sources": { "noon": "ok", "amazon": "ok" },
  "products": {
    "orange": {
      "price": 500,
      "noon": { "sizes": { "1": "in_stock", "2": "in_stock", "3": "low_stock", "4": "sold_out" } },
      "amazon": { "sizes": { "1": "in_stock", "2": "in_stock", "3": "in_stock", "4": "in_stock" } }
    }
  }
}
```

- `products` is keyed by the colourway id (`orange`, `red`, `pink`, `navy`,
  `navy-red`).
- Size keys are the English size labels (`1`–`4`); a status is `in_stock` |
  `low_stock` | `sold_out`. A missing key means “no data” and the cell keeps its
  default.
- `price` drives the headline price (noon first, then Amazon).
- `sources` records whether each channel was refreshed this run; `"stale"` means
  that channel kept its previous values.

## Secrets the Action needs

Set these as **repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Where from |
| --- | --- |
| `NOON_CREDENTIALS_JSON` | the service-account `.json` from access.noon.partners, pasted whole |
| `NOON_WAREHOUSE_CODE` | noon Seller Lab → FBPI warehouse code |
| `APIFY_TOKEN` | Apify Console → Settings → Integrations → API token |

The noon credential needs the **Stock (warehouse)** viewer scope; add **Pricing**
for the price read.

### Finding `NOON_WAREHOUSE_CODE`

You don't have to hunt for it. On the first run the script calls noon
`POST /v1/warehouses/list` and prints your warehouses — read the FBPI warehouse
code from that log, add it as the `NOON_WAREHOUSE_CODE` secret, and re-run. It's
also visible in noon Seller Lab under the FBPI warehouse.

> The first run is a **smoke test**: the script prints the raw responses so the
> exact payload shape (per-size vs per-colour stock) can be confirmed before the
> mapping is finalised.

## Single source for marketplace IDs

`src/data/marketplace.json` holds the noon SKUs, the Amazon ASINs, the amazon
domain and the noon URL slug. Both `src/data/catalog.ts` (to build the buy links)
and `scripts/live-stock.mjs` (to query the sources) read it, so they can never
drift apart.

## Run it locally

```powershell
$env:NOON_CREDENTIALS_JSON = Get-Content .noon-credentials.json -Raw
$env:NOON_WAREHOUSE_CODE = "WH-..."      # your FBPI warehouse code
$env:APIFY_TOKEN = "apify_api_..."       # your Apify API token
node scripts/live-stock.mjs
```

It prints the raw responses and writes `public/live-stock.json`.

## Amazon via Apify

- **Actor:** `saswave/amazon-product-scraper`, billed **per result** (~$0.001
  each on the free tier). At our volume (3 ASINs × 4 runs/day) that is
  ≈ **$0.36/month**, inside Apify's **$5 free monthly credit**.
- **Input:** `{ "amazon_domain": "www.amazon.eg", "asins": ["B0BP8FFY5Z", …] }`
  (one run covers every ASIN).
- **Returns** `price`, `currency`, `availability` (bool) and
  `availability_text` per ASIN.
- **Granularity:** Amazon availability is **product-level only**, so all four
  Amazon size cells share one status (the same fallback as noon-per-colour).
  The price is exact.
- **Honest caveat:** scraping Amazon violates its Conditions of Use. At this
  volume (reading your own listing) the practical risk is low, and Apify is a
  mainstream commercial service — but it is not *sanctioned* the way the official
  SP-API is. If Amazon ever approves a Developer Profile, the Amazon source can
  be swapped for SP-API without touching the site or the JSON shape.
