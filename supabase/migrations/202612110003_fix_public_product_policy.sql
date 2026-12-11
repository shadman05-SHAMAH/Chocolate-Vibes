-- Apply after the store migration. Public visitors may read active products;
-- the separate admin policy still lets the owner manage hidden products.
drop policy if exists "public can see active products" on public.products;
create policy "public can see active products"
  on public.products for select to anon, authenticated using (active);
