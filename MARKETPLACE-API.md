# Marketplace API integration — noon & Amazon

This is the spec and scaffold for the **sync engine** the admin feeds. The admin
writes stock and price to Supabase. A Postgres trigger queues `sync_jobs`. A
Cloudflare Worker claims those jobs and calls noon and Amazon. Nothing here is
live yet: no credentials are connected.

> Status: **ready to wire**. Endpoints, auth and payloads below are taken from
> the current official docs (checked Dec 2026). The Worker code in `worker/` is
> a scaffold and has not been run against a live account.

---

## 1. How it fits together

```
/admin (stock + price)
   │ supabase-js (RLS: public.is_admin())
   ▼
Supabase  variants ──trigger──► sync_jobs (queued)
   ▲                              │
   │ write-back                   │ cron every 5 min
   │ (sync_state, remote_qty)     ▼
   └──────────────────── Cloudflare Worker ──► noon Gateway
                                          └──► Amazon SP-API
```

- **Trigger already exists** (`variants_enqueue_sync`): a change to `stock`,
  `reserved`, `safety_stock`, `price`, `is_active`, `stock_group` or
  `is_stock_owner` queues one `stock` and one `price` job per active channel.
- **Priority mirror already exists** (`channel_quantities`): decide the per-channel
  quantity *in the database*, never in the Worker. By default each channel's
  quantity is set by hand in the admin; `settings.stock_mode` selects `mirror` or
  `split` to let the view compute the per-channel quantity instead. Prices follow
  `settings.auto_price` the same way.
  The Worker reads the view.
- **Dedupe already exists**: one live job per variant/channel/kind.

The Worker only needs: claim job → read the target quantity/price → call the
channel → write back `variant_channels` + finish the job.

---

## 2. Credentials you will need

Put these in the Worker as secrets (never in the site or `.env`):

| Secret | Where it comes from |
| --- | --- |
| `SUPABASE_URL` | Supabase project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | same page (service role — Worker only) |
| `NOON_CREDENTIALS_JSON` | access.noon.partners → API access → Add Service Account (`.json` with `private_key`, `key_id`, `project_code`) |
| `NOON_WAREHOUSE_CODE` | Seller Lab → FBPI warehouse setup |
| `AMAZON_CLIENT_ID` | Seller Central → Developer Central → app (LWA) |
| `AMAZON_CLIENT_SECRET` | same |
| `AMAZON_REFRESH_TOKEN` | after self-authorising the app |
| `AMAZON_SELLER_ID` | `GET /sellers/v1/marketplaceParticipations` |
| `AMAZON_MARKETPLACE_ID` | `ARBP9OOSHTCHU` for amazon.eg (verify with the same call) |

---

## 3. noon Partner API

Base URL: `https://noon-api-gateway.noon.partners`

### 3.1 Authentication (not a static API key)

noon uses a short-lived JWT → a session cookie.

1. Build an **RS256** JWT from your service-account key file:

   ```json
   header  { "alg": "RS256", "typ": "JWT" }
   payload { "sub": "<key_id>", "iat": <unix seconds>, "jti": "<uuid>" }
   ```

2. Exchange it for a session:

   ```
   POST /identity/public/v1/api/login
   Content-Type: application/json
   User-Agent: GYFashionSync/1.0

   { "token": "<jwt>", "default_project_code": "<project_code>" }
   ```

   The response sets a cookie. Send `Cookie: <name=value>` on every later call.

3. **`User-Agent` is required on every request.** Requests without it can be
   rejected.

> The cookie is per-session. A Worker isolate should cache it (and the JWT login)
> and re-login on a `401`. Do not sign a new JWT for every job.

### 3.2 Stock

Set the **absolute** available quantity per warehouse + partner SKU (not a delta):

```
POST /stock/v1/stock-update

{ "items": [
    { "warehouse_code": "WH-...", "partner_sku": "GY-RED-1", "qty": 4 }
] }
```

Response (per item — HTTP 200 does **not** mean every item succeeded):

```json
{ "items": [
    { "warehouse_code": "WH-...", "partner_sku": "GY-RED-1",
      "status": { "status_id": 0, "status_code": "OK", "message": "" } }
] }
```

