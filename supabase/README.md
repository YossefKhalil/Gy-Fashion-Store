# GY Fashion — Supabase setup

The schema in `schema.sql` is the backend foundation for the single-admin PIM,
priority-mirror stock, newsletter signups, and the Cloudflare sync queue.

It has been executed against Postgres 17 in a local WASM Postgres (PGlite) with
stubbed `auth` objects. It creates cleanly, and the priority-mirror cases pass:

| Physical available | noon | Amazon |
| ---: | ---: | ---: |
| 0 | 0 | 0 |
| 1 | 0 | 1 |
| 2 | 2 | 2 |
| 5 | 5 | 5 |
| 5 with safety stock 1 | 4 | 4 |
| 1 with panic on | 0 | 0 |
| 1 with noon as priority | 1 | 0 |

## 1. Create the project

1. Go to <https://supabase.com>, create a free project (region: closest to Egypt,
   e.g. `eu-central-1`).
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it once.
3. Confirm the tables and the `channel_quantities` / `public_stock` views exist.
4. Optional: run `supabase/seed.sql` to create the five current colourways as
   **draft** products with 20 size variants, zero stock, and the known ASIN/noon
   identifiers. Review and activate them in the admin; set stock from a physical
   count first.

No extensions are required. `gen_random_uuid()` is built into Postgres 13+.

## 2. Create the single admin

1. **Authentication → Users → Add user** with the business email and a strong
   password. Turn off “Auto Confirm” if you want email confirmation, then confirm
   the user manually.
2. Copy the user's UUID and run:

```sql
insert into public.admin_users (user_id, email)
values ('<auth-user-uuid>', '<email>');
```

The `admin_users` table has a boolean primary key, so a second row is rejected.
The admin allow-list drives every RLS policy through `public.is_admin()`.

## 3. Environment variables

Copy `.env.example` to `.env` and fill in the project URL and **anon** key
(Project Settings → API):

```dotenv
PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

- These two values are public and safe to ship in the static site.
- **Never** put the `service_role` key in `.env`, the browser, or Astro. It belongs
  only in the Cloudflare Worker.
- Astro inlines `PUBLIC_*` at build time, so rebuild after changing them.

## 4. What the tables do

| Table | Purpose |
| --- | --- |
| `products` | Bilingual product content, status, featured flag |
| `product_images` | Image URL, AR/EN alt text, position, one primary |
| `variants` | SKU, size, colour, price, cost, stock, reserved, safety stock |
| `channels` | `noon` and `amazon` |
| `variant_channels` | External SKU, ASIN/external ID, listing URL, per-channel sync state |
| `inventory_ledger` | Every stock delta with reason, channel, reference, actor |
| `channel_orders` | Notification-only order record + deep link (no fulfilment) |
| `sync_jobs` | Queued stock/price/content/panic jobs with retries and dedupe |
| `sync_runs` | One row per Worker run |
| `webhook_events` | Inbound marketplace events, deduped |
| `settings` | Priority channel, sync switch, panic switch |
| `audit_log` | Admin actions |
| `admin_users` | Single-admin allow-list |
| `subscribers` | Newsletter emails (insert-only for the public) |

### Shared stock pools

Navy with yellow lining and navy with red lining are the same physical listing.
Model them as two variant rows with the same `stock_group` (for example
`GY-NAVY-1`) and exactly one `is_stock_owner = true`. The display option carries
no stock of its own; `public_stock` reads the owner's availability.

- `channel_quantities` only includes stock owners.
- `public_stock` includes every active variant and joins it to its owner.
- A unique index allows one owner per `coalesce(stock_group, sku)`.
- Leaving `stock_group` null means the variant owns its own SKU.

## 5. Stock policy

`available = greatest(stock - reserved - safety_stock, 0)`.

**Stock mode** (`settings.stock_mode`):

- **Manual (default, `'manual'`)** — you set `variants.noon_qty` and
  `variants.amazon_qty` for each size by hand. `channel_quantities` returns those
  numbers. Keep noon + Amazon ≤ your physical stock.
- **Mirror (`'mirror'`)** — the priority mirror computes both channels from
  `available`:

  - `available >= 2` → full quantity on both channels.
  - `available = 1` → priority channel gets 1, the other gets 0.
  - `available = 0` → both 0.

- **Split (`'split'`)** — `available` is divided evenly, and any remainder
  (0 or 1) goes to the priority channel:

  - `available = 5` → priority 3, other 2.
  - `available = 1` → priority 1, other 0.
  - `available = 0` → both 0.

- `sync_enabled = false` or `panic = true` → both 0 in every mode.

**Price mode** (`settings.auto_price`):

- **Auto (default, `true`)** — `variants.price` is sent to both channels.
- **Manual (`false`)** — `variants.noon_price` / `variants.amazon_price` override
  the single price per channel.

`public_stock` exposes only `in_stock` / `low_stock` / `sold_out` — never exact
counts, prices, cost, or SKUs.

`public_channel_stock` exposes the same status per channel (`noon_status`,
`amazon_status`) per variant size, so the product page can show platform-specific
availability under each buy button. It applies the same priority mirror and is
readable by anonymous visitors.

The product page fetches it when `PUBLIC_SUPABASE_URL` and
`PUBLIC_SUPABASE_ANON_KEY` are set:

```text
GET /rest/v1/public_channel_stock?select=size,noon_status,amazon_status&colour_en=eq.Orange
```

Without those env values (or if the request fails), the size chips fall back to
the catalogue defaults and the page says the final availability is on the
marketplace.

## 6. Sync queue

Saving a stock, price, reservation, safety-stock, active, or stock-group change
on a stock-owning variant enqueues `stock` and `price` jobs for every active
channel. The unique partial index on `dedupe_key` keeps at most one queued or
running job per variant/channel/kind. Finished jobs remain as history.

`set_panic(true)` requires an authenticated admin, flips the settings switch, and
queues a `panic` job per active variant/channel with `quantity: 0`.

The Worker (not built yet) will claim due jobs, call noon/Amazon, and write back
`variant_channels.sync_state` / `remote_qty` / `last_error`.

## 7. Newsletter

`subscribers` accepts anonymous inserts of `email` and `source` only. The unique
index is on `lower(email)`, so duplicates are rejected with HTTP 409; the form
treats 409 as success. Anonymous users cannot read the table. The admin can.

When `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` are absent, the site
falls back to revealing the code and handing the email to WhatsApp. The UI does
not claim the email was stored in that mode.

## 8. Next backend steps

1. Admin/PIM UI at `/admin` using Supabase Auth (email + password, TOTP MFA).
2. Admin screens: dashboard, products, variants/stock, channel mappings, sync
   status, subscribers, settings/panic.
3. Cloudflare Worker: cron job claim, noon + Amazon adapters, retries, audit.
4. Worker secrets: `SUPABASE_SERVICE_ROLE_KEY`, `NOON_*`, `AMAZON_*`.
5. Nightly `pg_dump` backup to a private repo or local storage.