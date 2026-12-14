# Aha Bazaar REST API

This reference describes the Express routes currently mounted by `backend/src/app.js` and their controller behavior. It documents implemented behavior only. Example IDs, URLs, dates, and contact values are illustrative placeholders; responses depend on the database and configuration.

## Base URL and request conventions

- Local default: `http://localhost:3000/api`
- Deployed mobile apps: set the base URL to the deployed HTTPS origin plus `/api` (for example, `https://api.example.com/api`). The hostname is deployment-specific and is not configured in this repository.
- Send `Accept: application/json`. For JSON request bodies, also send `Content-Type: application/json`. The server limits JSON bodies to 1 MiB.
- The server enables credentialed CORS for origins configured by `CORS_ORIGIN`; this is relevant to browser apps. Native apps should use HTTPS and a cookie store that honors `Set-Cookie`.
- Standard errors use `{ "error": { "code": "…", "message": "…" } }`. Some webhook errors use the same envelope; the health endpoint has its own response.
- There is no `Authorization: Bearer` implementation. Customer, admin, and delivery authentication use separate HTTP-only cookies. Do not copy a cookie into an Authorization header.

## Session authentication

### Customer sessions

`POST /auth/register` and `POST /auth/login` verify credentials, sign an eight-hour JWT, and set `aha_customer_session` in `Set-Cookie`. Cookie attributes are `HttpOnly`, `SameSite=Strict`, `Path=/api`, `Max-Age=28800`, and `Secure` in production. The JWT is signed with the configured server secret and has customer-specific issuer/audience claims. The secret is not part of this documentation.

Protected customer endpoints read that cookie, verify signature/issuer/audience/expiry, then look up an active user with the `CUSTOMER` role and without the `ADMIN` role. Invalid or missing sessions return 401. `GET /auth/me` is intentionally public when no cookie is sent: it returns `{ "data": null }`; an invalid supplied cookie is rejected. Logout expires the cookie.

For mobile, allow the HTTP client to retain `Set-Cookie` and send the cookie on later requests (including after app restart if the platform cookie store persists it). For cross-origin browser clients, enable credentialed requests. Because the cookie is HttpOnly, application JavaScript cannot read it. There is no refresh-token endpoint.

### Admin and delivery sessions

Admin sessions use `aha_admin_session`; delivery sessions use `aha_delivery_session`. Both have the same cookie attributes and eight-hour expiry, but separate JWT issuer/audience claims. Admin-only order endpoints require the admin cookie. Delivery endpoints require the delivery cookie. Their login endpoints set the corresponding cookie. Their logout endpoints clear it.

## Common errors

| HTTP | Typical code | Meaning |
|---|---|---|
| 400 | `INVALID_CUSTOMER_INPUT`, `INVALID_QUERY`, `INVALID_CART_REQUEST`, `INVALID_ADDRESS`, `INVALID_ORDER_REQUEST`, `INVALID_PAYMENT_REQUEST`, `INVALID_DELIVERY_REQUEST`, or a module-specific code | Invalid request fields or state |
| 401 | `INVALID_CREDENTIALS`, `CUSTOMER_AUTH_REQUIRED`, `CUSTOMER_SESSION_INVALID`, or corresponding admin/delivery code | Sign-in required or invalid credentials/session |
| 404 | Module-specific not-found code or `RECORD_NOT_FOUND` | Record absent or not owned by the authenticated user |
| 409 | `EMAIL_ALREADY_REGISTERED`, inventory/state conflict, or other module-specific code | Duplicate value or conflicting current state |
| 413 | Request exceeds configured parser/upload size | Payload too large |
| 415 | `UNSUPPORTED_IMAGE_TYPE` / `INVALID_PROFILE_IMAGE` | Unsupported or invalid image |
| 429 | `AUTH_RATE_LIMITED` / `LOGIN_RATE_LIMITED` | Customer register/login or admin/delivery login attempts exceeded (8 per IP per 15 minutes) |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server failure |
| 503 | Module-specific `*_AUTH_NOT_CONFIGURED`, `STRIPE_NOT_CONFIGURED`, or health response | Required server configuration/service is unavailable |

Error example:
```json
{"error":{"code":"INVALID_QUERY","message":"limit must not exceed 100."}}
```

## Authentication

### `POST /auth/register` — public

Creates a customer and signs them in. Required headers: `Accept`, `Content-Type: application/json`. No path/query parameters.

Body: `email` (valid string, max 191), `password` (string, 8–200 characters), `firstName` (non-empty string, max 100), `lastName` (non-empty string, max 100), `phone` (non-empty string, max 32). All required.

Success: **201**, sets `aha_customer_session`.
```json
{"data":{"id":"customer-id","email":"shopper@example.com","firstName":"Ari","lastName":"Kumar","phone":"+441234567890","avatarUrl":null,"createdAt":"2026-01-01T10:00:00.000Z"}}
```
Possible errors: 400 invalid fields, 409 `EMAIL_ALREADY_REGISTERED`, 429 rate limited, 503 customer auth not configured.
Example: `curl -i -X POST "$BASE_URL/auth/register" -H "Content-Type: application/json" -d '{"email":"shopper@example.com","password":"example-pass-123","firstName":"Ari","lastName":"Kumar","phone":"+441234567890"}'`

### `POST /auth/login` — public

Body: `email` (valid email, max 191), `password` (8–200 characters); both required. No path/query parameters. Sets the customer cookie.

