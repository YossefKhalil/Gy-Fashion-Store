-- GY Fashion — Supabase schema (initial)
-- Run once in the Supabase SQL editor on a fresh project.
-- Single-admin PIM + priority-mirror stock + sync queue.
-- No checkout, no cart, no order fulfilment.
-- gen_random_uuid() is built into Postgres 13+, so no extension is required.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.product_status as enum ('draft', 'active', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.channel_code as enum ('noon', 'amazon');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.sync_state as enum ('idle', 'pending', 'syncing', 'synced', 'error', 'disabled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.sync_job_kind as enum ('stock', 'price', 'content', 'panic');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.sync_job_status as enum ('queued', 'running', 'done', 'failed', 'dead');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('new', 'seen', 'fulfilled', 'cancelled');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- The single admin allow-list. The boolean primary key allows exactly one row.
create table if not exists public.admin_users (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  category text,
  status public.product_status not null default 'draft',
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null,
  alt_ar text,
  alt_en text,
  position integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists product_images_position_key
  on public.product_images (product_id, position);
create unique index if not exists product_images_one_primary
  on public.product_images (product_id) where is_primary;

create table if not exists public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  size text not null,
  colour_ar text,
  colour_en text,
  colour_hex text,
  barcode text,
  -- Per-channel listed quantities used when settings.stock_mode = 'manual'.
  noon_qty integer check (noon_qty >= 0),
  amazon_qty integer check (amazon_qty >= 0),
  -- Per-channel price overrides used when settings.auto_price = false.
  noon_price numeric(10, 2) check (noon_price >= 0),
  amazon_price numeric(10, 2) check (amazon_price >= 0),
  price numeric(10, 2) not null check (price >= 0),
  cost numeric(10, 2) check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  safety_stock integer not null default 0 check (safety_stock >= 0),
  is_active boolean not null default true,
  -- Variants that share one physical stock pool (e.g. navy with yellow lining
  -- and navy with red lining) use the same stock_group. Exactly one row in the
  -- group is the stock owner; the others are display options.
  stock_group text,
  is_stock_owner boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Sellable quantity after reservations and the optional buffer.
  available integer generated always as (
    greatest(stock - reserved - safety_stock, 0)
  ) stored
);

create index if not exists variants_product_idx on public.variants (product_id);

-- One stock owner per pool; display options point at the same group.
create unique index if not exists variants_one_stock_owner
  on public.variants ((coalesce(stock_group, sku)))
  where is_stock_owner;

-- ---------------------------------------------------------------------------
-- Channels and mappings
-- ---------------------------------------------------------------------------

create table if not exists public.channels (
  code public.channel_code primary key,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.channels (code, name)
values ('noon', 'noon Egypt'), ('amazon', 'Amazon.eg')
on conflict (code) do nothing;

create table if not exists public.variant_channels (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants (id) on delete cascade,
  channel_code public.channel_code not null references public.channels (code),
  external_sku text,
  parent_sku text,
  external_id text, -- ASIN on Amazon; noon SKU when different from external_sku
  url text,
  sync_state public.sync_state not null default 'idle',
  remote_qty integer,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (variant_id, channel_code)
);

create index if not exists variant_channels_channel_idx
  on public.variant_channels (channel_code, sync_state);

-- ---------------------------------------------------------------------------
-- Inventory and orders (notifications only)
-- ---------------------------------------------------------------------------

create table if not exists public.inventory_ledger (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.variants (id) on delete cascade,
  delta integer not null,
  reason text not null,
  channel_code public.channel_code references public.channels (code),
  reference text,
  actor uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index if not exists inventory_ledger_variant_idx
  on public.inventory_ledger (variant_id, created_at desc);

create table if not exists public.channel_orders (
  id uuid primary key default gen_random_uuid(),
  channel_code public.channel_code not null references public.channels (code),
  external_order_id text not null,
  variant_id uuid references public.variants (id) on delete set null,
  external_sku text,
  quantity integer not null default 1 check (quantity > 0),
  status public.order_status not null default 'new',
  deep_link text,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (channel_code, external_order_id)
);

create index if not exists channel_orders_status_idx
  on public.channel_orders (status, created_at desc);

-- ---------------------------------------------------------------------------
-- Sync queue
-- ---------------------------------------------------------------------------

create table if not exists public.sync_jobs (
  id bigint generated always as identity primary key,
  kind public.sync_job_kind not null,
  variant_id uuid references public.variants (id) on delete cascade,
  channel_code public.channel_code references public.channels (code),
  payload jsonb not null default '{}'::jsonb,
  status public.sync_job_status not null default 'queued',
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  run_after timestamptz not null default now(),
  dedupe_key text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One live job per key; finished jobs keep their history.
create unique index if not exists sync_jobs_live_dedupe
  on public.sync_jobs (dedupe_key)
  where status in ('queued', 'running') and dedupe_key is not null;

create index if not exists sync_jobs_due_idx
  on public.sync_jobs (status, run_after)
  where status = 'queued';

create table if not exists public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  jobs_processed integer not null default 0,
  jobs_failed integer not null default 0,
  summary jsonb not null default '{}'::jsonb
);

create table if not exists public.webhook_events (
  id bigint generated always as identity primary key,
  channel_code public.channel_code not null references public.channels (code),
  event_type text not null,
  external_id text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (channel_code, external_id)
);

-- ---------------------------------------------------------------------------
-- Settings, audit
-- ---------------------------------------------------------------------------

create table if not exists public.settings (
  singleton boolean primary key default true check (singleton),
  priority_channel public.channel_code not null default 'amazon',
  sync_enabled boolean not null default true,
  panic boolean not null default false,
  -- manual = set each channel's quantity by hand (default).
  -- mirror = full quantity on both, last unit to the priority channel.
  -- split  = divide available units evenly, remainder to the priority channel.
  stock_mode text not null default 'manual'
    check (stock_mode in ('manual', 'mirror', 'split')),
  -- true = one price fills both channels (default).
  auto_price boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.settings (singleton)
values (true)
on conflict (singleton) do nothing;

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users (id),
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx
  on public.audit_log (created_at desc);

-- Newsletter signups. Insert-only for the public; readable by the admin.
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text not null default 'site',
  promo_code text not null default 'GY10',
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create unique index if not exists subscribers_email_key
  on public.subscribers (lower(email));

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists variants_touch on public.variants;
create trigger variants_touch before update on public.variants
  for each row execute function public.touch_updated_at();

drop trigger if exists variant_channels_touch on public.variant_channels;
create trigger variant_channels_touch before update on public.variant_channels
  for each row execute function public.touch_updated_at();

drop trigger if exists sync_jobs_touch on public.sync_jobs;
create trigger sync_jobs_touch before update on public.sync_jobs
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Priority mirror
-- ---------------------------------------------------------------------------

create or replace view public.channel_quantities
with (security_invoker = true)
as
select
  v.id as variant_id,
  v.sku,
  v.product_id,
  v.available,
  s.priority_channel,
  case
    when not s.sync_enabled or s.panic then 0
    when s.stock_mode = 'mirror' then
      case
        when v.available >= 2 then v.available
        when v.available = 1 and s.priority_channel = 'noon' then 1
        else 0
      end
    when s.stock_mode = 'split' then
      (v.available / 2)
        + case when v.available % 2 = 1 and s.priority_channel = 'noon' then 1 else 0 end
    else coalesce(v.noon_qty, 0)
  end as noon_qty,
  case
    when not s.sync_enabled or s.panic then 0
    when s.stock_mode = 'mirror' then
      case
        when v.available >= 2 then v.available
        when v.available = 1 and s.priority_channel = 'amazon' then 1
        else 0
      end
    when s.stock_mode = 'split' then
      (v.available / 2)
        + case when v.available % 2 = 1 and s.priority_channel = 'amazon' then 1 else 0 end
    else coalesce(v.amazon_qty, 0)
  end as amazon_qty
from public.variants v
cross join public.settings s
where v.is_active and v.is_stock_owner;

-- Public, per-channel availability per size. No exact counts.
create or replace view public.public_channel_stock
as
select
  v.id as variant_id,
  v.product_id,
  v.size,
  v.colour_ar,
  v.colour_en,
  case
    when cq.noon_qty = 0 then 'sold_out'
    when cq.noon_qty = 1 then 'low_stock'
    else 'in_stock'
  end as noon_status,
  case
    when cq.amazon_qty = 0 then 'sold_out'
    when cq.amazon_qty = 1 then 'low_stock'
    else 'in_stock'
  end as amazon_status
from public.variants v
join public.variants o
  on o.is_stock_owner
 and coalesce(o.stock_group, o.sku) = coalesce(v.stock_group, v.sku)
join public.channel_quantities cq on cq.variant_id = o.id
where v.is_active;

-- Queue stock + price jobs whenever a sellable variant changes.
create or replace function public.enqueue_variant_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.stock is not distinct from old.stock
     and new.reserved is not distinct from old.reserved
     and new.safety_stock is not distinct from old.safety_stock
     and new.price is not distinct from old.price
     and new.noon_qty is not distinct from old.noon_qty
     and new.amazon_qty is not distinct from old.amazon_qty
     and new.noon_price is not distinct from old.noon_price
     and new.amazon_price is not distinct from old.amazon_price
     and new.is_active is not distinct from old.is_active
     and new.stock_group is not distinct from old.stock_group
     and new.is_stock_owner is not distinct from old.is_stock_owner then
    return new;
  end if;

  if not new.is_stock_owner then
    return new;
  end if;

  insert into public.sync_jobs (kind, variant_id, channel_code, dedupe_key)
  select kind, new.id, c.code, kind::text || ':' || new.id::text || ':' || c.code::text
  from (values ('stock'::public.sync_job_kind), ('price'::public.sync_job_kind)) as k(kind)
  cross join public.channels c
  where c.is_active
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists variants_enqueue_sync on public.variants;
create trigger variants_enqueue_sync
  after insert or update of stock, reserved, safety_stock, price,
    noon_qty, amazon_qty, noon_price, amazon_price,
    is_active, stock_group, is_stock_owner
  on public.variants
  for each row execute function public.enqueue_variant_sync();

-- Panic button helper: zero both channels and queue the jobs.
create or replace function public.set_panic(p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorised';
  end if;

  update public.settings set panic = p_on, updated_at = now() where singleton;

  insert into public.sync_jobs (kind, variant_id, channel_code, dedupe_key, payload)
  select 'panic', v.id, c.code, 'panic:' || v.id::text || ':' || c.code::text,
         jsonb_build_object('quantity', 0)
  from public.variants v
  cross join public.channels c
  where v.is_active and v.is_stock_owner and c.is_active
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.variants enable row level security;
alter table public.channels enable row level security;
alter table public.variant_channels enable row level security;
alter table public.inventory_ledger enable row level security;
alter table public.channel_orders enable row level security;
alter table public.sync_jobs enable row level security;
alter table public.sync_runs enable row level security;
alter table public.webhook_events enable row level security;
alter table public.settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.subscribers enable row level security;

-- Admin can read their own allow-list row.
drop policy if exists admin_users_self on public.admin_users;
create policy admin_users_self on public.admin_users
  for select to authenticated
  using (user_id = auth.uid());

-- Full PIM access for the single admin.
do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'product_images', 'variants', 'channels', 'variant_channels',
    'inventory_ledger', 'channel_orders', 'sync_jobs', 'sync_runs',
    'webhook_events', 'settings', 'audit_log', 'subscribers'
  ] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format(
      'create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t
    );
  end loop;
end $$;

-- Public (anon) read: active products and their images only.
drop policy if exists public_active_products on public.products;
create policy public_active_products on public.products
  for select to anon, authenticated
  using (status = 'active');

drop policy if exists public_active_images on public.product_images;
create policy public_active_images on public.product_images
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_id and p.status = 'active'
    )
  );

drop policy if exists public_channels on public.channels;
create policy public_channels on public.channels
  for select to anon, authenticated
  using (is_active);

-- Anyone may subscribe; nobody anonymous may read the list.
drop policy if exists subscribers_public_insert on public.subscribers;
create policy subscribers_public_insert on public.subscribers
  for insert to anon, authenticated
  with check (
    email = lower(email)
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    and length(email) <= 254
  );

-- Column-level grants: the client can only send these two fields.
grant insert (email, source) on public.subscribers to anon, authenticated;

-- Public-safe stock status (never exact counts).
-- Runs as the view owner and exposes only safe columns, so anon never gets
-- access to variants, prices, cost, or exact stock through the API.
create or replace view public.public_stock
as
select
  v.id as variant_id,
  v.product_id,
  v.size,
  v.colour_ar,
  v.colour_en,
  case
    when not s.sync_enabled or s.panic or o.available = 0 then 'sold_out'
    when o.available = 1 then 'low_stock'
    else 'in_stock'
  end as stock_status
from public.variants v
join public.variants o
  on o.is_stock_owner
 and coalesce(o.stock_group, o.sku) = coalesce(v.stock_group, v.sku)
cross join public.settings s
where v.is_active;

grant select on public.channel_quantities to authenticated;
grant select on public.public_stock to anon, authenticated;
grant select on public.public_channel_stock to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Setup notes
-- ---------------------------------------------------------------------------
-- 1. Create the single admin in Authentication → Users (email + strong password).
-- 2. Insert that user's UUID once:
--      insert into public.admin_users (user_id, email)
--      values ('<auth-user-uuid>', '<email>');
-- 3. Never expose the service-role key to the browser. It belongs only in the
--    Cloudflare Worker.
-- 4. Seed real products/variants and their marketplace mappings before enabling
--    sync. Do not invent stock: count it, then enter it.
