-- Chocolate Vibes store data. Run this in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.store_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  description text not null default '',
  category text not null default 'bars' check (category in ('bars','kunafa','gifts','seasonal')),
  price numeric(12,2) not null check (price >= 0),
  currency char(3) not null default 'BDT',
  image_url text,
  inventory integer check (inventory is null or inventory >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  delivery_address text not null,
  notes text not null default '',
  payment_method text not null check (payment_method in ('cod','bkash_manual','nagad_manual')),
  status text not null default 'new' check (status in ('new','confirmed','preparing','dispatched','completed','cancelled')),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  currency char(3) not null default 'BDT',
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99)
);

create table if not exists public.analytics_daily (
  day date not null default current_date,
  event text not null check (event in ('page_view','add_to_bag','order_submitted')),
  path text not null default '/',
  count bigint not null default 0 check (count >= 0),
  primary key (day,event,path)
);

create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_store_admin() from public, anon;
grant execute on function public.is_store_admin() to authenticated;

create or replace function public.record_store_event(p_event text, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_event not in ('page_view','add_to_bag','order_submitted') then
    raise exception 'Invalid event';
  end if;
  insert into public.analytics_daily(day,event,path,count)
  values (current_date,p_event,left(coalesce(p_path,'/'),180),1)
  on conflict (day,event,path) do update set count = public.analytics_daily.count + 1;
end;
$$;
revoke all on function public.record_store_event(text,text) from public, anon, authenticated;
grant execute on function public.record_store_event(text,text) to service_role;

create or replace function public.place_store_order(
  p_name text, p_email text, p_phone text, p_address text, p_notes text,
  p_payment_method text, p_items jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  product_row public.products%rowtype;
  order_id uuid := gen_random_uuid();
  item_qty integer;
  order_total numeric(12,2) := 0;
begin
  if p_payment_method not in ('cod','bkash_manual','nagad_manual') then raise exception 'Invalid payment method'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then raise exception 'Invalid order items'; end if;

  -- Lock products in stable ID order to avoid overselling and deadlocks.
  for item in select value from jsonb_array_elements(p_items) as parts(value) order by value->>'product_id' loop
    item_qty := (item->>'quantity')::integer;
    if item_qty < 1 or item_qty > 99 then raise exception 'Invalid quantity'; end if;
    select * into product_row from public.products
      where id = (item->>'product_id')::uuid and active = true for update;
    if not found then raise exception 'Product unavailable'; end if;
    if product_row.currency <> 'BDT' then raise exception 'Unsupported currency'; end if;
    if product_row.inventory is not null and product_row.inventory < item_qty then raise exception 'Insufficient stock'; end if;
    if product_row.inventory is not null then
      update public.products set inventory = inventory - item_qty, updated_at = now() where id = product_row.id;
    end if;
    order_total := order_total + product_row.price * item_qty;
  end loop;

  insert into public.orders(id,customer_name,customer_email,customer_phone,delivery_address,notes,payment_method,status,subtotal,currency)
  values (order_id,left(p_name,120),left(p_email,254),left(p_phone,40),left(p_address,1000),left(coalesce(p_notes,''),1000),p_payment_method,'new',order_total,'BDT');
  for item in select value from jsonb_array_elements(p_items) as parts(value) order by value->>'product_id' loop
    select * into product_row from public.products where id = (item->>'product_id')::uuid;
    item_qty := (item->>'quantity')::integer;
    insert into public.order_items(order_id,product_id,product_name,unit_price,quantity)
    values (order_id,product_row.id,product_row.name,product_row.price,item_qty);
  end loop;
  return jsonb_build_object('order_number',order_id,'subtotal',order_total,'currency','BDT','payment_method',p_payment_method);
end;
$$;
revoke all on function public.place_store_order(text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.place_store_order(text,text,text,text,text,text,jsonb) to service_role;

alter table public.store_admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.analytics_daily enable row level security;

drop policy if exists "admins can read own admin row" on public.store_admins;
create policy "admins can read own admin row" on public.store_admins for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "public can see active products" on public.products;
create policy "public can see active products" on public.products for select to anon, authenticated using (active or (select public.is_store_admin()));
drop policy if exists "admins manage products" on public.products;
create policy "admins manage products" on public.products for all to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
drop policy if exists "admins see orders" on public.orders;
create policy "admins see orders" on public.orders for select to authenticated using ((select public.is_store_admin()));
drop policy if exists "admins update orders" on public.orders;
create policy "admins update orders" on public.orders for update to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
drop policy if exists "admins see order items" on public.order_items;
create policy "admins see order items" on public.order_items for select to authenticated using ((select public.is_store_admin()));
drop policy if exists "admins see analytics" on public.analytics_daily;
create policy "admins see analytics" on public.analytics_daily for select to authenticated using ((select public.is_store_admin()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists "admins upload product images" on storage.objects;
create policy "admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_store_admin()));
drop policy if exists "admins update product images" on storage.objects;
create policy "admins update product images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and (select public.is_store_admin())) with check (bucket_id = 'product-images' and (select public.is_store_admin()));
drop policy if exists "admins delete product images" on storage.objects;
create policy "admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and (select public.is_store_admin()));

-- Recent Supabase projects require explicit Data API grants for newly created tables.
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
