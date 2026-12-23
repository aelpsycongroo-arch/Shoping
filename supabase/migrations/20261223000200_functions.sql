-- Every function pins search_path. Business errors are raised as short codes (the message),
-- which the app maps to localised text (error.<code>).

-- ---------------------------------------------------------------- roles
create function app.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin');
$$;
create function app.is_support() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role in ('admin','support'));
$$;
create function app.is_agent() returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_admin() or exists (
    select 1 from public.purchasing_agents where user_id = (select auth.uid()) and is_active);
$$;
create function app.is_service() returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.role()) = 'service_role', false);
$$;
-- What the UI may show the current user. Authorisation itself is enforced per function / policy.
create function public.my_roles() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('admin', app.is_admin(), 'support', app.is_support(), 'agent', app.is_agent());
$$;

create function app.setting(p_key text, p_default jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.admin_settings where key = p_key), p_default);
$$;

-- ---------------------------------------------------------------- generic triggers
create function app.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['cargo_companies','cargo_rates','profiles','platform_fees','admin_settings','orders',
    'payments','purchase_attempts','shipments','support_tickets'] loop
    execute format('create trigger touch before update on public.%I for each row execute function app.touch()', t);
  end loop;
end $$;

create function app.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare b jsonb; a jsonb; r jsonb;
begin
  if tg_op <> 'INSERT' then b := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then a := to_jsonb(new); end if;
  if a = b then return null; end if;
  r := coalesce(a, b);
  insert into public.audit_logs (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), lower(tg_op), tg_table_name,
    coalesce(r->>'id', r->>'key', r->>'user_id'), b, a);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['cargo_companies','cargo_rates','exchange_rates','platform_fees','admin_settings',
    'user_roles','purchasing_agents','marketplaces','orders','payments','refunds','purchase_confirmations','purchase_attempts'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function app.audit()', t);
  end loop;
end $$;

create function app.on_user_created() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_locale text := new.raw_user_meta_data->>'locale';
begin
  insert into public.profiles (id, full_name, locale)
  values (new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), 120),
    case when v_locale in ('mn','en','zh') then v_locale else 'mn' end);
  insert into public.shopping_carts (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.on_user_created();

-- Never lock everyone out of administration.
create function app.keep_one_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' then
    perform pg_advisory_xact_lock(hashtext('user_roles.admin'));
    if (select count(*) from public.user_roles where role = 'admin') = 0 then raise exception 'last_admin'; end if;
  end if;
  return null;
end $$;
create trigger keep_one_admin after delete or update on public.user_roles for each row execute function app.keep_one_admin();

-- ---------------------------------------------------------------- rate limiting (fixed window)
create function public.consume_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds); v_hits int;
begin
  insert into public.rate_limits as r (key, window_start) values (p_key, v_start)
  on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into v_hits;
  if v_hits = 1 then delete from public.rate_limits where window_start < now() - interval '2 days'; end if;
  return v_hits <= p_limit;
end $$;

