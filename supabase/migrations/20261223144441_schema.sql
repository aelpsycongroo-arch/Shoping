-- Core schema. Money: CNY numeric(12,2); MNT numeric(14,0) (no minor unit in practice).
create schema if not exists app;

create type public.order_status as enum (
  'draft','awaiting_payment','payment_received','awaiting_purchasing','purchasing','purchased',
  'seller_preparing','shipped_to_china_warehouse','arrived_china_warehouse','in_international_transit',
  'arrived_mongolia','ready_for_pickup','delivered','cancelled','refunded'
);
create type public.purchase_status as enum ('ready','needs_price_verification','unavailable');
create type public.data_status as enum ('retrieved','unavailable');
create type public.reviews_status as enum ('retrieved','none','unavailable');
create type public.payment_status as enum ('pending','paid','failed','cancelled','refunded');
create type public.refund_status as enum ('pending','completed','rejected');
create type public.request_status as enum ('open','quoted','declined');
create type public.ticket_status as enum ('open','answered','closed');

-- ---------------------------------------------------------------- reference
create table public.marketplaces (
  id text primary key,
  name text not null,
  name_zh text not null,
  home_url text not null,
  is_enabled boolean not null default true,
  -- When true, prices from the data provider are orderable without an agent re-checking them.
  trust_provider_price boolean not null default false,
  sort int not null default 0
);

create table public.product_categories (
  id text primary key,
  name_mn text not null,
  name_en text not null,
  name_zh text not null,
  sort int not null default 0
);

-- ---------------------------------------------------------------- cargo
create table public.cargo_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  logo_url text,
  phone text,
  email text,
  website text,
  china_warehouse_address text,
  mongolia_address text,
  -- Empty array = accepts every category.
  supported_category_ids text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cargo_rates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.cargo_companies on delete cascade,
  method text not null check (method in ('air','rail','road','sea_rail')),
  price_per_kg_mnt numeric(14,0) not null check (price_per_kg_mnt >= 0),
  min_weight_kg numeric(8,3) not null default 0 check (min_weight_kg >= 0),
  days_min int not null check (days_min >= 0),
  days_max int not null check (days_max >= days_min),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index cargo_rates_company_idx on public.cargo_rates (company_id);

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text check (length(full_name) <= 120),
  phone text check (phone ~ '^[5-9][0-9]{7}$'),
  locale text not null default 'mn' check (locale in ('mn','en','zh')),
  preferred_cargo_rate_id uuid references public.cargo_rates on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_cargo_idx on public.profiles (preferred_cargo_rate_id);

create table public.user_roles (
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('admin','support')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.purchasing_agents (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.user_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  recipient text not null check (length(recipient) between 1 and 120),
  phone text not null check (phone ~ '^[5-9][0-9]{7}$'),
  city text not null check (length(city) between 1 and 80),
  district text not null check (length(district) between 1 and 80),
  detail text not null check (length(detail) between 1 and 400),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index user_addresses_user_idx on public.user_addresses (user_id);
create unique index user_addresses_one_default on public.user_addresses (user_id) where is_default;

-- ---------------------------------------------------------------- catalogue
create table public.product_sellers (
  id uuid primary key default gen_random_uuid(),
  marketplace_id text not null references public.marketplaces,
  external_id text not null,
  name text,
  rating numeric(4,2),              -- on rating_scale; null = not provided by the source
  rating_scale numeric(4,1),
  updated_at timestamptz not null default now(),
  unique (marketplace_id, external_id)
);

create table public.marketplace_products (
  id uuid primary key default gen_random_uuid(),
  marketplace_id text not null references public.marketplaces,
  external_id text not null,
  url text not null check (url ~ '^https://'),
  title_original text,
  title_mn text,
  title_en text,
  images text[] not null default '{}',
  price_cny numeric(12,2) check (price_cny > 0),
  currency text not null default 'CNY' check (currency = 'CNY'),
  specs jsonb not null default '[]',        -- [{name, value}]
  seller_id uuid references public.product_sellers,
  rating numeric(4,2) check (rating between 0 and 5),
  purchase_count int check (purchase_count >= 0),
  purchase_count_label text,                -- verbatim marketplace label, e.g. "10万+"
  review_count int check (review_count >= 0),
  min_order_quantity int not null default 1 check (min_order_quantity >= 1),
  domestic_shipping_cny numeric(12,2) check (domestic_shipping_cny >= 0),
  weight_kg numeric(8,3) check (weight_kg > 0),
  category_id text references public.product_categories,
  data_status public.data_status not null default 'retrieved',
  purchase_status public.purchase_status not null default 'needs_price_verification',
  reviews_status public.reviews_status not null default 'unavailable',
  source text not null,                     -- provider id, or 'agent'
  price_verified_at timestamptz,
  last_fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (marketplace_id, external_id),
  check (purchase_status <> 'ready' or (price_cny is not null and price_verified_at is not null))
);
create index marketplace_products_category_idx on public.marketplace_products (category_id);
create index marketplace_products_seller_idx on public.marketplace_products (seller_id);
create index marketplace_products_fetched_idx on public.marketplace_products (last_fetched_at desc);
create extension if not exists pg_trgm with schema extensions;
create index marketplace_products_title_trgm on public.marketplace_products
  using gin ((coalesce(title_original,'') || ' ' || coalesce(title_mn,'') || ' ' || coalesce(title_en,'')) extensions.gin_trgm_ops);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.marketplace_products on delete cascade,
  external_id text not null,
  name text not null,
  price_cny numeric(12,2) check (price_cny > 0),
  stock int check (stock >= 0),
  image_url text,
  is_active boolean not null default true,
  unique (product_id, external_id)
);

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.marketplace_products on delete cascade,
  external_id text not null,
  rating numeric(3,1) check (rating between 0 and 5),
  body text not null,
  body_mn text,
  photos text[] not null default '{}',
  reviewed_at timestamptz,
  source text not null,
  created_at timestamptz not null default now(),
  unique (product_id, external_id)
);

