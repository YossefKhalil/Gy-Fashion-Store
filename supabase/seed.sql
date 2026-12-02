-- GY Fashion — starting catalogue (draft only)
-- Run after schema.sql. Safe to re-run: inserts are guarded by unique keys.
--
-- IMPORTANT
--   * Every product is created as `draft`; review and activate in the admin.
--   * Every variant has stock = 0. Count the physical stock, then enter it.
--   * `external_sku` is deliberately blank: it is the seller's own marketplace
--     SKU, not the ASIN/noon product code. Fill it from Seller Central and noon
--     before enabling sync.
--   * navy and navy-red share one stock pool per size. navy owns it; navy-red is
--     a display option with is_stock_owner = false.
--   * Image URLs are the current site paths. Move them to Supabase Storage later.

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------

insert into public.products (slug, name_ar, name_en, description_ar, description_en, category, status)
values
  ('orange', 'جاكيت أطفالي شتوي برتقالي', 'Kids'' Winter Jacket — Orange',
   'جاكيت أطفالي شتوي بغطاء رأس وبطانة، بأربعة ألوان وخمسة خيارات ومقاسات من ١ إلى ٤.',
   'Kids'' winter jacket with a hood and lining. Four colours, five options, sizes 1–4.',
   'jackets', 'draft'),
  ('red', 'جاكيت أطفالي شتوي أحمر', 'Kids'' Winter Jacket — Red',
   'جاكيت أطفالي شتوي بغطاء رأس وبطانة، بأربعة ألوان وخمسة خيارات ومقاسات من ١ إلى ٤.',
   'Kids'' winter jacket with a hood and lining. Four colours, five options, sizes 1–4.',
   'jackets', 'draft'),
  ('pink', 'جاكيت أطفالي شتوي وردي', 'Kids'' Winter Jacket — Pink',
   'جاكيت أطفالي شتوي بغطاء رأس وبطانة، بأربعة ألوان وخمسة خيارات ومقاسات من ١ إلى ٤.',
   'Kids'' winter jacket with a hood and lining. Four colours, five options, sizes 1–4.',
   'jackets', 'draft'),
  ('navy', 'جاكيت أطفالي شتوي كحلي', 'Kids'' Winter Jacket — Navy',
   'جاكيت أطفالي شتوي بغطاء رأس وبطانة، بأربعة ألوان وخمسة خيارات ومقاسات من ١ إلى ٤.',
   'Kids'' winter jacket with a hood and lining. Four colours, five options, sizes 1–4.',
   'jackets', 'draft'),
  ('navy-red', 'جاكيت أطفالي شتوي كحلي أحمر', 'Kids'' Winter Jacket — Navy Red',
   'جاكيت أطفالي شتوي باللون الكحلي ببطانة حمراء، بغطاء رأس ومقاسات من ١ إلى ٤.',
   'Kids'' winter jacket in navy with a red lining, hood, and sizes 1–4.',
   'jackets', 'draft')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Primary images
-- ---------------------------------------------------------------------------

insert into public.product_images (product_id, url, alt_ar, alt_en, position, is_primary)
select p.id, m.url, m.alt_ar, m.alt_en, 0, true
from public.products p
join (values
  ('orange',   '/products/puffer-orange.webp',   'جاكيت أطفالي شتوي باللون البرتقالي', 'Kids'' winter jacket in orange'),
  ('red',      '/products/puffer-red.webp',      'جاكيت أطفالي شتوي باللون الأحمر',    'Kids'' winter jacket in red'),
  ('pink',     '/products/puffer-pink.webp',     'جاكيت أطفالي شتوي باللون الوردي',     'Kids'' winter jacket in pink'),
  ('navy',     '/products/puffer-navy.webp',     'جاكيت أطفالي شتوي باللون الكحلي',     'Kids'' winter jacket in navy'),
  ('navy-red', '/products/puffer-navy-red.webp', 'جاكيت أطفالي شتوي كحلي ببطانة حمراء', 'Kids'' winter jacket in navy with red lining')
) as m(slug, url, alt_ar, alt_en) on m.slug = p.slug
on conflict (product_id, position) do nothing;

-- ---------------------------------------------------------------------------
-- Variants — four sizes per colour, all stock 0
-- ---------------------------------------------------------------------------

insert into public.variants (
  product_id, sku, size, colour_ar, colour_en, colour_hex,
  price, stock, stock_group, is_stock_owner
)
select p.id, v.sku, v.size, v.colour_ar, v.colour_en, v.colour_hex,
       500, 0, v.stock_group, v.is_stock_owner
