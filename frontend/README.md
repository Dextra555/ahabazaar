# Aha Bazaar customer website

## Run locally

Use Node.js and a running MySQL instance. Configure `backend/.env` with a
`DATABASE_URL` for the project database; do not commit environment secrets.

From the project root, run the backend and frontend in separate terminals:

```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` requests to
`http://127.0.0.1:3000` by default. To use another backend for local
development, set `API_PROXY_TARGET` to its origin (for example,
`http://192.168.1.20:3000`). Set `VITE_API_BASE_URL` to an absolute `/api`
base URL only when the production frontend and API are hosted on different
origins.

## Public catalog import

The optional importer reads only the reference website's public WooCommerce
product and category endpoints. It imports visible names, brands, listed GBP
prices, available stock counts, category associations, image URLs, and the
public popularity ordering. It does not import descriptions or query customer
or order records. Existing catalog records are not overwritten; matching
publicly imported variants may have their public popularity rank refreshed.

After MySQL is configured and migrations are applied, run from `backend`:

```powershell
npm run catalog:import-public
```

Products with missing or unsupported public price/SKU data are skipped rather
than assigned invented values. Variable products retain their publicly shown
starting price and range/options metadata.

## Catalog admin

Set `ADMIN_JWT_SECRET` in `backend/.env` to a random value of at least 32
characters. Then create an administrator interactively; the password is hidden
while entered and stored as a bcrypt hash:

```powershell
cd backend
npm run admin:bootstrap
```

Open `/admin` on the frontend to sign in and manage products and categories.
Admin sessions use an HttpOnly, SameSite=Strict cookie. Product and category
deletion is implemented as archive/inactivation so existing catalog references
are preserved. Products must be set to **Active** to appear on the customer
homepage.

Best-selling products are ordered from the imported public popularity listing;
the application does not inspect local customer or order records.

## Homepage campaign scheduling

Administrators can manage homepage campaigns from **/admin → Homepage
campaigns**. Campaign names, regions, festival categories, theme colors,
desktop/mobile hero images, popup content, product selections, and schedules
are stored in MySQL; festival dates are entered per campaign and are not
hardcoded in the frontend. Schedules are interpreted in the selected IANA time
zone. If schedules overlap, the enabled campaign with the lowest priority
number wins. Its theme and selected products remain active until it expires;
the homepage returns to the standard theme when no campaign is active.

The campaign popup is shown once per browser session after dismissal. The admin
editor supports an unpublished homepage preview and JPG, PNG, or WEBP image
uploads up to 5 MB. Campaign offer text and coupon codes are currently
promotional display fields; checkout does not validate or apply campaign coupon
codes.

Apply the pending campaign migrations with `npx prisma migrate deploy` from
`backend`, then regenerate Prisma Client with `npx prisma generate`. Restart
the backend after applying migrations.

## Storefront utilities

Product cards support side-by-side comparison of up to four products. The
comparison selection is saved in the customer's browser and is available
across the catalog and product pages.

## Catalog API

- Customer account, basket, wishlist, and order endpoints are mounted under
  `/api/auth`, `/api/cart`, `/api/wishlist`, and `/api/orders`; these routes
  require a customer session.
- Admin order management is mounted under `/api/admin/orders`.
- `GET /api/products` supports `page`, `limit`, `search` (or `q`), `category`,
  `minPrice`, `maxPrice`, `onSale`, and `sort`.
- `GET /api/products/:id`
- `GET /api/products/featured`
- `GET /api/products/best-selling`
- `GET /api/products/new-arrivals`
- `GET /api/categories` supports `page`, `limit`, and `search` (or `q`).
- `GET /api/campaigns/active` returns at most the single winning scheduled
  campaign (an empty array when none are active).
- `GET /api/campaigns/active/products` returns the winning campaign's selected
  active products in the configured order.
- Admin campaign endpoints are `GET/POST /api/admin/campaigns` and
  `PUT/DELETE /api/admin/campaigns/:id`; authenticated banner uploads use
  `POST /api/admin/images`.

Collection endpoints return a `data` array and pagination metadata. Product
detail returns a single product in `data`. Checkout currently creates an order
with payment pending; it does not collect or store card details.