create table public.product_review_analyses (
  product_id uuid primary key references public.marketplace_products on delete cascade,
  analysis jsonb not null,
  reviews_analysed int not null check (reviews_analysed > 0),
  model text not null,
  created_at timestamptz not null default now()
);

create table public.saved_products (
  user_id uuid not null references auth.users on delete cascade,
  product_id uuid not null references public.marketplace_products on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index saved_products_product_idx on public.saved_products (product_id);

create table public.product_views (
  user_id uuid not null references auth.users on delete cascade,
  product_id uuid not null references public.marketplace_products on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index product_views_product_idx on public.product_views (product_id, viewed_at desc);

create table public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  query text not null check (length(query) <= 2000),
  locale text not null,
  status text not null check (status in ('completed','needs_clarification','no_results','failed')),
  result jsonb not null,
  model text,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);
create index ai_recommendations_user_idx on public.ai_recommendations (user_id, created_at desc);

-- Link/price-check requests handled by a purchasing agent. This is the path that works without any API.
create table public.sourcing_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  marketplace_id text not null references public.marketplaces,
  external_id text,
  url text not null check (url ~ '^https://' and length(url) <= 2000),
  note text check (length(note) <= 1000),
  status public.request_status not null default 'open',
  product_id uuid references public.marketplace_products on delete set null,
  agent_note text check (length(agent_note) <= 1000),
  handled_by uuid references auth.users on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index sourcing_requests_user_idx on public.sourcing_requests (user_id, created_at desc);
create index sourcing_requests_status_idx on public.sourcing_requests (status, created_at);
create index sourcing_requests_product_idx on public.sourcing_requests (product_id);

-- ---------------------------------------------------------------- pricing config
create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base text not null default 'CNY' check (base = 'CNY'),
  quote text not null default 'MNT' check (quote = 'MNT'),
  rate numeric(12,4) not null check (rate > 0),
  source text not null default 'manual',
  created_by uuid references auth.users on delete set null,
  effective_at timestamptz not null default now()
);
create index exchange_rates_latest_idx on public.exchange_rates (base, quote, effective_at desc);

create table public.platform_fees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z_]{2,40}$'),
  name_mn text not null,
  name_en text not null,
  name_zh text not null,
  kind text not null check (kind in ('percent','fixed')),
  value numeric(14,4) not null check (value >= 0),
  min_mnt numeric(14,0) not null default 0 check (min_mnt >= 0),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.admin_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- cart
create table public.shopping_carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.shopping_carts on delete cascade,
  product_id uuid not null references public.marketplace_products on delete cascade,
  variant_id uuid references public.product_variants on delete cascade,
  quantity int not null default 1 check (quantity between 1 and 999),
  created_at timestamptz not null default now(),
  unique nulls not distinct (cart_id, product_id, variant_id)
);
create index cart_items_product_idx on public.cart_items (product_id);
create index cart_items_variant_idx on public.cart_items (variant_id);

-- ---------------------------------------------------------------- orders
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references auth.users on delete restrict,
  status public.order_status not null default 'draft',
  cargo_company_id uuid not null references public.cargo_companies on delete restrict,
  cargo_rate_id uuid references public.cargo_rates on delete set null,
  cargo_snapshot jsonb not null,
  exchange_rate numeric(12,4) not null check (exchange_rate > 0),
  items_total_cny numeric(12,2) not null check (items_total_cny > 0),
  items_total_mnt numeric(14,0) not null,
  domestic_shipping_mnt numeric(14,0) not null default 0,
  fees jsonb not null default '[]',
  fees_total_mnt numeric(14,0) not null default 0,
  cargo_estimate_mnt numeric(14,0),         -- null = weight unknown, settled on arrival
  estimated_weight_kg numeric(10,3),
  total_estimate_mnt numeric(14,0) not null,
  payable_now_mnt numeric(14,0) not null check (payable_now_mnt > 0),
  customer_note text check (length(customer_note) <= 1000),
  assigned_agent_id uuid references public.purchasing_agents on delete set null,
  idempotency_key uuid not null,
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_agent_idx on public.orders (assigned_agent_id);
create index orders_cargo_idx on public.orders (cargo_company_id);
create index orders_cargo_rate_idx on public.orders (cargo_rate_id);