Success: **200**, same JSON shape as registration. Possible errors: 400 invalid fields, 401 `INVALID_CREDENTIALS`, 429, 503.
Example: `curl -i -X POST "$BASE_URL/auth/login" -H "Content-Type: application/json" -d '{"email":"shopper@example.com","password":"example-pass-123"}'`

### `POST /auth/logout` — public

No path/query/body or authentication required; expires the customer cookie.

Success: **200** `{"data":{"signedOut":true}}`. Example: `curl -i -X POST "$BASE_URL/auth/logout"`

### `GET /auth/me` — optional customer session

No path/query/body. Send `Cookie: aha_customer_session=…` when signed in.

Success: **200** with a valid session returns the customer object used by login; with no cookie returns `{"data":null}`. Invalid supplied cookie: 401. Example: `curl "$BASE_URL/auth/me" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`

### `PUT /auth/profile` — customer

Body is an object containing one or more of `firstName` (string, max 100), `lastName` (string, max 100), `phone` (string, max 32). Empty strings clear a value to `null`; unknown/unprovided fields are not updated. Required header: customer cookie; JSON content type.

Success: **200** with the updated customer object. Errors: 400 invalid/empty update, 401 session error. Example: `curl -X PUT "$BASE_URL/auth/profile" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"firstName":"Ari","phone":"+441234567890"}'`

### `PUT /auth/avatar` — customer

Multipart form-data; one or more files may be sent under `images` (max 10 files, each max 5 MiB). The handler uses the first file. Accepted verified formats: JPG/JPEG, PNG, WEBP. No query/path parameters.

Success: **201** with the updated customer object; `avatarUrl` is a site-relative `/api/uploads/catalog/...` URL. Errors: 400 missing file, 401, 413, 415 unsupported/mismatched image. Example:
`curl -X PUT "$BASE_URL/auth/avatar" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -F "images=@avatar.jpg"`

### `DELETE /auth/avatar` — customer

No path/query/body. Success: **200** with the updated customer object and `avatarUrl: null`. Error: 401. Example: `curl -X DELETE "$BASE_URL/auth/avatar" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`

### `PUT /auth/password` — customer

Body: `currentPassword` and `newPassword`, both strings 8–200 characters; they must differ. Success: **200** `{"data":{"passwordChanged":true}}`. Errors: 400 invalid fields, 401 `CURRENT_PASSWORD_INVALID` or session error. Example: `curl -X PUT "$BASE_URL/auth/password" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"currentPassword":"old-pass-123","newPassword":"new-pass-456"}'`

## Products

All product reads are public and return active platform products and approved vendor products only. A vendor listing must also belong to an approved vendor with an active user account. Product object shape:
```json
{"id":"product-id","name":"Example product","slug":"example-product","description":null,"brand":"Example brand","status":"ACTIVE","isFeatured":false,"publicPopularityRank":null,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z","imageUrl":"/images/example.jpg","images":[{"id":"image-id","url":"/images/example.jpg","altText":null,"sortOrder":0,"isPrimary":true}],"categories":[{"id":"category-id","name":"Pantry","slug":"pantry","imageUrl":null}],"variants":[{"id":"variant-id","name":"Pack","sku":"SKU-1","price":4.5,"compareAtPrice":null,"weightGrams":null,"attributes":null,"stockOnHand":10,"reservedQuantity":0,"availableQuantity":10,"isInStock":true,"isOnSale":false,"images":[]}],"price":4.5,"priceRange":{"min":4.5,"max":4.5},"salePrice":null,"compareAtPrice":null,"isOnSale":false,"stockQuantity":10,"availableQuantity":10,"isInStock":true}
```
`stockOnHand`, availability, price values, image URL, and dates are database-derived; inventory fields and `isInStock` can be `null` when inventory is not tracked.

Common query parameters for list routes: `page` (positive integer, default 1, max 1,000,000), `limit` (positive integer, default 12, max 100), `search` or alias `q` (1–120 chars), `category` (slug or ID, max 191), `minPrice`/`maxPrice` (non-negative decimal, up to 2 decimals), `onSale` (`true`/`false`), `sort` (`newest`, `oldest`, `name_asc`, `name_desc`, `price_asc`, `price_desc`, `best_selling`). `onSale=false` is accepted but does not add a filter in the current handler. Invalid filters return 400 `INVALID_QUERY`. List success shape: `{"data":[],"pagination":{"page":1,"limit":12,"total":0,"totalPages":0}}`; non-empty `data` contains the Product shape above.

- `GET /products` — list/search/filter active products. No body. Example: `curl "$BASE_URL/products?search=tea&page=1&limit=12&sort=price_asc"`.
- `GET /products/featured` — same query and response shape, restricted to featured products. Example: `curl "$BASE_URL/products/featured?limit=8"`.
- `GET /products/best-selling` — same query and response shape, ordered by public popularity rank; products without a public rank are excluded. Example: `curl "$BASE_URL/products/best-selling?page=1"`.
- `GET /products/new-arrivals` — same handler and default newest sort as `/products`; it does not apply an additional date cutoff. Example: `curl "$BASE_URL/products/new-arrivals?limit=8"`.
- `GET /products/{id}` — `id` is a product ID or slug (1–191 chars). No query/body. Success: **200** returns `data` containing the Product object shown above; error: 404 `PRODUCT_NOT_FOUND`. Example: `curl "$BASE_URL/products/example-product"`.

## Vendor product management

Vendor product endpoints require the separate `aha_vendor_session` HTTP-only cookie and an active user with the VENDOR role and an APPROVED vendor profile. Ownership is derived from that session; request bodies cannot set product ownership or moderation fields. Vendor product IDs are scoped to the signed-in vendor.

