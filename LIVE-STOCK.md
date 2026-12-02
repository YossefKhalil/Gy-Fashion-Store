# Live stock & price (read-only)

The storefront shows live-ish stock and price **read from noon** (read-only).
There is no checkout and nothing is ever written back to a marketplace.

Amazon is **not** wired — see [Amazon](#amazon) at the end.

## How it works

```
noon Partner API ──(read: GetStock + GetPricing)──► GitHub Action (every 6h)
                                                          │ writes
                                                          ▼
                                                public/live-stock.json
                                                          │ publishes to the
                                                          ▼  `data` branch
storefront (browser) ──fetch public JSON (no secret)──► updates price + size cells
```

- The **GitHub Action** (`.github/workflows/live-stock.yml`) runs every 6 hours
  (`cron: 0 */6 * * *`) and on demand. It reads noon and publishes
  `live-stock.json` to the **`data`** branch. It never triggers a Cloudflare
  Pages build — the data lives on its own branch.
- The **page** fetches the JSON at load, trying in order: same-origin
  `/live-stock.json`, then `raw.githubusercontent.com/…/data/live-stock.json`,
  then `cdn.jsdelivr.net/gh/…@data/live-stock.json`. **No secret reaches the
  browser** — the JSON is only public price/availability. If every source fails,
  the page keeps its catalogue defaults.

## The JSON

```json
{
  "generated_at": "2026-12-03T12:00:00.000Z",
  "source": "noon",
  "currency": "EGP",
  "products": {
    "orange": {
      "price": 500,
      "noon": {
        "sizes": { "1": "in_stock", "2": "in_stock", "3": "low_stock", "4": "sold_out" }
      }
    }
  }
}
```

- `products` is keyed by the colourway id (`orange`, `red`, `pink`, `navy`,
  `navy-red`).
- Size keys are the English size labels (`1`–`4`).
- A status is `in_stock` | `low_stock` | `sold_out`. A missing key means “no
  data” and the cell keeps its default.
- `price` drives the headline price on the product page.

## Secrets the Action needs

Set these as **repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Where from |
| --- | --- |
| `NOON_CREDENTIALS_JSON` | the service-account `.json` from access.noon.partners, pasted whole |
| `NOON_WAREHOUSE_CODE` | noon Seller Lab → FBPI warehouse code |

The credential needs the **Stock (warehouse)** viewer scope; add **Pricing** so
the price read works. Nothing else.

> The first run is a **smoke test**: the script prints the raw noon responses so
> the exact payload shape (per-size vs per-colour stock) can be confirmed before
> the mapping is finalised.

## Single source for marketplace IDs

`src/data/marketplace.json` holds the noon SKUs, the Amazon ASINs and the noon
URL slug. Both `src/data/catalog.ts` (to build the buy links) and
`scripts/noon-live-stock.mjs` (to query the API) read it, so they can never
drift apart.

## Run it locally

```powershell
$env:NOON_CREDENTIALS_JSON = Get-Content .noon-credentials.json -Raw
$env:NOON_WAREHOUSE_CODE = "WH-..."      # your FBPI warehouse code
node scripts/noon-live-stock.mjs
```

It prints the raw noon responses and writes `public/live-stock.json`.

## Amazon

Amazon has **no read-only tier** — reading requires the same **Developer
Profile** approval as writing (identity verification + profile review). The
options, with honest trade-offs:

| Option | Cost | Freshness | Catch |
| --- | --- | --- | --- |
| **Link only / manual** (current) | `$0` | n/a | No live data; the Buy button leads to the real listing |
| **SP-API** (official) | `$0` | live | Multi-day Developer Profile approval before any read |
| **Scraping** | paid proxies | live-ish | Breaches Amazon’s ToS, blocked from datacenter/CI IPs, and breaks often |

Until an Amazon source exists, the Amazon buy button links to the listing (where
availability is real) and the Amazon size tray stays static. When a source
appears, it fills `products[<id>].amazon.sizes` in the same JSON and the page
updates with no further change.
