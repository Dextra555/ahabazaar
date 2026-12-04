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
`http://127.0.0.1:3000`. To use another API host, set
`VITE_API_BASE_URL` to its `/api` base URL before building.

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

Product and category image uploads accept JPEG, PNG, and WEBP files up to 5 MB
each, with up to 10 files per product upload request. Authenticated admin
uploads are stored under `backend/uploads/catalog`;
the database stores public `/uploads/catalog/...` URLs, not filesystem paths.
Keep that directory on persistent storage and include it in deployment backups.
Production hosting must route `/uploads/catalog` to the backend alongside `/api`.

Best-selling products are ordered from the imported public popularity listing;
the application does not inspect local customer or order records.

## Catalog API

- `GET /api/products` supports `page`, `limit`, `search` (or `q`), `category`,
  `minPrice`, `maxPrice`, `onSale`, and `sort`.
- `GET /api/products/:id`
- `GET /api/products/featured`
- `GET /api/products/best-selling`
- `GET /api/products/new-arrivals`
- `GET /api/categories` supports `page`, `limit`, and `search` (or `q`).

Collection endpoints return a `data` array and pagination metadata. Product
detail returns a single product in `data`.
