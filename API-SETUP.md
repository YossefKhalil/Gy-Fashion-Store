# Marketplace API setup — noon and Amazon.eg

The storefront does not call marketplace APIs. Only the Cloudflare Worker will,
using secrets stored in the Worker environment. Nothing below belongs in `.env`,
the browser, or the static site.

## Credentials the Worker will need

| Secret | Where it comes from |
| --- | --- |
| `SUPABASE_URL` | Supabase project settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project settings (server only) |
| `NOON_PROJECT` | noon Partner Portal, project code |
| `NOON_KEY` / `NOON_SECRET` | noon Partner Portal, API credentials |
| `NOON_WAREHOUSE_CODE` | noon, for your FBPI warehouse |
| `AMAZON_LWA_CLIENT_ID` | Amazon Developer Central, private app |
| `AMAZON_LWA_CLIENT_SECRET` | Amazon Developer Central, private app |
| `AMAZON_REFRESH_TOKEN` | Issued when you self-authorize the app |
| `AMAZON_AWS_ACCESS_KEY_ID` | AWS IAM user used to sign SP-API requests |
| `AMAZON_AWS_SECRET_ACCESS_KEY` | AWS IAM user |
| `AMAZON_SELLER_ID` | Seller Central, merchant token |
| `AMAZON_MARKETPLACE_ID` | Returned by `marketplaceParticipations` for Amazon.eg |

## noon Egypt

1. Sign in to <https://access.noon.partners> with the seller account that owns the
   GY Fashion listings.
2. Open the integration/developer area and request API access for the scopes you
   need: **Content**, **Pricing**, **Stock**, **FBPI**, and **Event
   Notifications** (orders). If the option is not visible, ask noon partner
   support to enable API access for the account.
3. Once approved, create or open the API project. Copy:
   - project code (`X-Project`)
   - key and secret
4. Ask noon for the `warehouse_code` tied to your FBPI stock.
5. Read the docs at <https://noon-docs.noonpartners.dev>. Test the read calls
   first: `GetStock`, `BatchGetPricing`, `GetContent`. Then test writes on one
   SKU: `UpdateStock`, `BatchUpsertPricing`.
6. Keep the key and secret only in the Worker.

Stock updates are absolute quantities per `warehouse_code` + `partner_sku`.
Rate limit is generous (about 1,500 requests/minute), but the Worker will batch
and back off anyway.

## Amazon.eg (SP-API)

1. You need a **Professional** selling account on Amazon.eg. Existing listings
   already have their ASINs.
2. Create an **AWS account** (free tier is enough; a card is required). In IAM,
   create a user with programmatic access and an access key/secret. These sign
   SP-API requests with SigV4.
3. In Seller Central → **Developer Central**, create a **private app** and
   self-authorize it. Select the roles you need: Product Listing, Pricing,
   Inventory/Feeds, and Orders. This produces:
   - LWA client ID
   - LWA client secret
   - refresh token
4. Use the EU endpoint: `https://sellingpartnerapi-eu.amazon.com`.
5. Call `GET /sellers/v1/marketplaceParticipations` once to get the Amazon.eg
   marketplace ID and seller ID. Do not hardcode them.
6. Read first with Listings Items, Product Pricing, and FBM Inventory. Write with
   `PATCH` listings or feeds only after a `VALIDATION_PREVIEW` passes.
7. New products need a GTIN (GS1 barcode) or an approved GTIN exemption. Existing
   ASINs do not.

The APIs themselves are free. The AWS account and the Professional selling
subscription are the only prerequisites, and you already sell on Amazon.

## After the credentials exist

1. Add the secrets with `wrangler secret put <NAME>` inside the Worker project.
2. Deploy the Worker and run a dry-run sync against one SKU.
3. Confirm `variant_channels.sync_state`, `remote_qty`, and `last_error` update.
4. Only then enable `settings.sync_enabled`.

## Storefront stock viewer

Set the two public Supabase values in `.env`:

```dotenv
PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Rebuild. The product page then reads `public_channel_stock` for live per-size,
per-channel availability. Until then it shows catalogue defaults and tells the
buyer the final availability is on the marketplace.