# GY Fashion sync Worker

The Cloudflare Worker that pushes stock and price from Supabase to noon and
Amazon. Read [`../MARKETPLACE-API.md`](../MARKETPLACE-API.md) for the API details.

**Status:** scaffold. Endpoints and payloads follow the current docs, but it has
not been run against live credentials.

## What it does

Every 5 minutes it:

1. Reads `sync_jobs` where `status = queued` and `run_after <= now`.
2. For each job, reads the **target** from the database:
   - quantity from `channel_quantities` (the priority mirror lives there),
   - price from `variants.price`,
   - the external SKU from `variant_channels.external_sku`,
3. Calls `UpdateStock` / `BatchUpsertPricing` (noon) or `patchListingsItem`
   (Amazon).
4. Writes back `variant_channels.sync_state`, `remote_qty`, `last_synced_at`,
   `last_error`, and finishes the job.

You never set quantities in the Worker. It only sends what Supabase already
decided, so the mirror rule stays in one place.

## Setup

```powershell
cd worker
npm install
npx wrangler login
```

Set the secrets (one command each):

```powershell
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put NOON_CREDENTIALS_JSON      # paste the whole .json file
npx wrangler secret put NOON_WAREHOUSE_CODE
npx wrangler secret put AMAZON_CLIENT_ID
npx wrangler secret put AMAZON_CLIENT_SECRET
npx wrangler secret put AMAZON_REFRESH_TOKEN
npx wrangler secret put AMAZON_SELLER_ID
```

`AMAZON_MARKETPLACE_ID` is a var in `wrangler.toml` (`ARBP9OOSHTCHU` = amazon.eg).
Confirm it once with `getMarketplaceParticipations` from `src/amazon.ts`.

Deploy:

```powershell
npm run deploy
```

## Before the first write

1. Fill `variant_channels.external_sku` for every mapping. The Worker refuses a
   job whose `external_sku` is empty.
2. Keep `settings.sync_enabled = false` until you have tested reads.
3. Turn it on for **one** SKU, call `POST https://<worker>/run`, and watch
   `sync_jobs` / `variant_channels` / `sync_runs`.
4. Then enable the rest.

## Safety

- `settings.sync_enabled = false` → no jobs are processed.
- `set_panic(true)` → queues zero-quantity jobs for every active SKU.
- Retries use exponential backoff up to `max_attempts`, then `dead`.
- Item-level errors (noon `status_code`, Amazon `issues`) are treated as failures
  even on HTTP 200.

## Files

- `src/noon.ts` — RS256 JWT login, stock, pricing.
- `src/amazon.ts` — LWA token, `patchListingsItem`, orders read.
- `src/index.ts` — cron loop, target resolution, write-back, retries.