Vendor product response shape:
```json
{"id":"product-id","name":"Example product","slug":"example-product","description":"Example description","brand":"Example brand","status":"DRAFT","approvalStatus":"DRAFT","approvalNote":null,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z","imageUrl":"/api/uploads/vendors/vendor-id/image-id.jpg","images":[],"categories":[],"variants":[{"id":"variant-id","name":"Pack","sku":"SKU-1","price":4.5,"compareAtPrice":null,"weightGrams":null,"isActive":true,"stockOnHand":10,"availableQuantity":10}],"price":4.5}
```

Vendor list query parameters: `page` (default 1), `limit` (default 50, max 100), `search`/`q` (max 120), and `approvalStatus` (`DRAFT`, `PENDING`, `APPROVED`, or `REJECTED`).

- `GET /vendor/products` — vendor session required; returns only that vendor's products and pagination. Example: `curl "$BASE_URL/vendor/products?page=1&limit=20" -H "Cookie: aha_vendor_session=$VENDOR_COOKIE"`.
- `POST /vendor/products` — vendor session required. JSON requires `name` and at least one `variants` entry; optional fields are `slug`, `brand`, `description`, `categoryIds`, `imageUrls`, and variants (`name`, `sku`, `price`, optional `compareAtPrice`, `stockOnHand`, `weightGrams`, `isActive`). Categories must be active. Product lifecycle and approval both start as `DRAFT`; ownership comes from the session. **201** returns the Vendor product response. `status`, `isFeatured`, `vendorId`, and approval/reviewer fields are server-controlled. Example: `curl -X POST "$BASE_URL/vendor/products" -H "Cookie: aha_vendor_session=$VENDOR_COOKIE" -H "Content-Type: application/json" -d '{"name":"Example product","variants":[{"name":"Pack","sku":"SKU-1","price":4.5,"stockOnHand":10}]}'`.
- `GET /vendor/products/{id}` — vendor session required; returns only a product owned by that vendor. Missing or foreign product: 404 `PRODUCT_NOT_FOUND`.
- `PUT /vendor/products/{id}` — vendor session required; accepts the same product fields as create, partially. Variant IDs must belong to this product. Editing an approved listing moves it to `PENDING`; edits to rejected products return them to `DRAFT`. Vendors cannot set approval/reviewer fields or lifecycle status. Success **200** returns the updated product.
- `DELETE /vendor/products/{id}` — vendor session required; archives only the vendor's own product (`status: ARCHIVED`), without deleting records. Success **200** returns the archived status.
- `POST /vendor/products/{id}/submit` — vendor session required; draft/rejected products with at least one active variant can be submitted. Success **200** returns approval status `PENDING`; other states return 409.
- `POST /vendor/products/images` — vendor session required; multipart `images` field, max 10 JPG/PNG/WEBP images, each max 5 MiB. The server verifies file content and stores files under the authenticated vendor's public product-image directory. Success **201** returns URLs that can be attached to that vendor's products.

All `/admin/vendor-products` routes require a valid **admin** cookie.

- `GET /admin/vendor-products` — admin only. Query: `page`, `limit` (max 100), `search`/`q`, and optional `approvalStatus`. Returns vendor-owned products with vendor summary, review state, images, categories, and variants.
- `GET /admin/vendor-products/{id}` — admin only; returns a vendor-owned product for review; platform-owned or missing products return 404.
- `PATCH /admin/vendor-products/{id}/review` — admin only. Body: `{"decision":"APPROVED"}` or `{"decision":"REJECTED","note":"Reason for rejection"}`; a rejection note is required (max 1000 characters). Only `PENDING` vendor products can be reviewed. Approval requires an active variant and sets the product lifecycle to `ACTIVE`; rejection sets it to `DRAFT`. Reviewer ID and timestamp come from the admin session. Success **200** returns the updated Vendor product response.

Customer product reads, category product counts, campaigns, wishlist, cart, and checkout require vendor products to be `ACTIVE`, `APPROVED`, and owned by a currently approved vendor with an active user. Platform-owned products (`vendorId` null) retain their existing visibility and purchase rules. The additive Prisma migration is a prerequisite for these APIs; it has not been applied by this implementation.

## Categories

- `GET /categories` — public active category list. Query: `page` (default 1, max 1,000,000), `limit` (default 50, max 100), `search` or `q` (1–120 chars). No body. Success **200**: `{"data":[{"id":"category-id","name":"Pantry","slug":"pantry","description":null,"imageUrl":null,"isActive":true,"sortOrder":0,"parentId":null,"createdAt":"…","updatedAt":"…","productCount":3}],"pagination":{"page":1,"limit":50,"total":1,"totalPages":1}}`. Errors: 400 `INVALID_QUERY`. Example: `curl "$BASE_URL/categories?search=pantry"`.
- `GET /categories/{slug}` — path `slug` is the category slug. Success **200**: `{"data":{"id":"category-id","name":"Pantry","slug":"pantry","description":null,"imageUrl":null,"isActive":true,"sortOrder":0,"parentId":null,"createdAt":"…","updatedAt":"…","productCount":3}}`; error 404 `CATEGORY_NOT_FOUND`. Example: `curl "$BASE_URL/categories/pantry"`.
- `GET /categories/{slug}/products` — same product query parameters and product-list response as `GET /products`; the path slug scopes results to that active category. Errors: 400 invalid query; an unknown/inactive slug produces an empty product list (the handler does not return category-not-found). Example: `curl "$BASE_URL/categories/pantry/products?page=1&limit=12"`.

