-- Default deny, then grant exactly what each role needs. Anything that moves money or status goes through functions.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- RLS policies call the role helpers as the querying user.
grant usage on schema app to anon, authenticated, service_role;
grant execute on function app.is_admin(), app.is_support(), app.is_agent() to anon, authenticated, service_role;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- public catalogue
grant select on public.marketplaces, public.product_categories, public.product_sellers, public.marketplace_products,
  public.product_variants, public.product_reviews, public.product_review_analyses, public.cargo_companies, public.cargo_rates,
  public.exchange_rates, public.platform_fees, public.admin_settings to anon, authenticated;
create policy read_all on public.marketplaces for select using (true);
create policy read_all on public.product_categories for select using (true);
create policy read_all on public.product_sellers for select using (true);
create policy read_all on public.marketplace_products for select using (true);
create policy read_all on public.product_variants for select using (true);
create policy read_all on public.product_reviews for select using (true);
create policy read_all on public.product_review_analyses for select using (true);
create policy read_all on public.exchange_rates for select using (true);
create policy read_active on public.platform_fees for select using (is_active or (select app.is_admin()));
create policy read_active on public.cargo_companies for select using (is_active or (select app.is_admin()));
create policy read_active on public.cargo_rates for select using (is_active or (select app.is_admin()));
create policy read_public on public.admin_settings for select using (is_public or (select app.is_admin()));

-- Admin-managed configuration (audited by trigger).
do $$ declare t text; begin
  foreach t in array array['cargo_companies','cargo_rates','platform_fees','admin_settings','user_roles','purchasing_agents'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy admin_insert on public.%I for insert to authenticated with check ((select app.is_admin()))', t);
    execute format('create policy admin_update on public.%I for update to authenticated using ((select app.is_admin())) with check ((select app.is_admin()))', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using ((select app.is_admin()))', t);
  end loop;
end $$;
grant insert on public.exchange_rates to authenticated;      -- append-only history
create policy admin_insert on public.exchange_rates for insert to authenticated with check ((select app.is_admin()) and created_by = (select auth.uid()));
grant update (is_enabled, trust_provider_price, sort) on public.marketplaces to authenticated;
create policy admin_update on public.marketplaces for update to authenticated using ((select app.is_admin())) with check ((select app.is_admin()));
create policy read_own on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select app.is_admin()));
create policy read_own on public.purchasing_agents for select to authenticated using (user_id = (select auth.uid()) or (select app.is_admin()));

-- ---------------------------------------------------------------- own data
grant select on public.profiles to authenticated;
grant update (full_name, phone, locale, preferred_cargo_rate_id) on public.profiles to authenticated;
create policy read_own on public.profiles for select to authenticated using (id = (select auth.uid()) or (select app.is_support()));
create policy update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$ declare t text; begin
  foreach t in array array['user_addresses','saved_products','product_views'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

grant select on public.shopping_carts to authenticated;
create policy own on public.shopping_carts for select to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.cart_items to authenticated;
create policy own on public.cart_items for all to authenticated
  using (exists (select 1 from public.shopping_carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.shopping_carts c where c.id = cart_id and c.user_id = (select auth.uid()))
    and (variant_id is null or exists (select 1 from public.product_variants v where v.id = variant_id and v.product_id = cart_items.product_id)));

grant select on public.ai_recommendations to authenticated;
create policy own on public.ai_recommendations for select to authenticated using (user_id = (select auth.uid()));

grant select on public.sourcing_requests to authenticated;
grant insert (user_id, marketplace_id, external_id, url, note, product_id) on public.sourcing_requests to authenticated;
create policy read_own on public.sourcing_requests for select to authenticated using (user_id = (select auth.uid()) or (select app.is_agent()));
create policy insert_own on public.sourcing_requests for insert to authenticated with check (user_id = (select auth.uid()) and status = 'open');

-- ---------------------------------------------------------------- orders: read-only here, writes via functions
create function app.can_read_order(p_order uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = p_order and (
    o.user_id = auth.uid() or app.is_support()
    or (app.is_agent() and (o.assigned_agent_id = auth.uid() or (o.status = 'awaiting_purchasing' and o.assigned_agent_id is null)))));
$$;
revoke all on function app.can_read_order(uuid) from public;
grant execute on function app.can_read_order(uuid) to authenticated;

grant select on public.orders, public.order_items, public.order_status_history, public.order_transitions, public.shipments,
  public.order_delivery_details, public.payments, public.refunds, public.purchase_confirmations, public.purchase_attempts,
  public.support_tickets, public.support_messages, public.audit_logs, public.payment_events to authenticated;
create policy read on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select app.is_support())
  or ((select app.is_agent()) and (assigned_agent_id = (select auth.uid()) or (status = 'awaiting_purchasing' and assigned_agent_id is null))));
