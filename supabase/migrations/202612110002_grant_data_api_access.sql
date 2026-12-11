-- Apply this in SQL Editor if the first store migration was already run.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products to anon, authenticated, service_role;
grant insert, update, delete on public.products to authenticated, service_role;
grant select on public.store_admins to authenticated, service_role;
grant select, update on public.orders to authenticated, service_role;
grant select on public.order_items to authenticated, service_role;
grant select on public.analytics_daily to authenticated, service_role;
grant execute on function public.is_store_admin() to authenticated;
grant execute on function public.record_store_event(text,text) to service_role;
grant execute on function public.place_store_order(text,text,text,text,text,text,jsonb) to service_role;