## Homepage banners and campaigns

### Public reads

- `GET /homepage-banners/active` — public, no query/body. Success **200** `{"data":[{"id":"banner-id","name":"Summer","imageUrl":"https://cdn.example/banner.jpg","mobileImageUrl":null,"altText":"Summer collection","linkUrl":"/collections/summer","enabled":true,"sortOrder":0,"createdAt":"…","updatedAt":"…"}]}`; an empty configured list returns `{"data":[]}`. Example: `curl "$BASE_URL/homepage-banners/active"`.
- `GET /campaigns/active` — public, no query/body. Returns currently enabled campaigns whose `startsAt <= now < endsAt`, ordered by `sortOrder` and dates. Success **200** returns a `data` array of campaign records (the same campaign fields shown in the admin campaign example, with `productIds` and without `selectedProducts`). Empty result: `{"data":[]}`. Example: `curl "$BASE_URL/campaigns/active"`.
- `GET /campaigns/active/products` — public active products selected for the first active campaign. Accepts the product-list query parameters described above; pagination `page`/`limit` is applied, while other filters are validated but are not used to filter this campaign list in the current handler. Success: product-list response. Example: `curl "$BASE_URL/campaigns/active/products?page=1&limit=12"`.

### Admin content management

All `/admin/campaigns` and `/admin/homepage-banners` routes below require a valid **admin** cookie. Admin authentication is described later. These are not customer APIs.

Banner response object:
```json
{"id":"banner-id","name":"Summer","imageUrl":"https://cdn.example/banner.jpg","mobileImageUrl":null,"altText":"Summer collection","linkUrl":"/collections/summer","enabled":true,"sortOrder":0,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z"}
```
Campaign response object from admin routes (campaign fields plus mapped product selections):
```json
{"id":"campaign-id","name":"Summer edit","slug":"summer-edit","themeKey":"custom","festivalCategory":"General","region":"International","timeZone":"Europe/London","startsAt":"2026-01-01T00:00:00.000Z","endsAt":"2026-02-01T00:00:00.000Z","enabled":true,"sortOrder":0,"primaryColor":"#17352b","accentColor":"#b59a62","backgroundColor":"#f7f5ef","heroTitle":"Summer edit","heroSubtitle":null,"heroImageUrl":null,"heroMobileImageUrl":null,"heroCtaLabel":"Shop the edit","offerLabel":null,"discountCode":null,"discountPercent":null,"collectionCategorySlug":null,"popupEnabled":true,"popupTitle":null,"popupDescription":null,"popupImageUrl":null,"popupCtaLabel":"Shop Now","promotionalImageUrl":null,"animationEnabled":true,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z","productIds":["product-id"],"selectedProducts":[{"id":"product-id","name":"Example product","brand":"Example brand","status":"ACTIVE"}]}
```

- `GET /admin/homepage-banners` — no query/body. 200 `{"data":[]}` (or an array of the Banner response object above; includes enabled and disabled records).
- `POST /admin/homepage-banners` — body required: `name` (non-empty string, max 150), `imageUrl` (HTTP/HTTPS or site-relative URL, required), optional `mobileImageUrl`, `altText`, `linkUrl` (HTTP/HTTPS, site-relative, or allowed `#fragment`), `enabled` (boolean, default true), `sortOrder` (integer 0–100000, default 0). 201 `{"data":{"id":"banner-id","name":"Summer","imageUrl":"https://cdn.example/banner.jpg","mobileImageUrl":null,"altText":"Summer collection","linkUrl":null,"enabled":true,"sortOrder":0,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z"}}`.
- `PUT /admin/homepage-banners/{id}` — same full body/validation as create; 200 with the Banner response object above inside `data`.
- `DELETE /admin/homepage-banners/{id}` — no body; 200 `{"data":{"id":"banner-id"}}`.
- `GET /admin/campaigns` — no query/body; 200 `{"data":[]}` or a list of the Campaign response object above. Each object has `productIds` and `selectedProducts` (`id`, `name`, `brand`, `status`).
- `POST /admin/campaigns` — full campaign body required (also used by PUT): `name`, `slug` (lowercase letters/numbers/hyphens), `themeKey`, `heroTitle`, `primaryColor`, `accentColor`, `backgroundColor` (six-digit hex), valid `startsAt` and `endsAt` with end later than start, `sortOrder` (integer 0–100000). Optional: `festivalCategory` (default `General`), `region` (default `International`), `timeZone` (default `Europe/London`, IANA), `enabled` (default false), `heroSubtitle`, `heroImageUrl`, `heroMobileImageUrl`, `heroCtaLabel` (default `Shop the edit`), `offerLabel`, `discountCode`, `discountPercent` (0–100 exclusive of 0), `collectionCategorySlug`, `popupEnabled` (default true), `popupTitle`, `popupDescription`, `popupImageUrl`, `popupCtaLabel` (default `Shop Now`), `promotionalImageUrl`, `animationEnabled` (default true), `productIds` (unique array, max 100; each ID must be active). 201 with the Campaign response object above inside `data`.
- `PUT /admin/campaigns/{id}` — same full body as create; replaces selected product links. 200 with the Campaign response object above inside `data`.
- `DELETE /admin/campaigns/{id}` — no body; 200 `{"data":{"id":"campaign-id"}}`.

Admin content errors: 400 invalid body/selected product IDs, 401/503 authentication errors, 404 missing update/delete record, 409 duplicate campaign slug (mapped by common error handler).

## Cart — customer session required

