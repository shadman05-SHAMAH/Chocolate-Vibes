# Chocolate Vibes online store

The storefront remains a lightweight static site. Vercel Functions handle order creation, server-side price checks, stock reservation, and anonymous visit counts. Supabase provides PostgreSQL, owner sign-in, and product-image storage. Order personal information is only available to accounts explicitly added to `public.store_admins`.

## Current checkout

The store is configured for Bangladesh and BDT. Checkout accepts cash on delivery, bKash manual payment, or Nagad manual payment. bKash/Nagad details are confirmed privately by the shop after the order is received; this project does not collect or verify mobile money payments automatically. Automated payment collection can be integrated after the owner has a merchant gateway account and credentials.

## One-time setup (no service account is created by this repository)

1. Create a Supabase project when you are ready to enable live customer orders. Select a region suitable for your customers and keep a safe copy of the database credentials.
2. In the Supabase SQL editor, run `supabase/migrations/202612110001_store_backend.sql`. If you already ran that file before this grant update, also run `supabase/migrations/202612110002_grant_data_api_access.sql` to grant Data API access explicitly.
3. Create the owner account in Supabase Authentication. Then add its user ID to `store_admins` in the SQL editor:

   ```sql
   insert into public.store_admins (user_id)
   values ('OWNER_AUTH_USER_UUID');
   ```

   Do not enable public signups. Use only the owner account(s) you add to `store_admins`.
4. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` as environment variables in Vercel. The secret key is private and must only be set for server functions. For local development, copy `.env.example` to `.env` and fill in the values.
5. Deploy the repository to Vercel. The API endpoints are under `api/`; the public product catalog uses `/api/products`, checkout uses `/api/orders`, and the owner page is `/admin.html`.
6. Sign in at `/admin.html`, add products and photos, then place a small live test order. Verify a signed-out visitor cannot open orders or the owner dashboard data before sharing the shop.

## Owner dashboard

The header account icon opens `/admin.html`. After sign-in, the owner can add/edit/hide/delete products, upload product photos (JPG, PNG, or WebP up to 5 MB), review customer details and order items, update order status, and see total page views. Dashboard data is protected by database row-level security and the allowlist in `store_admins`; hiding the page URL is not used as an access control.

## Privacy and payment notes

- The site stores the name, email, phone, delivery address, notes, item/price snapshots, and order status needed to fulfill orders.
- Analytics stores daily aggregate page-view and add-to-bag counts by page. It does not store customer names, contact details, or persistent visitor IDs. Page views are counts, not a unique-person estimate.
- Configure and publish the shop's privacy, delivery, cancellation, and returns terms before taking real orders.
- Do not put the Supabase secret/service-role key in frontend files, browser storage, or Git. Rotate it immediately if it is ever exposed.