create policy read on public.order_items for select to authenticated using (app.can_read_order(order_id));
create policy read on public.order_status_history for select to authenticated using (app.can_read_order(order_id));
create policy read on public.shipments for select to authenticated using (app.can_read_order(order_id));
create policy read on public.order_transitions for select to authenticated using (true);
create policy read on public.order_delivery_details for select to authenticated using ((select app.is_support())
  or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy read on public.payments for select to authenticated using (user_id = (select auth.uid()) or (select app.is_admin()));
create policy read on public.payment_events for select to authenticated using ((select app.is_admin()));
create policy read on public.refunds for select to authenticated using ((select app.is_admin())
  or exists (select 1 from public.payments p where p.id = payment_id and p.user_id = (select auth.uid())));
-- What the platform actually paid is internal: admins and the buying agent only.
create policy read on public.purchase_confirmations for select to authenticated using ((select app.is_admin()) or agent_id = (select auth.uid()));
create policy read on public.purchase_attempts for select to authenticated using ((select app.is_admin())
  or exists (select 1 from public.order_items i join public.orders o on o.id = i.order_id where i.id = order_item_id and o.assigned_agent_id = (select auth.uid())));

create policy read on public.support_tickets for select to authenticated using (user_id = (select auth.uid()) or (select app.is_support()));
create policy read on public.support_messages for select to authenticated using ((select app.is_support())
  or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())));
create policy read on public.audit_logs for select to authenticated using ((select app.is_admin()));

grant select, update (read_at) on public.notifications to authenticated;
create policy read_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy mark_own on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- callable functions
grant execute on function public.effective_status(public.marketplace_products), public.search_catalogue(text[], text[], text, int),
  public.trending_products(int) to anon, authenticated;
grant execute on function public.my_roles(), public.recommended_products(int), public.quote_cart(uuid[], uuid),
  public.place_order(uuid[], uuid, uuid, numeric, uuid, text), public.cancel_order(uuid, text), public.create_payment(uuid, text),
  public.open_ticket(text, text, uuid), public.reply_ticket(uuid, text, boolean),
  -- staff: each checks the caller's role itself
  public.agent_save_product(jsonb, uuid), public.agent_decline_request(uuid, text), public.transition_order(uuid, public.order_status, text),
  public.claim_order(uuid), public.record_purchase(uuid, text, numeric, numeric, text, text),
  public.update_shipment(uuid, text, text, numeric, numeric), public.admin_confirm_bank_transfer(uuid, text, numeric),
  public.admin_request_refund(uuid, numeric, text), public.admin_complete_refund(uuid, text), public.admin_assign_agent(uuid, uuid),
  public.admin_release_attempt(uuid), public.admin_list_users(text, int, int), public.admin_overview() to authenticated;
-- Server only (service_role): consume_rate_limit, ingest_product, confirm_provider_payment, begin/finish_purchase_attempt.

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('purchase-proofs', 'purchase-proofs', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('cargo-logos', 'cargo-logos', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy proofs_insert on storage.objects for insert to authenticated with check (bucket_id = 'purchase-proofs'
  and (select app.is_agent()) and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy proofs_read on storage.objects for select to authenticated using (bucket_id = 'purchase-proofs'
  and ((select app.is_admin()) or ((select app.is_agent()) and (storage.foldername(name))[1] = (select auth.uid())::text)));
create policy logos_insert on storage.objects for insert to authenticated with check (bucket_id = 'cargo-logos' and (select app.is_admin()));
create policy logos_delete on storage.objects for delete to authenticated using (bucket_id = 'cargo-logos' and (select app.is_admin()));