Cart item response shape:
```json
{"variantId":"variant-id","productId":"product-id","productName":"Example product","productSlug":"example-product","variantName":"Pack","sku":"SKU-1","imageUrl":"/images/example.jpg","price":4.5,"quantity":2,"lineTotal":9,"availableQuantity":10,"available":true}
```
Cart response: `{"data":{"items":[{"variantId":"variant-id","productId":"product-id","productName":"Example product","productSlug":"example-product","variantName":"Pack","sku":"SKU-1","imageUrl":"/images/example.jpg","price":4.5,"quantity":2,"lineTotal":9,"availableQuantity":10,"available":true}],"itemCount":2,"total":9,"hasUnavailableItems":false}}`. `total` excludes unavailable items.

- `GET /cart` — no query/body; returns cart response, including empty cart (`items: []`, counts/totals zero). Example: `curl "$BASE_URL/cart" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /cart/items` — JSON body `variantId` (non-empty string max 30), optional `quantity` (integer 1–99, default 1). Adds to an existing same-variant quantity; combined quantity cannot exceed 99. Success 200 returns cart response. Errors: 400 invalid quantity/body, 404 unavailable variant, 409 insufficient stock. Example: `curl -X POST "$BASE_URL/cart/items" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"variantId":"variant-id","quantity":2}'`.
- `POST /cart/guest-sync` — JSON body `items` (array, max 99), each item object has `quantity` (1–99, default 1) and either `variantId` or `productId`; when only productId is provided the first active variant by price is chosen. Existing quantities for the same variant are replaced by the incoming quantity. Success 200 returns cart response. Errors: 400 invalid items, 404 unavailable selected variant, 409 unavailable product/stock. Example: `curl -X POST "$BASE_URL/cart/guest-sync" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"items":[{"productId":"product-id","quantity":1}]}'`.
- `PUT /cart/items/{variantId}` — path `variantId` max 30; JSON body required `quantity` integer 1–99 (sets quantity, not increment). Success 200 cart response; errors 400, 404 `CART_ITEM_NOT_FOUND`, 409 stock conflict. Example: `curl -X PUT "$BASE_URL/cart/items/variant-id" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"quantity":3}'`.
- `DELETE /cart/items/{variantId}` — path variant ID; no body. Success 200 cart response; error 404 item absent. Example: `curl -X DELETE "$BASE_URL/cart/items/variant-id" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `DELETE /cart` — no query/body; clears items and returns empty cart response. Example: `curl -X DELETE "$BASE_URL/cart" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.

## Wishlist — customer session required

Wishlist response: `{"data":{"items":[{"variantId":"variant-id","productId":"product-id","productName":"Example product","productSlug":"example-product","variantName":"Pack","price":4.5,"availableQuantity":10,"imageUrl":"/images/example.jpg","addedAt":"2026-01-01T10:00:00.000Z"}]}}`. Inactive product/variant items are omitted.