-- Kept apart from orders so purchasing agents never see customer contact details.
create table public.order_delivery_details (
  order_id uuid primary key references public.orders on delete cascade,
  recipient text not null,
  phone text not null,
  city text not null,
  district text not null,
  detail text not null
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  product_id uuid references public.marketplace_products on delete set null,
  variant_id uuid references public.product_variants on delete set null,
  marketplace_id text not null references public.marketplaces,
  product_url text not null,
  title text not null,
  title_original text,
  variant_name text,
  variant_external_id text,
  image_url text,
  unit_price_cny numeric(12,2) not null check (unit_price_cny > 0),
  quantity int not null check (quantity > 0),
  weight_kg numeric(8,3),
  purchased_at timestamptz                  -- set only by record_purchase()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid,
  note text,
  created_at timestamptz not null default clock_timestamp()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

create table public.order_transitions (
  from_status public.order_status not null,
  to_status public.order_status not null,
  actor text not null check (actor in ('agent','admin')),
  primary key (from_status, to_status)
);

-- ---------------------------------------------------------------- payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete restrict,
  user_id uuid not null references auth.users on delete restrict,
  provider text not null check (provider in ('qpay','bank_transfer')),
  status public.payment_status not null default 'pending',
  amount_mnt numeric(14,0) not null check (amount_mnt > 0),
  reference text not null unique,           -- short code the customer / provider quotes back
  provider_invoice_id text,
  provider_payment_id text,
  checkout jsonb,                           -- QR / deeplinks shown to the payer
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
create unique index payments_one_pending on public.payments (order_id, provider) where status = 'pending';
create index payments_user_idx on public.payments (user_id);
create index payments_order_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status, created_at);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments on delete cascade,
  kind text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index payment_events_payment_idx on public.payment_events (payment_id, created_at);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments on delete restrict,
  order_id uuid not null references public.orders on delete restrict,
  amount_mnt numeric(14,0) not null check (amount_mnt > 0),
  reason text not null,
  status public.refund_status not null default 'pending',
  provider_reference text,
  requested_by uuid,
  completed_by uuid,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (status <> 'completed' or provider_reference is not null)
);
create index refunds_payment_idx on public.refunds (payment_id);
create index refunds_order_idx on public.refunds (order_id);

-- ---------------------------------------------------------------- purchasing
-- One live automated attempt per item. 'unknown' (e.g. timeout) blocks retries until a human resolves it.
create table public.purchase_attempts (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items on delete cascade,
  provider text not null,
  status text not null default 'submitting' check (status in ('submitting','submitted','unknown','failed','confirmed')),
  provider_reference text,
  detail jsonb not null default '{}',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index purchase_attempts_one_live on public.purchase_attempts (order_item_id) where status <> 'failed';

create table public.purchase_confirmations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete restrict,
  order_item_id uuid not null unique references public.order_items on delete restrict,
  method text not null check (method in ('agent','api')),
  agent_id uuid references auth.users on delete set null,
  marketplace_order_number text not null check (length(trim(marketplace_order_number)) >= 4),
  actual_unit_price_cny numeric(12,2) not null check (actual_unit_price_cny > 0),
  actual_shipping_cny numeric(12,2) not null default 0 check (actual_shipping_cny >= 0),
  proof_path text,
  note text,
  created_at timestamptz not null default now(),
  check (method <> 'agent' or proof_path is not null)
);
create index purchase_confirmations_order_idx on public.purchase_confirmations (order_id);
create index purchase_confirmations_agent_idx on public.purchase_confirmations (agent_id);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders on delete cascade,
  cargo_company_id uuid not null references public.cargo_companies on delete restrict,
  china_tracking_number text,
  cargo_tracking_number text,
  actual_weight_kg numeric(10,3) check (actual_weight_kg > 0),
  actual_cargo_cost_mnt numeric(14,0) check (actual_cargo_cost_mnt >= 0),
  updated_at timestamptz not null default now()
);
create index shipments_cargo_idx on public.shipments (cargo_company_id);

-- ---------------------------------------------------------------- support, notifications, ops
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  order_id uuid references public.orders on delete set null,
  subject text not null check (length(subject) between 2 and 200),
  status public.ticket_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, updated_at desc);
create index support_tickets_status_idx on public.support_tickets (status, updated_at desc);
create index support_tickets_order_idx on public.support_tickets (order_id);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets on delete cascade,
  author_id uuid references auth.users on delete set null,
  is_staff boolean not null,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('order_status','request_quoted','request_declined','support_reply')),
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