Read back:

```
POST /v1/stock-list
{ "items": [ { "warehouse_code": "WH-...", "partner_sku": "GY-RED-1" } ] }
```

### 3.3 Pricing

Read:

```
POST /pricing/v1/pricing/get
{ "items": [ { "partner_sku": "GY-RED-1", "country_code": "eg" } ] }
```

Write (create or update):

```
POST /pricing/v1/pricing/upsert
{ "items": [
    { "partner_sku": "GY-RED-1", "country_code": "eg",
      "price": 500, "is_active": true }
] }
```

- `country_code` is `ae` | `sa` | `eg`.
- Response items each carry `status.status_code`; check every one.

**Rate limit:** 1500 requests / 60 s, burst 1500 (both stock and pricing).

### 3.4 Mapping

| Our column | noon field |
| --- | --- |
| `variant_channels.external_sku` | `partner_sku` |
| `NOON_WAREHOUSE_CODE` | `warehouse_code` |
| `channels` row `noon` | `country_code = "eg"` |
| `variants.price` (or `noon_price` when `auto_price = false`) | `price` |
| `channel_quantities.noon_qty` (manual or mirrored) | `qty` |

`external_id` on noon holds noon's own product code (e.g.
`ZE19A32E179C3F92B2891Z`) and is not needed to push stock/price.

---

## 4. Amazon Selling Partner API (SP-API)

Europe endpoint (Egypt is in the **EU** region):
`https://sellingpartnerapi-eu.amazon.com`

### 4.1 Login with Amazon (LWA) token

```
POST https://api.amazon.com/auth/o2/token
Content-Type: application/x-www-form-urlencoded

grant_type=refresh_token
&refresh_token=<AMAZON_REFRESH_TOKEN>
&client_id=<AMAZON_CLIENT_ID>
&client_secret=<AMAZON_CLIENT_SECRET>
```

Response: `{ "access_token": "...", "expires_in": 3600, "refresh_token": "..." }`.
Cache the token for ~50 minutes. Do **not** request a new one per call.

### 4.2 Required headers

| Header | Value |
| --- | --- |
| `x-amz-access-token` | the LWA `access_token` |
| `user-agent` | `GYFashionSync/1.0 (Language=TypeScript; Platform=Cloudflare)` |
| `content-type` | `application/json` |

### 4.3 Find your seller id and marketplace id

```
GET /sellers/v1/marketplaceParticipations
```

Each entry has `marketplace.id` (Egypt = `ARBP9OOSHTCHU`) and the participating
seller. Store both as Worker secrets/vars.

### 4.4 Stock — `patchListingsItem` (`merge`)

```
PATCH /listings/2021-08-01/items/{sellerId}/{sku}?marketplaceIds=ARBP9OOSHTCHU
```

```json
{
  "productType": "PRODUCT",
  "patches": [
    {
      "op": "merge",
      "path": "/attributes/fulfillment_availability",
      "value": [
        { "fulfillment_channel_code": "DEFAULT", "quantity": 4 }
      ]
    }
  ]
}
```

- `merge` updates only `quantity`; other fields (restock date, lead time) are left
  alone — use it for stock.
- Response `status` is `ACCEPTED` (queued) or `INVALID` (rejected). Always read
  `issues[]`; `severity: "ERROR"` means it was not applied.

### 4.5 Price — `patchListingsItem` (`merge` on `purchasable_offer`)

Same endpoint and body shape, different attribute:

```json
{
  "productType": "PRODUCT",
  "patches": [
    {
      "op": "merge",
      "path": "/attributes/purchasable_offer",
      "value": [
        {
          "currency": "EGP",
          "audience": "ALL",
          "marketplace_id": "ARBP9OOSHTCHU",
          "our_price": [ { "schedule": [ { "value_with_tax": 500 } ] } ]
        }
      ]
    }
  ]
}
```

- `our_price` cannot be deleted; to remove an offer, delete the listing.
- Always include `currency`, `audience`, `marketplace_id` selectors so the right
  offer instance is updated.

### 4.6 Read a listing

```
GET /listings/2021-08-01/items/{sellerId}/{sku}
    ?marketplaceIds=ARBP9OOSHTCHU&includedData=summaries,attributes,issues
```