- `GET /wishlist` — no query/body; 200 wishlist response, empty when no items. Example: `curl "$BASE_URL/wishlist" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /wishlist/items` — JSON body `variantId` (non-empty string, max 30); 200 wishlist response. Errors: 400 invalid ID, 404 unavailable variant. Example: `curl -X POST "$BASE_URL/wishlist/items" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"variantId":"variant-id"}'`.
- `DELETE /wishlist/items/{variantId}` — path variant ID; no body; 200 wishlist response; 404 item absent. Example: `curl -X DELETE "$BASE_URL/wishlist/items/variant-id" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.

## Customer addresses — customer session required

Address object fields: `id`, `userId`, `label`, `recipientName`, `phone`, `line1`, `line2`, `city`, `region`, `postalCode`, `countryCode`, `isDefaultShipping`, `isDefaultBilling`, `createdAt`, `updatedAt`. The API controls ownership; do not send `userId`. `countryCode` defaults to `GB`, must be two letters, and is uppercased. The implementation uses only default-shipping; billing flag is returned from the record and is not set by this endpoint.

Body for create and full replacement `PUT`: required `recipientName` (max 150), `line1` (max 255), `city` (max 100), `postalCode` (max 24); optional `label` (100), `phone` (32), `line2` (255), `region` (100), `countryCode` (2), `isDefaultShipping` (boolean). Omitted optional text fields become null; omitted `isDefaultShipping` becomes false, subject to the rule that an account always retains a default shipping address.

- `GET /addresses` — no query/body; 200 `{"data":[]}` or an array of Address objects described above, sorted default first, then newest. Example: `curl "$BASE_URL/addresses" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /addresses` — body above; **201** `{"data":{"id":"address-id","userId":"customer-id","label":null,"recipientName":"Ari Kumar","phone":null,"line1":"1 Example Road","line2":null,"city":"London","region":null,"postalCode":"SW1A 1AA","countryCode":"GB","isDefaultShipping":true,"isDefaultBilling":false,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z"}}`. First address is made default automatically. Errors 400 invalid fields, 401.
- `PUT /addresses/{id}` — path address ID and same full body as create; 200 with the Address object shown for POST inside `data`; 400 invalid body, 404 `ADDRESS_NOT_FOUND`.
- `PATCH /addresses/{id}/default` — path address ID; no body; 200 with the Address object shown for POST inside `data`, with `isDefaultShipping: true`; 404 not found.
- `DELETE /addresses/{id}` — path address ID; no body; 200 `{"data":{"deleted":true,"id":"address-id"}}`; deleting the default makes another address default if available. Error 404 not found.

Example create: `curl -X POST "$BASE_URL/addresses" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"recipientName":"Ari Kumar","line1":"1 Example Road","city":"London","postalCode":"SW1A 1AA"}'`

## Orders — customer session required

Order response shape:
```json
{"id":"order-id","orderNumber":"AB-1767261600000-ABCDE12345","status":"PENDING","paymentStatus":"PENDING","paymentMethod":"manual","currency":"GBP","subtotal":25,"shippingTotal":4.99,"discountTotal":0,"taxTotal":0,"grandTotal":29.99,"trackingNumber":null,"shippingAddress":{"recipientName":"Ari Kumar","phone":null,"line1":"1 Example Road","line2":null,"city":"London","region":null,"postalCode":"SW1A 1AA","countryCode":"GB"},"customerNote":null,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z","statusHistory":[{"fromStatus":null,"toStatus":"PENDING","note":"Order placed by customer.","createdAt":"2026-01-01T10:00:00.000Z"}],"delivery":null,"items":[{"id":"order-item-id","productName":"Example product","variantName":"Pack","sku":"SKU-1","unitPrice":25,"quantity":1,"lineTotal":25}],"itemCount":1}
```

- `GET /orders` — query `page` (default 1), `limit` (default 10, max 50), both positive integers; no body. 200 `{"data":[],"pagination":{"page":1,"limit":10,"total":0,"totalPages":0}}`; each item uses the Order shape above. Example: `curl "$BASE_URL/orders?page=1&limit=10" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /orders` — JSON body: either `addressId` (string max 30 belonging to this customer) **or** `shippingAddress` object with required `recipientName` (150), `line1` (255), `city` (100), `postalCode` (24); optional `phone` (32), `line2` (255), `region` (100), `countryCode` (two letters, default GB). Optional `paymentMethod` is `stripe` or `cash_on_delivery` (default `stripe`); optional `customerNote` (max 2000). The basket must contain active, purchasable items; server calculates totals and inventory reservations. Shipping is £4.99 below £50 subtotal and free at/above £50. Success **201** returns `data` using the Order JSON shape above plus `notice` (`"Order created with payment pending. No payment has been taken."`, or the COD-specific notice). Errors: 400 missing/invalid address, empty basket, invalid method/note; 404 saved address not found; 409 product/stock changed. Example: `curl -X POST "$BASE_URL/orders" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE" -H "Content-Type: application/json" -d '{"shippingAddress":{"recipientName":"Ari Kumar","line1":"1 Example Road","city":"London","postalCode":"SW1A 1AA","countryCode":"GB"},"paymentMethod":"stripe"}'`.
- `POST /orders/{id}/cancel` — path order ID; no body/query. 200 returns the Order object shown above inside `data` after cancellation when allowed; customer cancellation validity follows current order transition rules. Errors: 404 not found/not owned, 409 invalid transition, inventory, or concurrent-state conflict. Example: `curl -X POST "$BASE_URL/orders/order-id/cancel" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `GET /orders/{id}` — path order ID; no query/body; 200 returns the Order object shown above inside `data`; 404 if missing/not owned. Example: `curl "$BASE_URL/orders/order-id" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.

**COD implementation caveat:** the create-order controller accepts `cash_on_delivery` and returns a COD notice, but its current Prisma input writes a `manual` payment record (a later `payments` property overwrites the conditional COD record). The admin cash-payment endpoint searches for a `cash_on_delivery` payment, so it can return 404 for such an order. This is documented as implemented; it is not represented as a working payment flow.

## Payments

- `GET /payments/config` — customer session required; no query/body. **200** `{"data":{"provider":"stripe","mode":"test","stripeCheckoutEnabled":false}}` (`stripeCheckoutEnabled` reflects runtime configuration). Example: `curl "$BASE_URL/payments/config" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /payments/orders/{id}/checkout-session` — customer session required. Path `id` is the customer-owned order ID; no query/body. **200** `{"data":{"checkoutUrl":"https://checkout.stripe.com/…"}}` or `{"data":{"alreadyPaid":true}}` when the existing session is already paid. Errors: 401 session, 404 `ORDER_NOT_FOUND`, 409 order not payable/session completed unpaid/unsupported or mismatched totals, 503 `STRIPE_NOT_CONFIGURED`; Stripe dependency errors may also be returned as 500. Checkout is for card payment and uses server-stored totals. Example: `curl -X POST "$BASE_URL/payments/orders/order-id/checkout-session" -H "Cookie: aha_customer_session=$CUSTOMER_COOKIE"`.
- `POST /payments/stripe/webhook` — Stripe server-to-server only; **no customer cookie**. Required headers: `Content-Type: application/json`, `Stripe-Signature` (valid signature). Body is Stripe's raw JSON event; only `checkout.session.completed` (paid) and `checkout.session.expired` are acted on. Success **200** `{"received":true}`. Errors: 400 `INVALID_STRIPE_WEBHOOK` or `INVALID_STRIPE_SIGNATURE`, 409 payment/order mismatch/state errors; configuration/Stripe failures may be 500. Example request shape: `curl -X POST "$BASE_URL/payments/stripe/webhook" -H "Content-Type: application/json" -H "Stripe-Signature: <Stripe-generated-signature>" --data-binary '<raw Stripe event JSON>'`. Do not call this from a mobile client or fabricate the signature.

Stripe checkout currently explicitly reports `mode: "test"`; no live payment mode is exposed by this API.

## Delivery partner

Delivery endpoints use a separate delivery-partner session, not a customer or admin cookie. A partner is provisioned by admin functionality; there is no public delivery-partner registration endpoint.

- `POST /delivery/auth/login` — public. Body `email` (string, trimmed/lowercased, max 191) and `password` (string, max 200); both required. Sets `aha_delivery_session`. 200 `{"data":{"id":"partner-id","name":"Ari Kumar","email":"partner@example.com","phone":"+441234567890","profileImageUrl":null,"address":null,"vehicleType":"Bicycle","vehicleNumber":null,"accountStatus":"ACTIVE","availabilityStatus":"AVAILABLE","createdAt":"…","updatedAt":"…"}}`. Errors 400 invalid credentials input, 401 wrong credentials/inactive account, 429 rate limit, 503 auth not configured. Example: `curl -i -X POST "$BASE_URL/delivery/auth/login" -H "Content-Type: application/json" -d '{"email":"partner@example.com","password":"example-pass-123"}'`.
- `POST /delivery/auth/logout` — public; no body; clears delivery cookie. 200 `{"data":{"signedOut":true}}`. Example: `curl -X POST "$BASE_URL/delivery/auth/logout"`.
- `GET /delivery/auth/me` — delivery session required; no body. 200 `{"data":{"id":"partner-id","name":"Ari Kumar","email":"partner@example.com","phone":"+441234567890","profileImageUrl":null,"address":null,"vehicleType":"Bicycle","vehicleNumber":null,"availabilityStatus":"AVAILABLE"}}`. Errors 401/503. Example: `curl "$BASE_URL/delivery/auth/me" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE"`.
- `GET /delivery/dashboard` — delivery session required. No query/body. 200 `{"data":{"statistics":{"totalAssigned":0,"newOrders":0,"accepted":0,"pickedUp":0,"outForDelivery":0,"delivered":0,"cancelledOrFailed":0,"todaysEarnings":0},"partner":{"id":"partner-id","name":"Ari Kumar","email":"partner@example.com","phone":"+441234567890","profileImageUrl":null,"address":null,"vehicleType":"Bicycle","vehicleNumber":null,"availabilityStatus":"AVAILABLE"},"orders":[]}}`; recent orders are limited to six and use the PartnerOrder shape below. Example: `curl "$BASE_URL/delivery/dashboard" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE"`.
- `GET /delivery/orders` — delivery session required. Query: `page` (default 1), `limit` (default 20, max 100), `status` (`ASSIGNED`, `ACCEPTED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED`, `CANCELLED`), `search` (max 100). 200 `{"data":[],"pagination":{"page":1,"limit":20,"total":0,"totalPages":0}}`; non-empty entries use the PartnerOrder shape below. Errors 400 invalid query, 401. Example: `curl "$BASE_URL/delivery/orders?page=1&limit=20&status=ASSIGNED" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE"`.
- `GET /delivery/orders/{id}` — delivery session required; path is order ID and is scoped to the signed-in partner. 200 with the PartnerOrder shape below in `data`; 404 `DELIVERY_NOT_FOUND`. Example: `curl "$BASE_URL/delivery/orders/order-id" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE"`.
- `PATCH /delivery/orders/{id}/status` — delivery session required; path order ID. Body `status` required: `ACCEPTED`, `PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, or `FAILED`; `reason` required only for FAILED (non-empty, max 1000). Valid transitions must progress sequentially. 200 with the PartnerOrder shape below in `data`. Errors: 400 invalid action/reason, 404 order not assigned to partner, 409 invalid transition/concurrent update/inventory. Example: `curl -X PATCH "$BASE_URL/delivery/orders/order-id/status" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE" -H "Content-Type: application/json" -d '{"status":"ACCEPTED"}'`.
- `PATCH /delivery/me/availability` — delivery session required. Body `availabilityStatus` required, either `AVAILABLE` or `OFFLINE`. 200 `{"data":{"id":"partner-id","availabilityStatus":"AVAILABLE"}}`; errors: 400 invalid status, 409 active assignment prevents changing availability. Example: `curl -X PATCH "$BASE_URL/delivery/me/availability" -H "Cookie: aha_delivery_session=$DELIVERY_COOKIE" -H "Content-Type: application/json" -d '{"availabilityStatus":"OFFLINE"}'`.

PartnerOrder response shape used by list/detail/status/dashboard:
```json
{"id":"order-id","orderNumber":"AB-1767261600000-ABCDE12345","customerName":"Ari Kumar","customerPhone":"+441234567890","deliveryAddress":{"recipientName":"Ari Kumar","phone":"+441234567890","line1":"1 Example Road","line2":null,"city":"London","region":null,"postalCode":"SW1A 1AA","countryCode":"GB"},"items":[{"id":"item-id","productName":"Example product","variantName":"Pack","quantity":1,"lineTotal":25}],"grandTotal":29.99,"paymentMethod":"stripe","paymentStatus":"CAPTURED","orderStatus":"PROCESSING","createdAt":"2026-01-01T10:00:00.000Z","assignedAt":"2026-01-01T10:00:00.000Z","status":"ASSIGNED","partnerAvailabilityStatus":"BUSY","earningsAmount":0,"failureReason":null,"deliveredAt":null,"statusHistory":[]}
```

## Admin authentication and admin orders

Admin sign-in endpoints exist to establish the required admin cookie. Admin-only endpoints are explicitly marked below.

- `POST /admin/auth/login` — public. JSON `email` (max 191) and `password` (max 200), both required. Sets `aha_admin_session`. 200 `{"data":{"id":"admin-id","email":"admin@example.com","firstName":"Ari","lastName":"Kumar"}}`; errors 400 invalid input, 401 invalid credentials, 429, 503.
- `POST /admin/auth/logout` — public; no body; 200 `{"data":{"signedOut":true}}`, clears admin cookie.
- `GET /admin/auth/me` — **admin only**; 200 `{"data":{"id":"admin-id","email":"admin@example.com","firstName":"Ari","lastName":"Kumar"}}`; errors 401/503.

Admin order status values: `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED`.

- `GET /admin/orders` — **admin only**. Query: `page` (default 1, positive), `limit` (default 20, max 100), `status` (enum above), `search` (max 191), `dateFrom`/`dateTo` (`YYYY-MM-DD`; dateTo inclusive by day; dateFrom cannot be after dateTo). 200 `{"data":[],"pagination":{"page":1,"limit":20,"total":0,"totalPages":0}}`; non-empty entries use the AdminOrder shape described below. Example: `curl "$BASE_URL/admin/orders?status=PROCESSING&page=1&limit=20" -H "Cookie: aha_admin_session=$ADMIN_COOKIE"`.
- `GET /admin/orders/{id}` — **admin only**; path order ID; no query/body. 200 returns an AdminOrder object in `data`, with customer ID/email/name/phone, `trackingNumber`, and delivery assignment; 404 order not found. Example: `curl "$BASE_URL/admin/orders/order-id" -H "Cookie: aha_admin_session=$ADMIN_COOKIE"`.
- `PATCH /admin/orders/{id}/status` — **admin only**. JSON `status` required (enum above); optional `trackingNumber` string max 100 (empty clears it). 200 returns the Order shape shown above in `data`. Errors 400 invalid status/body, 404 order not found, 409 invalid transition, inventory or concurrent state. Example: `curl -X PATCH "$BASE_URL/admin/orders/order-id/status" -H "Cookie: aha_admin_session=$ADMIN_COOKIE" -H "Content-Type: application/json" -d '{"status":"SHIPPED","trackingNumber":"TRACK-123"}'`.
- `POST /admin/orders/{id}/cash-payment` — **admin only**; no query/body. Captures an existing pending `cash_on_delivery` payment only when order is shipped/delivered. 200 returns the Order shape above in `data`; 404 payment not found; 409 payment not payable/state conflict. This endpoint is subject to the COD caveat above. Example: `curl -X POST "$BASE_URL/admin/orders/order-id/cash-payment" -H "Cookie: aha_admin_session=$ADMIN_COOKIE"`.
- `POST /admin/orders/{id}/delivery-assignment` — **admin only**. JSON body: `partnerId` (non-empty string max 30), `earningsAmount` (number or decimal string, non-negative, up to two decimals, max 9,999,999.99). 200 `{"data":{"id":"assignment-id","orderId":"order-id","deliveryPartnerId":"partner-id","assignedByAdminId":"admin-id","status":"ASSIGNED","earningsAmount":"5.00","assignedAt":"2026-01-01T10:00:00.000Z","acceptedAt":null,"pickedUpAt":null,"outForDeliveryAt":null,"deliveredAt":null,"failedAt":null,"failureReason":null,"createdAt":"2026-01-01T10:00:00.000Z","updatedAt":"2026-01-01T10:00:00.000Z","deliveryPartner":{"id":"partner-id","name":"Ari Kumar","phone":"+441234567890"},"statusHistory":[]}}`. Errors 400 invalid body, 404 order/active partner absent, 409 order/payment/partner availability or assignment conflict. Example: `curl -X POST "$BASE_URL/admin/orders/order-id/delivery-assignment" -H "Cookie: aha_admin_session=$ADMIN_COOKIE" -H "Content-Type: application/json" -d '{"partnerId":"partner-id","earningsAmount":"5.00"}'`.

AdminOrder is the customer order response plus `customer` (`email`, `firstName`, `lastName`, `phone`) and `deliveryAssignment` (null or assignment status/timestamps, failure reason, earnings, partner summary, and delivery status history). The detail response additionally returns customer `id` and `trackingNumber`. Values are returned as selected by the controller; decimal fields in the mapped customer order are numbers, while the direct assignment model's `earningsAmount` may serialize as a decimal string.

## Health and incomplete APIs

- `GET /health` (full URL `/api/health`) — public, no body/query. 200 `{"status":"ok","timestamp":"…","uptime":123.4,"services":{"database":"connected"}}`; database failure returns **503** with `"status":"degraded"` and `"database":"disconnected"`. Example: `curl "$BASE_URL/health"`.
- No public API currently submits contact/support, partner, or delivery-application enquiries; no token/Bearer auth endpoint; no customer-facing refund endpoint; no delivery partner self-registration endpoint. The app contains a newsletter router, but newsletter is outside the modules requested here.

## Postman and OpenAPI files

- Import [`postman_collection.json`](./postman_collection.json) into Postman. Set collection variable `baseUrl` to the API root ending in `/api`; sign-in requests set the corresponding cookie automatically in a cookie-aware client. If the Postman agent does not retain cookies, add the appropriate `Cookie` header manually.
- Import [`openapi.json`](./openapi.json) into an OpenAPI-compatible tool. Its cookie security schemes are named `customerCookie`, `adminCookie`, and `deliveryCookie`.
- For a mobile build, configure the app's API root as a build/runtime setting (for example `API_BASE_URL=https://<your-deployed-host>/api`), not as a credential. Use an HTTP cookie jar; retain `Set-Cookie` after login and send it for protected calls. Do not persist passwords or hard-code server secrets. Use HTTPS in production.
