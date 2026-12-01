-- GY Fashion — initial Supabase schema
-- Run this in the Supabase SQL editor.
--
-- The public site can keep using local data until the admin is connected.
-- The admin/PIM and sync worker use the tables below.
--
-- After creating your admin user in Supabase Auth, run:
--   insert into public.admin_users (user_id, email)
--   values ('<auth-user-uuid>', '<email>')
--   on conflict (user_id) do nothing;

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Admin access
-- ---------------------------------------------------------------------------

create table if not exists public.admin_users (
	user_id uuid primary key references auth.users (id) on delete cascade,
	email text,
	created_at timestamptz not null default now()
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
-- Catalog
-- ---------------------------------------------------------------------------

create table if not exists public.products (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	name_ar text not null,
	name_en text not null,
	description_ar text not null default '',
	description_en text not null default '',
	category_ar text not null default '',
	category_en text not null default '',
	status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
	featured boolean not null default false,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
	id uuid primary key default gen_random_uuid(),
	product_id uuid not null references public.products (id) on delete cascade,
	url text not null,
	alt_ar text not null default '',
	alt_en text not null default '',
	position integer not null default 0,
	is_primary boolean not null default false,
	created_at timestamptz not null default now()
);

create index if not exists product_images_product_position_idx
	on public.product_images (product_id, position);

create table if not exists public.variants (
	id uuid primary key default gen_random_uuid(),
	product_id uuid not null references public.products (id) on delete cascade,
	sku text not null unique,
	size text not null,
	color text not null default 'Default',
	barcode text,
	price_egp numeric(10, 2) not null check (price_egp >= 0),
	cost_egp numeric(10, 2) check (cost_egp >= 0),
	stock_on_hand integer not null default 0 check (stock_on_hand >= 0),
	stock_reserved integer not null default 0 check (stock_reserved >= 0),
	safety_stock integer not null default 0 check (safety_stock >= 0),
	is_active boolean not null default true,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	unique (product_id, size, color)
);

create index if not exists variants_product_idx on public.variants (product_id);
create index if not exists variants_active_idx on public.variants (is_active) where is_active;

-- ---------------------------------------------------------------------------
-- Marketplace mappings
-- ---------------------------------------------------------------------------

create table if not exists public.channels (
	code text primary key,
	name text not null,
	is_active boolean not null default true
);

insert into public.channels (code, name)
values ('noon', 'noon Egypt'), ('amazon', 'Amazon.eg')
on conflict (code) do nothing;

create table if not exists public.variant_channels (
	id uuid primary key default gen_random_uuid(),
	variant_id uuid not null references public.variants (id) on delete cascade,
	channel_code text not null references public.channels (code),
	external_sku text,
	external_parent_sku text,
	external_id text,
	external_url text,
	is_listed boolean not null default false,
	sync_status text not null default 'pending' check (sync_status in ('pending', 'synced', 'error', 'paused')),
	last_synced_at timestamptz,
	last_error text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	unique (variant_id, channel_code)
);

create index if not exists variant_channels_channel_idx
	on public.variant_channels (channel_code, sync_status);

-- ---------------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------------

create table if not exists public.inventory_ledger (
	id uuid primary key default gen_random_uuid(),
	variant_id uuid not null references public.variants (id) on delete cascade,
	delta integer not null,
	reason text not null,
	channel_code text references public.channels (code),
	reference text,
	note text,
	created_at timestamptz not null default now()
);

create index if not exists inventory_ledger_variant_created_idx
	on public.inventory_ledger (variant_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Marketplace order notifications (not a fulfillment system)
-- ---------------------------------------------------------------------------

create table if not exists public.channel_orders (
	id uuid primary key default gen_random_uuid(),
	channel_code text not null references public.channels (code),
	external_order_id text not null,
	status text not null default 'new',
	total numeric(10, 2),
	currency text not null default 'EGP',
	placed_at timestamptz,
	deep_link text,
	payload jsonb not null default '{}'::jsonb,
	acknowledged_at timestamptz,
	created_at timestamptz not null default now(),
	unique (channel_code, external_order_id)
);

create index if not exists channel_orders_created_idx
	on public.channel_orders (created_at desc);

-- ---------------------------------------------------------------------------
-- Sync queue and audit
-- ---------------------------------------------------------------------------

create table if not exists public.sync_jobs (
	id uuid primary key default gen_random_uuid(),
	channel_code text not null references public.channels (code),
	job_type text not null check (job_type in ('stock', 'price', 'content', 'order_poll')),
	product_id uuid references public.products (id) on delete cascade,
	variant_id uuid references public.variants (id) on delete cascade,
	payload jsonb not null default '{}'::jsonb,
	status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'dead')),
	attempts integer not null default 0,
	max_attempts integer not null default 5,
	run_after timestamptz not null default now(),
	locked_at timestamptz,
	last_error text,
	dedupe_key text unique,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists sync_jobs_ready_idx
	on public.sync_jobs (status, run_after);

create table if not exists public.sync_runs (
	id uuid primary key default gen_random_uuid(),
	channel_code text references public.channels (code),
	job_type text,
	status text not null default 'running' check (status in ('running', 'done', 'error')),
	summary jsonb not null default '{}'::jsonb,
	started_at timestamptz not null default now(),
	finished_at timestamptz
);

create table if not exists public.webhook_events (
	id uuid primary key default gen_random_uuid(),
	channel_code text not null references public.channels (code),
	event_type text not null,
	external_id text,
	payload jsonb not null default '{}'::jsonb,
	processed_at timestamptz,
	error text,
	created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
	id uuid primary key default gen_random_uuid(),
	actor_id uuid references auth.users (id) on delete set null,
	action text not null,
	entity text not null,
	entity_id text,
	before jsonb,
	after jsonb,
	created_at timestamptz not null default now()
);

create index if not exists audit_log_created_idx
	on public.audit_log (created_at desc);

create table if not exists public.settings (
	key text primary key,
	value jsonb not null,
	updated_at timestamptz not null default now()
);

insert into public.settings (key, value)
values
	('mirror_policy', '"priority"'::jsonb),
	('mirror_priority_channel', '"amazon"'::jsonb),
	('sync_enabled', 'true'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Updated_at triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
	new.updated_at = now();
	return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
	before update on public.products
	for each row execute function public.set_updated_at();

drop trigger if exists variants_set_updated_at on public.variants;
create trigger variants_set_updated_at
	before update on public.variants
	for each row execute function public.set_updated_at();

drop trigger if exists variant_channels_set_updated_at on public.variant_channels;
create trigger variant_channels_set_updated_at
	before update on public.variant_channels
	for each row execute function public.set_updated_at();

drop trigger if exists sync_jobs_set_updated_at on public.sync_jobs;
create trigger sync_jobs_set_updated_at
	before update on public.sync_jobs
	for each row execute function public.set_updated_at();

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at
	before update on public.settings
	for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Inventory ledger
-- ---------------------------------------------------------------------------

create or replace function public.log_stock_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	change integer;
begin
	if tg_op = 'INSERT' then
		change := new.stock_on_hand;
		if change <> 0 then
			insert into public.inventory_ledger (variant_id, delta, reason, note)
			values (new.id, change, 'initial', 'Initial stock');
		end if;
		return new;
	end if;

	change := new.stock_on_hand - old.stock_on_hand;
	if change <> 0 then
		insert into public.inventory_ledger (variant_id, delta, reason, note)
		values (new.id, change, 'adjustment', 'stock_on_hand changed');
	end if;

	return new;
end;
$$;

drop trigger if exists variants_log_stock on public.variants;
create trigger variants_log_stock
	after insert or update of stock_on_hand on public.variants
	for each row execute function public.log_stock_change();

-- ---------------------------------------------------------------------------
-- Sync queue triggers
-- ---------------------------------------------------------------------------

create or replace function public.enqueue_variant_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	channel record;
begin
	if tg_op = 'UPDATE'
		and new.stock_on_hand is not distinct from old.stock_on_hand
		and new.price_egp is not distinct from old.price_egp
		and new.is_active is not distinct from old.is_active then
		return new;
	end if;

	for channel in select code from public.channels where is_active loop
		insert into public.sync_jobs (channel_code, job_type, product_id, variant_id, payload, dedupe_key)
		values (
			channel.code,
			'stock',
			new.product_id,
			new.id,
			jsonb_build_object('variant_id', new.id),
			'stock:' || new.id::text || ':' || channel.code
		)
		on conflict (dedupe_key) do update
			set status = 'queued',
				attempts = 0,
				run_after = now(),
				last_error = null,
				updated_at = now();

		insert into public.sync_jobs (channel_code, job_type, product_id, variant_id, payload, dedupe_key)
		values (
			channel.code,
			'price',
			new.product_id,
			new.id,
			jsonb_build_object('variant_id', new.id),
			'price:' || new.id::text || ':' || channel.code
		)
		on conflict (dedupe_key) do update
			set status = 'queued',
				attempts = 0,
				run_after = now(),
				last_error = null,
				updated_at = now();
	end loop;

	return new;
end;
$$;

drop trigger if exists variants_enqueue_sync on public.variants;
create trigger variants_enqueue_sync
	after insert or update of stock_on_hand, price_egp, is_active on public.variants
	for each row execute function public.enqueue_variant_sync();

create or replace function public.enqueue_product_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	channel record;
begin
	if tg_op = 'UPDATE'
		and new.name_ar is not distinct from old.name_ar
		and new.name_en is not distinct from old.name_en
		and new.description_ar is not distinct from old.description_ar
		and new.description_en is not distinct from old.description_en
		and new.category_ar is not distinct from old.category_ar
		and new.category_en is not distinct from old.category_en
		and new.status is not distinct from old.status then
		return new;
	end if;

	for channel in select code from public.channels where is_active loop
		insert into public.sync_jobs (channel_code, job_type, product_id, payload, dedupe_key)
		values (
			channel.code,
			'content',
			new.id,
			jsonb_build_object('product_id', new.id),
			'content:' || new.id::text || ':' || channel.code
		)
		on conflict (dedupe_key) do update
			set status = 'queued',
				attempts = 0,
				run_after = now(),
				last_error = null,
				updated_at = now();
	end loop;

	return new;
end;
$$;

drop trigger if exists products_enqueue_sync on public.products;
create trigger products_enqueue_sync
	after insert or update of name_ar, name_en, description_ar, description_en, category_ar, category_en, status
	for each row execute function public.enqueue_product_sync();

-- ---------------------------------------------------------------------------
-- Public catalog view (safe columns only)
-- ---------------------------------------------------------------------------

create or replace view public.catalog_variants as
select
	v.id as variant_id,
	v.product_id,
	p.slug,
	v.sku,
	v.size,
	v.color,
	v.price_egp,
	case
		when greatest(v.stock_on_hand - v.stock_reserved, 0) = 0 then 'sold_out'
		when greatest(v.stock_on_hand - v.stock_reserved, 0) <= 2 then 'low_stock'
		else 'in_stock'
	end as stock_status
from public.variants v
join public.products p on p.id = v.product_id
where p.status = 'active' and v.is_active = true;

grant select on public.catalog_variants to anon, authenticated;

-- Channel quantities computed by the mirror policy:
--   * 0 available -> 0 everywhere
--   * 1 available -> only the priority channel (Amazon) gets 1
--   * 2+ available -> both channels get the full quantity
-- safety_stock subtracts an optional buffer from both channels.
create or replace view public.channel_stock as
select
	v.id as variant_id,
	v.sku,
	c.code as channel_code,
	case
		when greatest(v.stock_on_hand - v.stock_reserved - v.safety_stock, 0) = 0 then 0
		when greatest(v.stock_on_hand - v.stock_reserved - v.safety_stock, 0) = 1
			and c.code <> 'amazon' then 0
		else greatest(v.stock_on_hand - v.stock_reserved - v.safety_stock, 0)
	end as quantity
from public.variants v
cross join public.channels c
where v.is_active = true and c.is_active = true;

revoke all on public.channel_stock from anon;
grant select on public.channel_stock to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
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
alter table public.audit_log enable row level security;
alter table public.settings enable row level security;

-- Admin: full access to the PIM tables.
do $$
declare
	tbl text;
begin
	foreach tbl in array array[
		'products', 'product_images', 'variants', 'channels', 'variant_channels',
		'inventory_ledger', 'channel_orders', 'sync_jobs', 'sync_runs',
		'webhook_events', 'audit_log', 'settings'
	] loop
		execute format('drop policy if exists "admin_all" on public.%I', tbl);
		execute format(
			'create policy "admin_all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
			tbl
		);
	end loop;
end;
$$;

-- Admin can read their own admin_users row.
drop policy if exists "admin_read_self" on public.admin_users;
create policy "admin_read_self" on public.admin_users
	for select to authenticated
	using (user_id = auth.uid());

-- Public can read active products and their images. Quantities stay private.
drop policy if exists "public_active_products" on public.products;
create policy "public_active_products" on public.products
	for select to anon, authenticated
	using (status = 'active');

drop policy if exists "public_product_images" on public.product_images;
create policy "public_product_images" on public.product_images
	for select to anon, authenticated
	using (
		exists (
			select 1 from public.products p
			where p.id = product_id and p.status = 'active'
		)
	);