### 4.7 Orders (notification only — no fulfilment)

```
GET /orders/v0/orders?MarketplaceIds=ARBP9OOSHTCHU&CreatedAfter=<ISO8601>
```

Poll every few minutes (0–1 orders/day). Insert into `channel_orders` with the
`AmazonOrderId`, then show it in the admin feed with a deep link. **Do not**
build shipping, labels or returns into the admin.

### 4.8 Rate limits

`patchListingsItem` is **5 requests/second, burst 5**. With ≤20 variants this is
never a constraint; still, batch sequentially rather than in parallel.

### 4.9 Mapping

| Our column | Amazon field |
| --- | --- |
| `variant_channels.external_sku` | `{sku}` in the path (your seller SKU) |
| `variant_channels.external_id` | ASIN (reference only) |
| `variants.price` (or `amazon_price` when `auto_price = false`) | `purchasable_offer.our_price` |
| `channel_quantities.amazon_qty` (manual or mirrored) | `fulfillment_availability.quantity` |

---

## 5. Behaviour rules

1. **Never send a stale quantity.** Re-read `channel_quantities` at send time; a
   later admin edit supersedes an older queued job (the dedupe key already keeps
   one live job per variant/channel/kind).
2. **Panic / sync off** → send `0` to both channels, then stop.
3. **Retries**: on network/5xx, `attempts++`, `run_after = now + backoff`, keep
   `queued`; after `max_attempts` set `dead` and store `last_error`.
4. **Item-level errors** (noon `status_code`, Amazon `issues`) are failures even
   when HTTP is 200; write them to `variant_channels.last_error`.
5. **Write-back** on success:
   `sync_state = 'synced'`, `remote_qty = <sent>`, `last_synced_at = now()`.
6. **Idempotency**: setting the same absolute quantity/price twice is safe.

---

## 6. When you get access — checklist

### noon
- [ ] Request Content / Pricing / Stock / FBPI / Event Notifications access in the
      partner portal.
- [ ] `access.noon.partners` → API access → **Add Service Account** → download
      the `.json` (treat as a private key).
- [ ] Get the FBPI `warehouse_code` from Seller Lab.
- [ ] Fill `external_sku` (partner SKU) for every variant in `variant_channels`.
- [ ] Test `GetStock` / `BatchGetPricing` before any write.
- [ ] Then `UpdateStock` / `BatchUpsertPricing` for one SKU.

### Amazon
- [ ] Professional selling account.
- [ ] AWS account + IAM user (card on file; SP-API calls are within free limits).
- [ ] Seller Central → **Developer Central** → register a private app.
- [ ] Self-authorise the app for your own seller account.
- [ ] Copy LWA client id/secret + refresh token.
- [ ] Confirm marketplace id + seller id with `marketplaceParticipations`.
- [ ] Test `getListingsItem` before `patchListingsItem`.
- [ ] For a **new** ASIN you may need a GTIN (free exemption or paid GS1);
      existing ASINs already have one.

### Both
- [ ] Put every secret in `wrangler secret put …`.
- [ ] Deploy the Worker with a 5-minute cron.
- [ ] Run one job with `sync_enabled` on and watch `sync_runs` / `sync_jobs`.
- [ ] Only then turn on the marketplace writes for all variants.

---

## 7. What is intentionally out of scope

- Creating new marketplace listings (map existing ASINs/SKUs first).
- Order fulfilment, labels, returns, refunds.
- Multi-user roles.

---

## 8. References

- noon docs: <https://noon-docs.noonpartners.dev>
- noon API gateway: `https://noon-api-gateway.noon.partners`
- Amazon SP-API: <https://developer-docs.amazon.com/sp-api/>
- Amazon endpoints: <https://developer-docs.amazon.com/sp-api/docs/sp-api-endpoints>
- Listings Items: <https://developer-docs.amazon.com/sp-api/docs/listings-items-api-v2021-08-01-use-case-guide>
- Manage purchasable offer: <https://developer-docs.amazon.com/sp-api/docs/manage-purchasable-offer>
- Orders v0: <https://developer-docs.amazon.com/sp-api/docs/orders-api-v0-use-case-guide>