-- ---------------------------------------------------------------- catalogue
-- A verified price only counts while it is fresh.
create function app.effective_status(p public.marketplace_products) returns public.purchase_status
language sql stable security definer set search_path = '' as $$
  select case
    when p.purchase_status <> 'ready' then p.purchase_status
    when p.price_verified_at < now() - make_interval(hours => (app.setting('price_max_age_hours','72')#>>'{}')::int)
      then 'needs_price_verification'
    else 'ready' end;
$$;
-- PostgREST computed column: select=*,effective_status
create function public.effective_status(p public.marketplace_products) returns public.purchase_status
language sql stable security definer set search_path = '' as $$ select app.effective_status(p) $$;

-- Upsert a normalised product. verified = a person or trusted provider confirmed price and availability just now.
create function app.upsert_product(p jsonb, p_verified boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_seller uuid; v_old public.marketplace_products; v_status public.purchase_status; v_verified timestamptz;
  v_price numeric := (p->>'price_cny')::numeric; v_variants_changed boolean := false;
begin
  if p->'seller'->>'external_id' is not null then
    insert into public.product_sellers as s (marketplace_id, external_id, name, rating, rating_scale)
    values (p->>'marketplace_id', p->'seller'->>'external_id', p->'seller'->>'name',
      (p->'seller'->>'rating')::numeric, (p->'seller'->>'rating_scale')::numeric)
    on conflict (marketplace_id, external_id) do update set
      name = coalesce(excluded.name, s.name), rating = coalesce(excluded.rating, s.rating),
      rating_scale = coalesce(excluded.rating_scale, s.rating_scale), updated_at = now()
    returning id into v_seller;
  end if;

  select * into v_old from public.marketplace_products
    where marketplace_id = p->>'marketplace_id' and external_id = p->>'external_id' for update;

  if v_old.id is not null and jsonb_typeof(p->'variants') = 'array' then
    select exists (
      select 1 from jsonb_array_elements(p->'variants') x join public.product_variants v
        on v.product_id = v_old.id and v.external_id = x->>'external_id'
      where v.price_cny is distinct from (x->>'price_cny')::numeric) into v_variants_changed;
  end if;

  if coalesce((p->>'available')::boolean, true) = false then v_status := 'unavailable';
  elsif p_verified then
    if v_price is null then raise exception 'price_required'; end if;
    v_status := 'ready'; v_verified := now();
  elsif v_old.purchase_status = 'ready' and v_old.price_cny = v_price and not v_variants_changed then
    v_status := 'ready'; v_verified := v_old.price_verified_at;  -- unchanged: keep earlier verification
  else v_status := 'needs_price_verification'; end if;

  insert into public.marketplace_products as m (marketplace_id, external_id, url, title_original, title_mn, title_en, images,
    price_cny, specs, seller_id, rating, purchase_count, purchase_count_label, review_count, min_order_quantity,
    domestic_shipping_cny, weight_kg, category_id, purchase_status, reviews_status, source, price_verified_at)
  values (p->>'marketplace_id', p->>'external_id', p->>'url', p->>'title_original', p->>'title_mn', p->>'title_en',
    coalesce((select array_agg(value) from jsonb_array_elements_text(coalesce(nullif(p->'images','null'),'[]'))), '{}'),
    v_price, coalesce(nullif(p->'specs','null'),'[]'), v_seller, (p->>'rating')::numeric, (p->>'purchase_count')::int,
    p->>'purchase_count_label', (p->>'review_count')::int, coalesce((p->>'min_order_quantity')::int, 1),
    (p->>'domestic_shipping_cny')::numeric, (p->>'weight_kg')::numeric, p->>'category_id', v_status,
    coalesce((p->>'reviews_status')::public.reviews_status, 'unavailable'), p->>'source', v_verified)
  on conflict (marketplace_id, external_id) do update set
    url = excluded.url,
    title_original = coalesce(excluded.title_original, m.title_original),
    title_mn = coalesce(excluded.title_mn, m.title_mn),
    title_en = coalesce(excluded.title_en, m.title_en),
    images = case when cardinality(excluded.images) > 0 then excluded.images else m.images end,
    price_cny = coalesce(excluded.price_cny, m.price_cny),
    specs = case when jsonb_array_length(excluded.specs) > 0 then excluded.specs else m.specs end,
    seller_id = coalesce(excluded.seller_id, m.seller_id),
    rating = coalesce(excluded.rating, m.rating),
    purchase_count = coalesce(excluded.purchase_count, m.purchase_count),
    purchase_count_label = coalesce(excluded.purchase_count_label, m.purchase_count_label),
    review_count = coalesce(excluded.review_count, m.review_count),
    min_order_quantity = case when p ? 'min_order_quantity' then excluded.min_order_quantity else m.min_order_quantity end,
    domestic_shipping_cny = coalesce(excluded.domestic_shipping_cny, m.domestic_shipping_cny),
    weight_kg = coalesce(excluded.weight_kg, m.weight_kg),
    category_id = coalesce(excluded.category_id, m.category_id),
    data_status = 'retrieved', purchase_status = excluded.purchase_status,
    reviews_status = case when excluded.reviews_status = 'unavailable' then m.reviews_status else excluded.reviews_status end,
    source = excluded.source, price_verified_at = excluded.price_verified_at, last_fetched_at = now()
  returning id into v_id;

  if jsonb_typeof(p->'variants') = 'array' then
    update public.product_variants set is_active = false where product_id = v_id;
    insert into public.product_variants as v (product_id, external_id, name, price_cny, stock, image_url)
    select v_id, x->>'external_id', x->>'name', (x->>'price_cny')::numeric, (x->>'stock')::int, x->>'image_url'
      from jsonb_array_elements(p->'variants') x
    on conflict (product_id, external_id) do update set name = excluded.name, price_cny = excluded.price_cny,
      stock = excluded.stock, image_url = excluded.image_url, is_active = true;
  end if;

  if jsonb_typeof(p->'reviews') = 'array' then
    insert into public.product_reviews (product_id, external_id, rating, body, photos, reviewed_at, source)
    select v_id, x->>'external_id', (x->>'rating')::numeric, x->>'body',
      coalesce((select array_agg(value) from jsonb_array_elements_text(coalesce(nullif(x->'photos','null'),'[]'))), '{}'),
      (x->>'reviewed_at')::timestamptz, p->>'source'
    from jsonb_array_elements(p->'reviews') x where length(trim(x->>'body')) > 0
    on conflict (product_id, external_id) do nothing;
  end if;
  return v_id;
end $$;

-- Provider data (server only).
create function public.ingest_product(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  return app.upsert_product(p, coalesce((p->>'price_is_live')::boolean, false)
    and coalesce((select trust_provider_price from public.marketplaces where id = p->>'marketplace_id'), false));
end $$;

-- Agent confirms price / availability after looking at the original listing.
create function public.agent_save_product(p jsonb, p_request_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_req public.sourcing_requests;
begin
  if not app.is_agent() then raise exception 'forbidden'; end if;
  v_id := app.upsert_product(p || jsonb_build_object('source','agent'), true);
  if p_request_id is not null then
    update public.sourcing_requests set status = 'quoted', product_id = v_id, agent_note = p->>'agent_note',
      handled_by = auth.uid(), handled_at = now()
    where id = p_request_id and status = 'open' returning * into v_req;
    if v_req.id is null then raise exception 'request_closed'; end if;
    insert into public.notifications (user_id, kind, data)
    values (v_req.user_id, 'request_quoted', jsonb_build_object('request_id', v_req.id, 'product_id', v_id));
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, after)
  values (auth.uid(), 'verify', 'marketplace_products', v_id::text, p);
  return v_id;
end $$;

create function public.agent_decline_request(p_request_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_req public.sourcing_requests;
begin
  if not app.is_agent() then raise exception 'forbidden'; end if;
  if length(trim(coalesce(p_note,''))) = 0 then raise exception 'reason_required'; end if;
  update public.sourcing_requests set status = 'declined', agent_note = p_note, handled_by = auth.uid(), handled_at = now()
  where id = p_request_id and status = 'open' returning * into v_req;
  if v_req.id is null then raise exception 'request_closed'; end if;
  if v_req.product_id is not null then
    update public.marketplace_products set purchase_status = 'unavailable' where id = v_req.product_id;
  end if;
  insert into public.notifications (user_id, kind, data)
  values (v_req.user_id, 'request_declined', jsonb_build_object('request_id', v_req.id));
end $$;

create function public.search_catalogue(p_terms text[], p_marketplaces text[] default null, p_category text default null, p_limit int default 24)
returns setof public.marketplace_products language sql stable set search_path = '' as $$
  select m.* from public.marketplace_products m
  where m.data_status = 'retrieved'
    and (p_marketplaces is null or m.marketplace_id = any (p_marketplaces))
    and (p_category is null or m.category_id = p_category)
    and (coalesce(cardinality(p_terms), 0) = 0 or exists (
      select 1 from unnest(p_terms) t where length(trim(t)) > 1 and
        (coalesce(m.title_original,'') || ' ' || coalesce(m.title_mn,'') || ' ' || coalesce(m.title_en,''))
          ilike '%' || replace(replace(replace(trim(t), '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by (m.purchase_status = 'ready') desc, m.last_fetched_at desc
  limit least(p_limit, 60);
$$;

-- Aggregated over all users without exposing who did what.
create function public.trending_products(p_limit int default 12) returns setof public.marketplace_products
language sql stable security definer set search_path = '' as $$
  select m.* from public.marketplace_products m join (
    select product_id, sum(w) score from (
      select product_id, 1 w from public.product_views where viewed_at > now() - interval '14 days'
      union all select product_id, 3 from public.saved_products where created_at > now() - interval '30 days'
      union all select i.product_id, 8 from public.order_items i join public.orders o on o.id = i.order_id
        where o.created_at > now() - interval '30 days' and o.status <> 'cancelled'
    ) s where product_id is not null group by product_id
  ) t on t.product_id = m.id
  where m.purchase_status <> 'unavailable' order by t.score desc, m.id limit least(p_limit, 24);
$$;

create function public.recommended_products(p_limit int default 12) returns setof public.marketplace_products
language sql stable security definer set search_path = '' as $$
  select m.* from public.marketplace_products m
  where m.purchase_status <> 'unavailable'
    and m.category_id in (select p.category_id from public.product_views v join public.marketplace_products p on p.id = v.product_id
      where v.user_id = auth.uid())
    and not exists (select 1 from public.product_views v where v.user_id = auth.uid() and v.product_id = m.id)
  order by m.rating desc nulls last, m.purchase_count desc nulls last, m.id limit least(p_limit, 24);
$$;

-- ---------------------------------------------------------------- quoting: single source of truth for prices
create function app.compute_quote(p_user uuid, p_item_ids uuid[], p_rate_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_rate numeric; v_rate_at timestamptz; v_lines jsonb; v_problems jsonb := '[]'; v_items_cny numeric; v_ship_cny numeric; v_ship_unknown boolean;
  v_items_mnt numeric; v_ship_mnt numeric; v_fees jsonb; v_fees_total numeric; v_weight numeric; v_weight_unknown boolean;
  v_cargo public.cargo_rates; v_company public.cargo_companies; v_cargo_mnt numeric; v_prepaid boolean; v_total numeric; v_payable numeric; v_count int;
begin
  select rate, effective_at into v_rate, v_rate_at from public.exchange_rates
    where base = 'CNY' and quote = 'MNT' and effective_at <= now() order by effective_at desc, id limit 1;
  if v_rate is null then raise exception 'no_exchange_rate'; end if;

  if p_rate_id is not null then
    select * into v_cargo from public.cargo_rates where id = p_rate_id and is_active;
    select * into v_company from public.cargo_companies where id = v_cargo.company_id and is_active;
    if v_company.id is null then raise exception 'cargo_unavailable'; end if;
  end if;

  with l as (
    select ci.id item_id, ci.quantity, p, v,
      coalesce(v.price_cny, p.price_cny) unit,
      case
        when p.data_status = 'unavailable' or app.effective_status(p) = 'unavailable' then 'product_unavailable'
        when app.effective_status(p) <> 'ready' then 'needs_price_verification'
        when ci.variant_id is null and exists (select 1 from public.product_variants x where x.product_id = p.id and x.is_active) then 'variant_required'
        when ci.variant_id is not null and not v.is_active then 'product_unavailable'
        when v.stock is not null and v.stock < ci.quantity then 'out_of_stock'
        when ci.quantity < p.min_order_quantity then 'below_min_quantity'
        when v_company.id is not null and cardinality(v_company.supported_category_ids) > 0
          and (p.category_id is null or not p.category_id = any (v_company.supported_category_ids)) then 'cargo_unsupported'
      end problem
    from public.cart_items ci
      join public.shopping_carts c on c.id = ci.cart_id and c.user_id = p_user
      join public.marketplace_products p on p.id = ci.product_id
      left join public.product_variants v on v.id = ci.variant_id
    where ci.id = any (p_item_ids)
  )
  select count(*), jsonb_agg(jsonb_build_object('item_id', item_id, 'quantity', quantity, 'unit_price_cny', unit,
      'line_mnt', ceil(unit * quantity * v_rate), 'problem', problem) order by item_id),
    coalesce(jsonb_agg(jsonb_build_object('item_id', item_id, 'code', problem)) filter (where problem is not null), '[]'),
    coalesce(sum(unit * quantity), 0), coalesce(sum((p).domestic_shipping_cny), 0), bool_or((p).domestic_shipping_cny is null),
    sum((p).weight_kg * quantity), bool_or((p).weight_kg is null)
  into v_count, v_lines, v_problems, v_items_cny, v_ship_cny, v_ship_unknown, v_weight, v_weight_unknown from l;

  if v_count = 0 or v_count <> cardinality(p_item_ids) then raise exception 'cart_changed'; end if;

  v_items_mnt := ceil(v_items_cny * v_rate);
  v_ship_mnt := ceil(v_ship_cny * v_rate);
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name_mn', name_mn, 'name_en', name_en, 'name_zh', name_zh, 'amount_mnt', amt) order by code), '[]'),
    coalesce(sum(amt), 0) into v_fees, v_fees_total
  from (select *, greatest(ceil(case kind when 'percent' then v_items_mnt * value / 100 else value end), min_mnt) amt
    from public.platform_fees where is_active) f;

  if v_company.id is not null and not v_weight_unknown then
    v_cargo_mnt := ceil(greatest(v_weight, v_cargo.min_weight_kg) * v_cargo.price_per_kg_mnt);
  end if;
  v_prepaid := (app.setting('cargo_prepaid','false')#>>'{}')::boolean;
  v_total := v_items_mnt + v_ship_mnt + v_fees_total + coalesce(v_cargo_mnt, 0);
  v_payable := v_total - case when v_prepaid then 0 else coalesce(v_cargo_mnt, 0) end;

  return jsonb_build_object('exchange_rate', v_rate, 'exchange_rate_at', v_rate_at, 'lines', v_lines, 'problems', v_problems,
    'items_total_cny', v_items_cny, 'items_total_mnt', v_items_mnt, 'domestic_shipping_mnt', v_ship_mnt,
    'domestic_shipping_unknown', v_ship_unknown, 'fees', v_fees, 'fees_total_mnt', v_fees_total,
    'estimated_weight_kg', case when v_weight_unknown then null else v_weight end,
    'cargo_estimate_mnt', v_cargo_mnt, 'cargo_prepaid', v_prepaid and v_cargo_mnt is not null,
    'total_estimate_mnt', v_total, 'payable_now_mnt', v_payable);
end $$;

create function public.quote_cart(p_item_ids uuid[], p_cargo_rate_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.compute_quote(auth.uid(), p_item_ids, p_cargo_rate_id);
$$;

-- ---------------------------------------------------------------- order lifecycle
-- Invariants hold no matter which role performs the update.
create function app.guard_order_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'payment_received' and not exists (
    select 1 from public.payments where order_id = new.id and status = 'paid') then raise exception 'payment_not_verified'; end if;
  if new.status = 'purchased' and exists (
    select 1 from public.order_items i where i.order_id = new.id and not exists (
      select 1 from public.purchase_confirmations c where c.order_item_id = i.id)) then raise exception 'purchase_not_confirmed'; end if;
  return new;
end $$;
create trigger guard_status before update of status on public.orders for each row execute function app.guard_order_status();

create function app.log_order_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid(), nullif(current_setting('app.note', true), ''));
  if new.status not in ('draft','payment_received') then
    insert into public.notifications (user_id, kind, data) values (new.user_id, 'order_status',
      jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'status', new.status));
  end if;
  return null;
end $$;
create trigger log_status after insert or update of status on public.orders for each row execute function app.log_order_status();

create function app.set_order_status(p_order uuid, p_to public.order_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.note', coalesce(p_note, ''), true);
  update public.orders set status = p_to where id = p_order;
  perform set_config('app.note', '', true);
end $$;

create function public.place_order(p_item_ids uuid[], p_cargo_rate_id uuid, p_address_id uuid,
  p_expected_payable numeric, p_idempotency_key uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid; q jsonb; v_addr public.user_addresses; v_rate public.cargo_rates; v_co public.cargo_companies;
begin
  if v_uid is null then raise exception 'forbidden'; end if;
  -- Serialise per user: a double-click or retry finds the first order instead of making a second.
  perform pg_advisory_xact_lock(hashtextextended('place_order:' || v_uid, 0));
  select id into v_id from public.orders where user_id = v_uid and idempotency_key = p_idempotency_key;
  if v_id is not null then return v_id; end if;

  if p_cargo_rate_id is null then raise exception 'cargo_required'; end if;
  select * into v_addr from public.user_addresses where id = p_address_id and user_id = v_uid;
  if v_addr.id is null then raise exception 'address_required'; end if;
  -- Lock products so a concurrent price change cannot slip between quote and snapshot.
  perform 1 from public.marketplace_products p join public.cart_items ci on ci.product_id = p.id
    where ci.id = any (p_item_ids) order by p.id for share of p;

  q := app.compute_quote(v_uid, p_item_ids, p_cargo_rate_id);
  if jsonb_array_length(q->'problems') > 0 then raise exception '%', q->'problems'->0->>'code'; end if;
  if (q->>'payable_now_mnt')::numeric <> p_expected_payable then raise exception 'quote_changed'; end if;

  select * into v_rate from public.cargo_rates where id = p_cargo_rate_id;
  select * into v_co from public.cargo_companies where id = v_rate.company_id;

  insert into public.orders (order_number, user_id, cargo_company_id, cargo_rate_id, cargo_snapshot, exchange_rate,
    items_total_cny, items_total_mnt, domestic_shipping_mnt, fees, fees_total_mnt, cargo_estimate_mnt, estimated_weight_kg,
    total_estimate_mnt, payable_now_mnt, customer_note, idempotency_key)
  values ('SH' || to_char(now() at time zone 'Asia/Ulaanbaatar', 'YYMM') || nextval('public.order_number_seq'), v_uid, v_co.id, v_rate.id,
    jsonb_build_object('company', v_co.name, 'method', v_rate.method, 'price_per_kg_mnt', v_rate.price_per_kg_mnt,
      'days_min', v_rate.days_min, 'days_max', v_rate.days_max, 'prepaid', q->'cargo_prepaid'),
    (q->>'exchange_rate')::numeric, (q->>'items_total_cny')::numeric, (q->>'items_total_mnt')::numeric,
    (q->>'domestic_shipping_mnt')::numeric, q->'fees', (q->>'fees_total_mnt')::numeric, (q->>'cargo_estimate_mnt')::numeric,
    (q->>'estimated_weight_kg')::numeric, (q->>'total_estimate_mnt')::numeric, (q->>'payable_now_mnt')::numeric,
    nullif(left(trim(p_note), 1000), ''), p_idempotency_key)
  returning id into v_id;

  insert into public.order_delivery_details values (v_id, v_addr.recipient, v_addr.phone, v_addr.city, v_addr.district, v_addr.detail);
  insert into public.order_items (order_id, product_id, variant_id, marketplace_id, product_url, title, title_original,
    variant_name, variant_external_id, image_url, unit_price_cny, quantity, weight_kg)
  select v_id, p.id, v.id, p.marketplace_id, p.url, coalesce(p.title_mn, p.title_en, p.title_original, p.url), p.title_original,
    v.name, v.external_id, coalesce(v.image_url, p.images[1]), coalesce(v.price_cny, p.price_cny), ci.quantity, p.weight_kg
  from public.cart_items ci join public.marketplace_products p on p.id = ci.product_id
    left join public.product_variants v on v.id = ci.variant_id where ci.id = any (p_item_ids);
  insert into public.shipments (order_id, cargo_company_id) values (v_id, v_co.id);
  delete from public.cart_items where id = any (p_item_ids);
  update public.profiles set preferred_cargo_rate_id = p_cargo_rate_id where id = v_uid;
  perform app.set_order_status(v_id, 'awaiting_payment');
  return v_id;
end $$;

create function app.request_refund(p_payment public.payments, p_amount numeric, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_used numeric; v_id uuid;
begin
  select coalesce(sum(amount_mnt), 0) into v_used from public.refunds where payment_id = p_payment.id and status <> 'rejected';
  if p_amount <= 0 or v_used + p_amount > p_payment.amount_mnt then raise exception 'refund_too_large'; end if;
  insert into public.refunds (payment_id, order_id, amount_mnt, reason, requested_by)
  values (p_payment.id, p_payment.order_id, p_amount, p_reason, auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- Customers may cancel only before paying. Staff cancellation of a paid order queues the refund.
create function public.cancel_order(p_order_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; pay public.payments; v_left numeric;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null or not (o.user_id = auth.uid() or app.is_admin()) then raise exception 'not_found'; end if;
  if o.status = 'cancelled' then return; end if;
  if app.is_admin() and o.status in ('awaiting_payment','payment_received','awaiting_purchasing','purchasing','purchased','seller_preparing') then null;
  elsif o.status = 'awaiting_payment' then null;
  else raise exception 'cannot_cancel'; end if;
  if exists (select 1 from public.purchase_attempts a join public.order_items i on i.id = a.order_item_id
    where i.order_id = o.id and a.status in ('submitting','submitted','unknown')) then raise exception 'purchase_in_progress'; end if;
  update public.payments set status = 'cancelled' where order_id = o.id and status = 'pending';
  for pay in select * from public.payments where order_id = o.id and status = 'paid' loop
    select pay.amount_mnt - coalesce(sum(amount_mnt), 0) into v_left from public.refunds where payment_id = pay.id and status <> 'rejected';
    if v_left > 0 then perform app.request_refund(pay, v_left, coalesce(nullif(trim(p_reason),''), 'order cancelled')); end if;
  end loop;
  perform app.set_order_status(o.id, 'cancelled', p_reason);
end $$;

create function public.transition_order(p_order_id uuid, p_to public.order_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_actor text;
begin
  if not app.is_agent() then raise exception 'forbidden'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'not_found'; end if;
  if not app.is_admin() and o.assigned_agent_id is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if o.status = p_to then return; end if;
  select actor into v_actor from public.order_transitions where from_status = o.status and to_status = p_to;
  if v_actor is null then raise exception 'invalid_transition'; end if;
  if v_actor = 'admin' and not app.is_admin() then raise exception 'forbidden'; end if;
  perform app.set_order_status(o.id, p_to, p_note);
end $$;

-- ---------------------------------------------------------------- payments
create function public.create_payment(p_order_id uuid, p_provider text) returns public.payments
language plpgsql security definer set search_path = '' as $$
declare o public.orders; pay public.payments;
begin
  select * into o from public.orders where id = p_order_id and user_id = auth.uid() for update;
  if o.id is null then raise exception 'not_found'; end if;
  if o.status <> 'awaiting_payment' then raise exception 'not_payable'; end if;
  select * into pay from public.payments where order_id = o.id and provider = p_provider and status = 'pending';
  if pay.id is null then
    insert into public.payments (order_id, user_id, provider, amount_mnt, reference)
    values (o.id, o.user_id, p_provider, o.payable_now_mnt,
      o.order_number || '-' || (select count(*) + 1 from public.payments where order_id = o.id))
    returning * into pay;
  end if;
  return pay;
end $$;

-- Only reached after the server has verified the money with the provider, or staff checked the bank statement.
create function app.settle_payment(p_payment_id uuid, p_provider_payment_id text, p_amount numeric, p_payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare pay public.payments; o public.orders; v_order uuid;
begin
  -- Lock order before payment, the same order create_payment / cancel_order use.
  select order_id into v_order from public.payments where id = p_payment_id;
  if v_order is null then raise exception 'not_found'; end if;
  select * into o from public.orders where id = v_order for update;
  select * into pay from public.payments where id = p_payment_id for update;
  if pay.status in ('paid','refunded') then return 'already_paid'; end if;
  insert into public.payment_events (payment_id, kind, payload) values (pay.id, 'verified',
    p_payload || jsonb_build_object('amount', p_amount, 'provider_payment_id', p_provider_payment_id));
  if p_amount < pay.amount_mnt then return 'amount_mismatch'; end if;
  update public.payments set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment_id where id = pay.id returning * into pay;
  if o.status = 'awaiting_payment' then
    perform app.set_order_status(o.id, 'payment_received');
    perform app.set_order_status(o.id, 'awaiting_purchasing');
    update public.payments set status = 'cancelled' where order_id = o.id and status = 'pending';
    return 'paid';
  end if;
  -- Money arrived for an order that was cancelled or already paid: owe it back.
  perform app.request_refund(pay, pay.amount_mnt, 'received while order was ' || o.status);
  return 'refund_due';
end $$;

create function public.confirm_provider_payment(p_payment_id uuid, p_provider_payment_id text, p_amount numeric, p_payload jsonb) returns text
language sql security definer set search_path = '' as $$
  select app.settle_payment(p_payment_id, p_provider_payment_id, p_amount, p_payload);
$$;

create function public.admin_confirm_bank_transfer(p_payment_id uuid, p_bank_reference text, p_amount numeric) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if length(trim(coalesce(p_bank_reference,''))) < 3 then raise exception 'reference_required'; end if;
  if not exists (select 1 from public.payments where id = p_payment_id and provider = 'bank_transfer') then raise exception 'not_found'; end if;
  return app.settle_payment(p_payment_id, trim(p_bank_reference), p_amount, jsonb_build_object('confirmed_by', auth.uid()));
end $$;

create function public.admin_request_refund(p_payment_id uuid, p_amount numeric, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pay public.payments;
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'reason_required'; end if;
  select * into pay from public.payments where id = p_payment_id for update;
  if pay.status is distinct from 'paid' then raise exception 'not_refundable'; end if;
  return app.request_refund(pay, p_amount, p_reason);
end $$;

-- Records that money was actually returned; needs the bank / provider reference.
create function public.admin_complete_refund(p_refund_id uuid, p_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.refunds; pay public.payments; v_done numeric; v_order uuid;
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if length(trim(coalesce(p_reference,''))) < 3 then raise exception 'reference_required'; end if;
  select order_id into v_order from public.refunds where id = p_refund_id;
  if v_order is null then raise exception 'not_found'; end if;
  perform 1 from public.orders where id = v_order for update;
  select * into r from public.refunds where id = p_refund_id for update;
  if r.status <> 'pending' then return; end if;
  update public.refunds set status = 'completed', provider_reference = trim(p_reference), completed_by = auth.uid(), completed_at = now() where id = r.id;
  select * into pay from public.payments where id = r.payment_id for update;
  select sum(amount_mnt) into v_done from public.refunds where payment_id = pay.id and status = 'completed';
  if v_done >= pay.amount_mnt then
    update public.payments set status = 'refunded' where id = pay.id;
    -- Another paid payment means this one was a duplicate; the order carries on.
    if not exists (select 1 from public.payments where order_id = r.order_id and status = 'paid') then
      perform app.set_order_status(r.order_id, 'refunded');
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------- purchasing
create function public.claim_order(p_order_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not exists (select 1 from public.purchasing_agents where user_id = auth.uid() and is_active) then raise exception 'forbidden'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null then raise exception 'not_found'; end if;
  if o.assigned_agent_id = auth.uid() and o.status = 'purchasing' then return; end if;
  if o.status <> 'awaiting_purchasing' or (o.assigned_agent_id is not null and o.assigned_agent_id <> auth.uid()) then raise exception 'already_claimed'; end if;
  update public.orders set assigned_agent_id = auth.uid() where id = o.id;
  perform app.set_order_status(o.id, 'purchasing');
end $$;

create function public.admin_assign_agent(p_order_id uuid, p_agent_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_agent_id is not null and not exists (select 1 from public.purchasing_agents where user_id = p_agent_id and is_active) then raise exception 'not_found'; end if;
  update public.orders set assigned_agent_id = p_agent_id where id = p_order_id;
end $$;

create function app.confirm_purchase(p_item uuid, p_method text, p_agent uuid, p_number text, p_price numeric, p_shipping numeric, p_proof text, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.order_items; o public.orders; c public.purchase_confirmations; v_id uuid;
begin
  select * into i from public.order_items where id = p_item;
  if i.id is null then raise exception 'not_found'; end if;
  select * into o from public.orders where id = i.order_id for update;
  if p_method = 'agent' and not app.is_admin() and o.assigned_agent_id is distinct from p_agent then raise exception 'forbidden'; end if;
  select * into c from public.purchase_confirmations where order_item_id = i.id;
  if c.id is not null then
    if c.marketplace_order_number = trim(p_number) then return c.id; end if;  -- retry of the same submission
    raise exception 'already_purchased';
  end if;
  if o.status <> 'purchasing' then raise exception 'invalid_transition'; end if;
  if p_method = 'agent' and exists (select 1 from public.purchase_attempts where order_item_id = i.id and status in ('submitting','submitted','unknown'))
    then raise exception 'purchase_in_progress'; end if;
  insert into public.purchase_confirmations (order_id, order_item_id, method, agent_id, marketplace_order_number, actual_unit_price_cny, actual_shipping_cny, proof_path, note)
  values (o.id, i.id, p_method, p_agent, trim(p_number), p_price, coalesce(p_shipping, 0), p_proof, nullif(trim(p_note), '')) returning id into v_id;
  update public.order_items set purchased_at = now() where id = i.id;
  if not exists (select 1 from public.order_items where order_id = o.id and purchased_at is null) then
    perform app.set_order_status(o.id, 'purchased');
  end if;
  return v_id;
end $$;

create function public.record_purchase(p_order_item_id uuid, p_marketplace_order_number text, p_actual_unit_price_cny numeric,
  p_actual_shipping_cny numeric, p_proof_path text, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_agent() then raise exception 'forbidden'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'purchase-proofs' and name = p_proof_path) then raise exception 'proof_required'; end if;
  return app.confirm_purchase(p_order_item_id, 'agent', auth.uid(), p_marketplace_order_number, p_actual_unit_price_cny, p_actual_shipping_cny, p_proof_path, p_note);
end $$;

-- Automated purchasing (server only, authorised provider). The unique live-attempt index is what stops double buying.
create function public.begin_purchase_attempt(p_order_item_id uuid, p_provider text, p_actor uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_id uuid;
begin
  select o2.* into o from public.orders o2 join public.order_items i on i.order_id = o2.id where i.id = p_order_item_id for update of o2;
  if o.status is distinct from 'purchasing' then raise exception 'invalid_transition'; end if;
  if exists (select 1 from public.purchase_confirmations where order_item_id = p_order_item_id) then raise exception 'already_purchased'; end if;
  insert into public.purchase_attempts (order_item_id, provider, created_by) values (p_order_item_id, p_provider, p_actor)
    on conflict do nothing returning id into v_id;
  if v_id is null then raise exception 'purchase_in_progress'; end if;
  return v_id;
end $$;

create function public.finish_purchase_attempt(p_attempt_id uuid, p_status text, p_reference text, p_unit_price numeric, p_shipping numeric, p_detail jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.purchase_attempts;
begin
  select * into a from public.purchase_attempts where id = p_attempt_id for update;
  if a.id is null then raise exception 'not_found'; end if;
  if a.status in ('confirmed','failed') then return; end if;
  if p_status = 'confirmed' and (p_reference is null or p_unit_price is null) then raise exception 'purchase_not_confirmed'; end if;
  update public.purchase_attempts set status = p_status, provider_reference = coalesce(p_reference, provider_reference), detail = coalesce(p_detail, '{}') where id = a.id;
  if p_status = 'confirmed' then
    perform app.confirm_purchase(a.order_item_id, 'api', null, p_reference, p_unit_price, p_shipping, null, a.provider);
  end if;
end $$;

-- An admin who checked with the provider that nothing was bought can release a stuck attempt.
create function public.admin_release_attempt(p_attempt_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  update public.purchase_attempts set status = 'failed', detail = detail || jsonb_build_object('released_by', auth.uid())
    where id = p_attempt_id and status in ('submitting','submitted','unknown');
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.update_shipment(p_order_id uuid, p_china_tracking text, p_cargo_tracking text, p_weight numeric, p_cost numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (app.is_admin() or (app.is_agent() and exists (select 1 from public.orders where id = p_order_id and assigned_agent_id = auth.uid())))
    then raise exception 'forbidden'; end if;
  update public.shipments set china_tracking_number = nullif(trim(p_china_tracking), ''), cargo_tracking_number = nullif(trim(p_cargo_tracking), ''),
    actual_weight_kg = p_weight, actual_cargo_cost_mnt = p_cost where order_id = p_order_id;
end $$;

-- ---------------------------------------------------------------- support
create function public.open_ticket(p_subject text, p_body text, p_order_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden'; end if;
  if p_order_id is not null and not exists (select 1 from public.orders where id = p_order_id and user_id = auth.uid()) then raise exception 'not_found'; end if;
  insert into public.support_tickets (user_id, order_id, subject) values (auth.uid(), p_order_id, trim(p_subject)) returning id into v_id;
  insert into public.support_messages (ticket_id, author_id, is_staff, body) values (v_id, auth.uid(), false, trim(p_body));
  return v_id;
end $$;

create function public.reply_ticket(p_ticket_id uuid, p_body text, p_close boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; v_staff boolean;
begin
  select * into t from public.support_tickets where id = p_ticket_id for update;
  v_staff := t.user_id is distinct from auth.uid() and app.is_support();
  if t.id is null or not (t.user_id = auth.uid() or v_staff) then raise exception 'not_found'; end if;
  insert into public.support_messages (ticket_id, author_id, is_staff, body) values (t.id, auth.uid(), v_staff, trim(p_body));
  update public.support_tickets set status = case when p_close then 'closed' when v_staff then 'answered' else 'open' end::public.ticket_status where id = t.id;
  if v_staff then insert into public.notifications (user_id, kind, data) values (t.user_id, 'support_reply', jsonb_build_object('ticket_id', t.id, 'subject', t.subject)); end if;
end $$;

-- ---------------------------------------------------------------- admin reads
create function public.admin_list_users(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, phone text, created_at timestamptz, is_admin boolean, is_support boolean, is_agent boolean, orders bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  return query select u.id, u.email::text, p.full_name, p.phone, u.created_at,
    exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin'),
    exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'support'),
    exists (select 1 from public.purchasing_agents a where a.user_id = u.id and a.is_active),
    (select count(*) from public.orders o where o.user_id = u.id)
  from auth.users u left join public.profiles p on p.id = u.id
  where nullif(trim(p_search), '') is null or strpos(lower(concat_ws(' ', u.email, p.full_name, p.phone)), lower(trim(p_search))) > 0
  order by u.created_at desc limit least(p_limit, 100) offset p_offset;
end $$;

create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'orders_by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.orders group by status) s),
    'paid_30d_mnt', (select coalesce(sum(amount_mnt), 0) from public.payments where status = 'paid' and paid_at > now() - interval '30 days'),
    'pending_transfers', (select count(*) from public.payments where status = 'pending' and provider = 'bank_transfer'),
    'pending_refunds', (select count(*) from public.refunds where status = 'pending'),
    'open_requests', (select count(*) from public.sourcing_requests where status = 'open'),
    'open_tickets', (select count(*) from public.support_tickets where status = 'open'),
    'stuck_attempts', (select count(*) from public.purchase_attempts where status = 'unknown' or (status = 'submitting' and created_at < now() - interval '10 minutes')),
    'users', (select count(*) from public.profiles));
end $$;