from public.products p
join (values
  ('orange', 'GY-ORG-1', '1', 'برتقالي', 'Orange', '#d9743f', null, true),
  ('orange', 'GY-ORG-2', '2', 'برتقالي', 'Orange', '#d9743f', null, true),
  ('orange', 'GY-ORG-3', '3', 'برتقالي', 'Orange', '#d9743f', null, true),
  ('orange', 'GY-ORG-4', '4', 'برتقالي', 'Orange', '#d9743f', null, true),
  ('red', 'GY-RED-1', '1', 'أحمر', 'Red', '#b04345', null, true),
  ('red', 'GY-RED-2', '2', 'أحمر', 'Red', '#b04345', null, true),
  ('red', 'GY-RED-3', '3', 'أحمر', 'Red', '#b04345', null, true),
  ('red', 'GY-RED-4', '4', 'أحمر', 'Red', '#b04345', null, true),
  ('pink', 'GY-PNK-1', '1', 'وردي', 'Pink', '#c4608a', null, true),
  ('pink', 'GY-PNK-2', '2', 'وردي', 'Pink', '#c4608a', null, true),
  ('pink', 'GY-PNK-3', '3', 'وردي', 'Pink', '#c4608a', null, true),
  ('pink', 'GY-PNK-4', '4', 'وردي', 'Pink', '#c4608a', null, true),
  ('navy', 'GY-NVY-1', '1', 'كحلي', 'Navy', '#3d5a8f', null, true),
  ('navy', 'GY-NVY-2', '2', 'كحلي', 'Navy', '#3d5a8f', null, true),
  ('navy', 'GY-NVY-3', '3', 'كحلي', 'Navy', '#3d5a8f', null, true),
  ('navy', 'GY-NVY-4', '4', 'كحلي', 'Navy', '#3d5a8f', null, true),
  ('navy-red', 'GY-NVY-RED-1', '1', 'كحلي أحمر', 'Navy Red', '#4b3352', 'GY-NVY-1', false),
  ('navy-red', 'GY-NVY-RED-2', '2', 'كحلي أحمر', 'Navy Red', '#4b3352', 'GY-NVY-2', false),
  ('navy-red', 'GY-NVY-RED-3', '3', 'كحلي أحمر', 'Navy Red', '#4b3352', 'GY-NVY-3', false),
  ('navy-red', 'GY-NVY-RED-4', '4', 'كحلي أحمر', 'Navy Red', '#4b3352', 'GY-NVY-4', false)
) as v(slug, sku, size, colour_ar, colour_en, colour_hex, stock_group, is_stock_owner)
  on v.slug = p.slug
on conflict (sku) do nothing;

-- ---------------------------------------------------------------------------
-- Channel mappings (product-level identifiers only; seller SKUs still blank)
-- ---------------------------------------------------------------------------

insert into public.variant_channels (variant_id, channel_code, external_id, url)
select v.id, 'amazon', m.asin, m.url
from public.variants v
join public.products p on p.id = v.product_id
join (values
  ('orange', 'B0BP8FFY5Z', 'https://www.amazon.eg/-/en/dp/B0BP8FFY5Z/'),
  ('red',    'B0BPJKCCN8', 'https://www.amazon.eg/-/en/dp/B0BPJKCCN8/'),
  ('navy',   'B0BPJPKR2T', 'https://www.amazon.eg/-/en/dp/B0BPJPKR2T/')
) as m(slug, asin, url) on m.slug = p.slug
where v.is_stock_owner
on conflict (variant_id, channel_code) do nothing;

insert into public.variant_channels (variant_id, channel_code, external_id, url)
select v.id, 'noon', m.code, m.url
from public.variants v
join public.products p on p.id = v.product_id
join (values
  ('orange', 'ZE19A32E179C3F92B2891Z', 'https://www.noon.com/egypt-en/children-s-jacket-with-a-hood/ZE19A32E179C3F92B2891Z/p/'),
  ('red',    'ZF797474323DC1DD58E7EZ', 'https://www.noon.com/egypt-en/children-s-jacket-with-a-hood/ZF797474323DC1DD58E7EZ/p/'),
  ('pink',   'ZDAC5E1A01F82F0C0202BZ', 'https://www.noon.com/egypt-en/children-s-jacket-with-a-hood/ZDAC5E1A01F82F0C0202BZ/p/'),
  ('navy',   'Z7720AE02392048BCA2BDZ', 'https://www.noon.com/egypt-en/children-s-jacket-with-a-hood/Z7720AE02392048BCA2BDZ/p/')
) as m(slug, code, url) on m.slug = p.slug
where v.is_stock_owner
on conflict (variant_id, channel_code) do nothing;

-- Pink has no Amazon listing. Navy-red reuses the navy listing and therefore
-- has no mappings of its own.