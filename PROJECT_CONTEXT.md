# Shopera – Project Context

_Last updated: 3 December 2026_

**Tagline:** Everything you need, all in one place.
**Status:** All six phases are **Complete** (Phase 6 verified 3 December 2026). Known bugs: **none**.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Foundation: storefront UI, sample catalogue | Complete |
| 2 | Database models, seed, REST API, API tests | Complete |
| 3 | Professional frontend and product catalogue | Complete |
| 4 | Customer account, cart, wishlist, checkout (demo payments), orders | Complete |
| 5 | Admin dashboard (7 sections) | Complete |
| 6 | Security audit, UI polish, regression testing, documentation | Complete |

## Overview

Shopera is a full-stack, multi-category e-commerce marketplace (portfolio project) built with the
MERN stack. Customers browse, search and filter products, use a cart and wishlist, check out, and
track orders. Administrators manage products, categories and orders. All product data is demo
content: brands are fictional and photos are illustrative Unsplash stock images.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Context API, Axios, custom CSS design system (not Tailwind) |
| Backend | Node.js (ES modules), Express 5, REST API |
| Database | MongoDB Atlas via Mongoose 9 (transactions used for orders) |
| Auth | JWT (jsonwebtoken, HS256, Bearer header), bcrypt (12 rounds) |
| Security | helmet, CORS allow-list, rate limiting (stricter on login/register), NoSQL-operator body sanitiser, central error handler (no stack traces) |
| Testing | Node's built-in test runner (`node --test`) against the real database |

## Folder structure

```
Shopera/
├── client/                         React + Vite storefront (port 5173, proxies /api to 5000)
│   └── src/
│       ├── components/             Header, AccountMenu, NavBar, MenuDrawer, Footer, ProductCard, ProductRail, ProtectedRoute, AdminRoute,
│       │                           Icons (Lucide), home/, listing/ (FilterPanel, Pagination), product/ (ImageGallery, Reviews),
│       │                           account/ (AddressForm, AddressCard), cart/ (PriceSummary), admin/ (AdminUI, ProductFormModal)
│       ├── context/                AuthContext, CartContext, WishlistContext (server-backed when signed in), ToastContext
│       ├── hooks/                  useFetch, useLocalStorage
│       ├── layouts/                MainLayout
│       ├── pages/                  Home, ProductList, ProductDetail, Cart, Wishlist, Help, NotFound, auth/ (Login, Register),
│       │                           account/Profile, checkout/ (Checkout, OrderSuccess), orders/ (Orders, OrderDetail),
│       │                           admin/ (AdminLayout, AdminOverview, AdminProducts, AdminCategories, AdminInventory,
│       │                           AdminOrders, AdminCustomers, AdminReviews – lazy-loaded)
│       ├── services/               api.js (Axios + JWT header), catalogService.js, accountService.js (auth, profile, cart, wishlist, reviews, orders),
│       │                           adminService.js (dashboard APIs)
│       ├── styles/                 global, layout, home, product, pages, phase3, phase4, admin (dashboard only) CSS
│       └── utils/                  format.js (₹ formatting, stock status), orders.js (status steps, labels, dates)
├── server/                         Express API (port 5000)
│   ├── config/                     env.js (only file reading process.env), db.js (Atlas connection)
│   ├── controllers/                auth, profile, product, category, cart, wishlist, review, order, admin
│   ├── data/catalog.js             sample catalogue: 14 categories, 53 products (seed source)
│   ├── middleware/                 authMiddleware.js (protect, authorize), errorMiddleware.js, sanitizeMiddleware.js
│   ├── models/                     User, Product, Category, Cart, Wishlist, Review, Order
│   ├── routes/                     one router per resource (+ adminRoutes: protect + authorize('admin') on every route)
│   ├── scripts/                    seed.js, makeAdmin.js
│   ├── tests/api.test.js           end-to-end API tests
│   ├── utils/                      helpers.js, serializers.js, pricing.js
│   ├── app.js                      Express app (middleware + routes)
│   ├── server.js                   entry: check config -> connect DB -> listen
│   ├── .env                        local secrets – git-ignored, never committed
│   ├── .env.example                variable names only
│   └── .gitignore                  node_modules, .env files
├── client/.gitignore               node_modules, .env files, dist
├── .gitignore                      ignores node_modules, all .env files (except examples), build output
├── package.json                    root scripts (dev, seed, test, ...)
├── README.md
└── PROJECT_CONTEXT.md
```

## Completed work

**Phase 1 – Foundation**
- Polished, responsive storefront: header (location, search, account, wishlist, cart), category
  nav and drawer, hero carousel, category tiles, product rails, promos, footer.
- Listing/search, product detail, cart (stock-limited) and wishlist pages.

**MongoDB Atlas connection**
- `config/db.js` connects with `MONGODB_URI` before the server listens, reuses one connection,
  pings the database, and reports failures by category (missing config, bad format, auth,
  DNS, network/IP, refused) without printing credentials.

**Phase 2 – Database and API**
- 7 Mongoose models with validation, references, indexes and timestamps.
- REST APIs for products, categories, auth, cart, wishlist, reviews and orders.
- JWT authentication, bcrypt hashing, `protect` + `authorize('admin')` middleware.
- Idempotent seed script and an admin-promotion script.
- Automated end-to-end test suite.
- Storefront now reads all catalogue data from MongoDB.

**Phase 3 – Professional frontend and product catalogue**

| Route | Page |
| --- | --- |
| `/` | Home: hero carousel (Shop Now / Explore Deals), value strip, 14-category grid, Featured, Today's deals, Trending, Best-selling, Special offers, Recommended, New arrivals |
| `/products`, `/category/:slug` | Listing: search, category / price (inputs + brackets) / rating / in-stock / deals / best-seller filters, 6 sort options, filter pills, Clear all, pagination, mobile filter drawer. All state in the URL; old `?category=` links redirect |
| `/product/:id` | Details (id or slug): breadcrumbs, image gallery with thumbnails, price/MRP/discount, stock status, quantity (capped at stock and 10), Add to Cart, Buy Now, wishlist toggle, description, specifications grid, reviews (empty state, write-a-review for signed-in users), related products |
| `/login`, `/register` | Sign in / create account (client validation mirrors the server) |
| `/cart`, `/wishlist` | Server-backed when signed in; guest data is kept in the browser and merged into the account on sign-in |
| `/help` | Help Centre (shipping, returns, payments, contact) |
| `/orders`, `/checkout` | Require sign-in; placeholder until the checkout phase |

- Header: Shopera logo + tagline, category-aware search, Home / All Products / quick category links,
  wishlist and cart badges, Login / Register or account dropdown (name, email, links, sign out).
- Footer: brand + tagline, Quick Links, Top Categories, Customer Support, Your Account.
- Product cards: image with fallback, brand, title, price, MRP, discount badge, rating + count,
  In Stock / Low Stock / Out of Stock, wishlist heart, Add to Cart.
- Loading skeletons, empty states, error banners with retry, and toast notifications throughout.
- Icons: Lucide React (wrapped in `components/Icons.jsx`). Styling stays on the custom CSS design
  system (`styles/phase3.css` added); currency is INR via `Intl.NumberFormat('en-IN')`.
- Backend additions: `sort=featured`, category-name search, `featured` and `specialOffers` home rails;
  six products gained a second gallery image.

**Phase 3 verification (3 December 2026)**
- `npm run build` (client): PASS, no errors or warnings.
- `npm test` (server): **54 / 54 pass** (3 new tests: category-name search, featured sort, home sections).
- Browser checks against the live API: homepage (14 tiles, 7 rails), combined filters + sort,
  header search, pagination, gallery switching, review empty state, not-found product,
  registration (validation + success), server cart and wishlist sync, mobile filter drawer:
  all PASS with no console errors on fresh page loads. The temporary UI test account was deleted.

**Phase 4 – Customer account, cart, wishlist, checkout and orders**

| Route | Page |
| --- | --- |
| `/profile` | Protected. Edit name/phone (email read-only), address book (add, edit, delete, set default; Home/Work/Other labels), shortcuts, sign out |
| `/cart` | Image, brand, unit price, discount badge, quantity stepper (capped at stock and 10), remove, save for later, clear cart, price breakdown (Subtotal, Savings, Delivery / free-delivery hint, Total), Proceed to Checkout |
| `/wishlist` | Saved product cards with Move to Cart and Remove; empty state |
| `/checkout` | Protected (redirects to /login and back). Choose a saved address or add one inline, payment method (Demo UPI, Demo Card, Cash on Delivery) under a "no real money" banner, item review, order summary, simulated payment step |
| `/order-success/:id` | Confirmation: order ID, estimated delivery window, amount, payment (demo reference), View & track order |
| `/orders` | Protected order history (own orders only, newest first): date, total, payment, status badge, thumbnails |
| `/orders/:id` | Tracking bar (Placed → Confirmed → Shipped → Out for Delivery → Delivered / Cancelled), address, payment (demo status), itemised receipt, Cancel order (Placed/Confirmed) with reason |

- "Buy Now" adds the chosen quantity and goes straight to /checkout; guests sign in first and their
  browser cart is merged into the account cart.
- Posting a review refreshes the reviews list and the product's rating immediately.
- Razorpay test keys are not configured (checked by variable name only), so no online gateway is
  offered. Demo UPI/Card collect no UPI or card details; they create a `DEMO-UPI-…` / `DEMO-CARD-…`
  reference and mark the order paid (demo). Cash on Delivery stays "pay on delivery".
- Server-side security: order prices, discounts, delivery fee and totals come only from MongoDB;
  stock is decremented atomically in a transaction; cancellation verifies ownership and restores
  stock exactly once; addresses, carts, wishlists and orders are always scoped to the signed-in user.
- The strict 30-per-15-min rate limit now applies only to login and registration.

**Phase 4 verification (3 December 2026)**
- `npm test` (server, live Atlas): **71 / 71 pass** in 14 suites. New: 7 profile/address tests and
  10 checkout tests (tampered prices ignored, stock decrement, someone else's address refused,
  User B cannot view or cancel User A's order, separate carts, newest-first history, cancel restores
  stock and refunds the demo payment, no double cancel, shipped orders cannot be cancelled).
- `npm run build` (client): PASS, no errors or warnings.
- Browser, end to end against the live API: guest Buy Now (qty 2) → login redirect → register →
  back to /checkout with the merged cart → address validation and save → Demo Card payment →
  confirmation (stock 140 → 138) → tracking → cancel (stock back to 140, payment refunded) →
  COD order (₹349 + ₹40 delivery) → order history → profile edits and address book → wishlist
  Move to Cart / Remove → clear cart → review posted and rating refreshed. No console errors.
  All UI test data was deleted afterwards and the reviewed product's demo rating was restored.

**Phase 5 – Admin dashboard**

Guard: `/admin/*` uses `AdminRoute` – guests are sent to `/login` (and back afterwards); signed-in
customers are sent to `/` with an "Access denied" toast. The API enforces the same rule on its own
(401 without a token, 403 for customers), so the UI guard is only a convenience. The **Admin
Dashboard** link appears in the nav strip, account dropdown and mobile drawer only when
`user.role === 'admin'`. The dashboard code is lazy-loaded, so shoppers never download it.

| Route | Section |
| --- | --- |
| `/admin` | Overview: KPI cards (Total sales in ₹ excluding cancelled orders, total orders, customers, products), orders-by-status bars, low-stock alerts (stock ≤ 5), recent orders table, category summary (products, units in stock, units sold, sales) |
| `/admin/products` | Searchable table with category / stock / visibility filters and sorting; Add / Edit modal (name, brand, category, short + full description, MRP, discount %, selling price kept in sync, stock, up to 8 image URLs with previews, key-value specifications, highlights, tags, Featured / Trending / Deal / Visible flags); Delete with a confirmation modal |
| `/admin/categories` | All categories (including hidden) with product counts; add / edit modal with auto-generated URL slug, description, image URL, display order, visibility; delete only when no products use it (button disabled, API returns 400 otherwise) |
| `/admin/inventory` | Stock-focused table: Needs attention (0–5), Out of stock, Low stock (1–5), All; inline quantity editor (− / + / +25 / Update) |
| `/admin/orders` | All orders with status tabs and search (order number, customer name/email); order modal with items, totals, customer, delivery address, payment, status history, quick "Mark …" buttons, a status dropdown with an optional note, and Cancel order |
| `/admin/customers` | Registered users (search, role filter) with join date, order count and amount spent; Make admin / Make customer with confirmation; your own row cannot be demoted |
| `/admin/reviews` | All customer reviews with stars, product, reviewer and date; search and star filter; delete with confirmation (product rating recalculated) |

- Loading skeletons, error states with retry, empty states and success/error toasts throughout;
  responsive layout (the sidebar becomes a scrollable tab strip under 900 px and tables scroll inside
  their cards; modals become bottom sheets on phones).
- Order status rules (server-side): forward only through Placed → Confirmed → Shipped → Out for
  Delivery → Delivered (steps may be skipped); Cancelled is allowed from any status before Delivered.
  Delivered and Cancelled are final. Cancelling restores stock in a transaction (exactly once) and
  marks a paid demo payment as refunded; Delivered marks a Cash on Delivery order as paid. Every
  change is recorded in `statusHistory` with the admin's name or note. A status-conditioned update
  prevents two admins from applying conflicting changes.
- Product and category input is validated on the server: required fields, numbers (price ≥ 1,
  MRP ≥ price, whole-number stock 0–100000), 1–8 http(s) image URLs, up to 30 string specifications,
  http(s) category image. Deleting a category that still has products returns **400** with a clear message.
- Fixed: product `specifications` were serialised as `{}` in create/update responses (a Mongoose Map);
  the serializer now converts them to a plain object.

**Phase 5 verification (3 December 2026)**
- `npm test` (server, live Atlas): **84 / 84 pass** in 15 suites. New suite "14. Admin dashboard API"
  (13 tests): guests get 401 and customers 403 on all 10 admin endpoints; customers cannot change
  roles; stats match the database (revenue excludes cancelled orders, per-category units and sales);
  order search and status filter; an order moves Placed → Confirmed → Shipped → Delivered with COD
  becoming paid; backwards / final-state / unknown status changes are refused; admin cancellation
  restores stock exactly once; user list has no password hashes and correct order counts; promote and
  demote take effect immediately and self-demotion is refused; inline stock updates, stock filters and
  validation; product validation, specifications, flags and hidden products; categories list, auto
  slug, edit, validation, in-use delete refused (400), unused delete; review listing and deletion with
  rating recalculation down to 0 when no reviews remain.
- `npm run build` (client): PASS, no errors or warnings (admin pages split into separate chunks).
- Browser, against the live API with temporary accounts: guest → `/login`; customer → `/` with the
  access-denied toast and no admin link; admin → overview figures, order advanced Placed → Confirmed →
  Shipped → Delivered (COD shown as Paid), inline stock update, product created (25% discount → ₹1,500
  from ₹2,000 MRP), edited and deleted, category created with slug `ui5-garden-and-outdoor` and
  deleted, in-use categories cannot be deleted, a customer promoted and demoted, a review deleted
  (rating recalculated), mobile layout at 375 px with no page overflow. All temporary accounts, the
  order and the review were deleted afterwards and the touched products' stock and demo rating were
  restored (database back to 14 categories / 53 products).

**Phase 6 – Security audit, UI polish, regression testing and documentation**

Security audit (backend):
- Confirmed: bcrypt (12 rounds) via the User pre-save hook, passwords never serialised; JWT verified
  with the algorithm pinned to HS256 and the user reloaded from MongoDB on every request;
  `protect` + `authorize('admin')` on every product/category write and on the whole `/api/admin`
  router; order prices/discounts/totals computed only from MongoDB with transactional stock
  decrement; carts, wishlists, addresses and orders scoped to `req.user` (other users get 404);
  every id is validated, numbers are coerced and bounded, search text is regex-escaped; helmet
  headers, CORS allow-list (only `CLIENT_URL`), 1 MB body limit, rate limits.
- Fixed / hardened:
  - New `middleware/sanitizeMiddleware.js` strips `$operator`, `__proto__`, `constructor` and
    `prototype` keys from JSON bodies at any depth (defence in depth against NoSQL injection and
    prototype pollution). Express 5's simple query parser never builds objects from the URL.
  - Error handler: unexpected (5xx) errors now return a generic message in **every** environment
    (details and stack stay in the server log); invalid ids no longer echo the submitted value;
    oversized bodies return 413.
  - `protect` returns 401 (not 400) for a token whose subject is not a valid id.
- Secrets scan of root, client/ and server/ (source, tests, markdown, examples): no connection
  strings, passwords, JWT secrets or API keys. `server/.env` exists locally only and is ignored by
  the root, client and server `.gitignore` files; `.env.example` files contain placeholders only.

UI polish (browser checks at 375 px, 768 px and 1024 px):
- Checked: homepage (8 sections), all 14 category pages (product counts match the API), search with
  no results, filters + sort, product details with specifications and reviews, missing product and
  404 pages, register/login validation, profile and address book, cart, wishlist, checkout (demo
  payment banner and Demo UPI / Demo Card / Cash on Delivery), order history and tracking, and all
  7 admin tabs. No horizontal overflow on any page, zero broken images (all 73 catalogue image URLs
  return images; no fallbacks needed), tagline present in the header/footer, no console warnings or
  errors.
- Fixed: the admin shell (sidebar) was replaced by a full-page spinner while a section's code loaded;
  sections now load inside their own Suspense boundary with the sidebar kept on screen. On phones and
  tablets the active admin tab is scrolled into view in the tab strip. Pager labels are singular for
  one result ("1 order").

**Phase 6 verification (3 December 2026)**
- `npm test` (server, live Atlas): **92 / 92 pass**, 0 fail, 16 suites. New suite "15. Security
  hardening" (8 tests): operator injection in login bodies, `$set` / `__proto__` role escalation
  attempts, operator-looking query strings and regex characters, forged / `alg: none` / expired /
  bad-subject tokens, customer 403 on every product and category write, JSON errors without stack
  traces (malformed JSON 400, unknown route 404, bad id 400, oversized body 413), security headers
  and CORS (only the storefront origin), no password hashes in responses and bcrypt cost 12.
- After the run the database holds exactly **14 categories and 53 products**, with 0 test users,
  test products, test categories, orders or reviews left over.
- `npm run build` (client): PASS, no errors or warnings.
- Browser verification used temporary accounts (signed in with generated tokens, no passwords
  typed); all of their data was deleted and every product's stock and demo rating restored.

## Database models

| Model | Key fields | Notes |
| --- | --- | --- |
| **User** | name, email (unique), password (bcrypt hash, hidden), phone, addresses[] (label Home/Work/Other, fullName, phone, line1, line2, city, state, pincode, isDefault), role, isActive | Always registers as `customer`; admins promoted by script; max 10 addresses, exactly one default |
| **Category** | name, slug (unique), description, image, sortOrder, isActive | Delete refused (400) while products use it |
| **Product** | name, slug (unique), brand, category → Category, price, mrp, stock, images[], description, highlights[], specifications (map), tags[], rating, numRatings, ratingsAreDemo, isFeatured/isBestSeller/isDeal, isActive | Discount = virtual from price vs MRP; MRP ≥ price validated |
| **Cart** | user → User (unique), items[{ product → Product, quantity }] | Subtotal/discount/shipping calculated on read from current prices |
| **Wishlist** | user → User (unique), products[] → Product | `$addToSet` prevents duplicates |
| **Review** | product → Product, user → User, rating 1–5, comment, isVerifiedPurchase | Unique (product, user); creating or deleting one recalculates the product rating (0 when none remain) |
| **Order** | orderNumber (unique), user → User, items[] (price snapshot), shippingAddress, itemsTotal, discount, shippingFee, totalAmount, paymentMethod (demo_upi, demo_card, cod), paymentStatus (pending/paid/refunded), isDemoPayment, paymentRef.demoTransactionId, estimatedDelivery {from,to}, status (Placed → Confirmed → Shipped → Out for Delivery → Delivered, or Cancelled), statusHistory[], cancelledAt, cancelReason | Created and cancelled in transactions (stock decrement / restore) |

Ratings: seeded products carry demo ratings (`ratingsAreDemo: true`). The first real review
replaces them with the average of real reviews only.

## API endpoints

Auth header for protected routes: `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | /api/health | Public | Service + database status |
| POST | /api/auth/register | Public | Create customer account → token |
| POST | /api/auth/login | Public | Sign in → token |
| GET | /api/auth/me | Signed in | Current user profile |
| PUT | /api/auth/profile | Signed in | Update `{ name, phone }` (email/role ignored) |
| POST | /api/auth/addresses | Signed in | Add an address (first one becomes default) |
| PUT | /api/auth/addresses/:addressId | Signed in | Edit an address |
| DELETE | /api/auth/addresses/:addressId | Signed in | Delete (another address is promoted to default) |
| PUT | /api/auth/addresses/:addressId/default | Signed in | Set the default address |
| GET | /api/products | Public | List. Query: `q`, `category`, `minPrice`, `maxPrice`, `rating`, `deals`, `bestsellers`, `featured`, `inStock`, `sort` (featured, newest, popular, rating, price_asc, price_desc, name); `q` also matches category names, `page`, `limit` |
| GET | /api/products/:id | Public | One product (id or slug) + related |
| POST | /api/products | Admin | Create product |
| PUT | /api/products/:id | Admin | Update product |
| DELETE | /api/products/:id | Admin | Delete product (+ its reviews, cart/wishlist refs) |
| GET | /api/categories | Public | Active categories with product counts |
| GET | /api/categories/:id | Public | One category (id or slug) |
| POST/PUT/DELETE | /api/categories(/:id) | Admin | Manage categories (auto slug; delete → 400 while products use it) |
| GET | /api/home | Public | Homepage rails (featured, deals, trending, best sellers, special offers, new, recommended) |
| GET | /api/cart | Signed in | Cart with live prices and totals |
| POST | /api/cart | Signed in | Add `{ productId, quantity }` |
| PUT | /api/cart/:productId | Signed in | Set `{ quantity }` |
| DELETE | /api/cart/:productId | Signed in | Remove item |
| DELETE | /api/cart | Signed in | Clear the cart |
| GET | /api/wishlist | Signed in | Saved products |
| POST | /api/wishlist | Signed in | Add `{ productId }` |
| DELETE | /api/wishlist/:productId | Signed in | Remove |
| GET | /api/reviews/:productId | Public | Reviews + rating summary (paginated) |
| POST | /api/reviews | Signed in | `{ productId, rating, comment }` |
| GET | /api/orders | Signed in | My orders, newest first (admins: `?scope=all`) |
| GET | /api/orders/payment-options | Signed in | Demo payment methods + whether Razorpay keys are configured (boolean only) |
| GET | /api/orders/:id | Owner/admin | One order (others get 404) |
| POST | /api/orders | Signed in | `{ addressId \| shippingAddress, paymentMethod: 'demo_upi' \| 'demo_card' \| 'cod', items? }` – uses the cart if no items; prices/totals always computed from MongoDB |
| PUT | /api/orders/:id/cancel | Owner | `{ reason? }` – only while Placed/Confirmed; restores stock, demo payment → refunded |

**Admin API** – every route requires a valid JWT (401) **and** the admin role (403):

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/admin/stats | totalSales (non-cancelled), paidOrders, unitsSold, totalOrders, ordersByStatus, totalCustomers, totalAdmins, totalProducts, outOfStockCount, lowStockProducts (stock ≤ 5), recentOrders (8), categorySummary (products, stock, unitsSold, sales) |
| GET | /api/admin/products | All products incl. hidden. Query: `q`, `category` (id/slug), `stock` (out, low, attention, in), `status` (active, inactive), `sort` (newest, name, stock, price_asc, price_desc), `page`, `limit` |
| PATCH | /api/admin/products/:id/stock | `{ stock }` – whole number 0–100000 |
| GET | /api/admin/categories | All categories incl. hidden, with product counts |
| GET | /api/admin/orders | All orders with customer name/email. Query: `status`, `q` (order number, customer name/email, recipient), `page`, `limit` |
| PUT | /api/admin/orders/:id/status | `{ status, note? }` – forward-only transitions, cancel restores stock, Delivered + COD → paid |
| GET | /api/admin/users | Users without password hashes: joinedAt, orderCount, totalSpent, isSelf. Query: `q`, `role`, `page`, `limit` |
| PUT | /api/admin/users/:id/role | `{ role: 'customer' \| 'admin' }` – cannot remove your own admin role |
| GET | /api/admin/reviews | Reviews with product name/slug/image and reviewer name/email. Query: `q`, `rating`, `page`, `limit` |
| DELETE | /api/admin/reviews/:id | Delete and recalculate the product's rating and review count |

## Environment variables (`server/.env`)

Names only – values are never written to docs, code or logs.

| Name | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string (database `shopera`) |
| `JWT_SECRET` | Yes (≥ 32 chars) | Signs login tokens |
| `PORT` | No (5000) | API port |
| `JWT_EXPIRES_IN` | No (7d) | Token lifetime |
| `NODE_ENV` | No (development) | Environment |
| `CLIENT_URL` | No (http://localhost:5173) | Frontend origin allowed by CORS |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | No | Razorpay **test** keys. Not set, so checkout offers clearly labelled demo payments only |

## Commands (run from the project root)

| Command | What it does |
| --- | --- |
| `npm run install:all` | Install root, server and client dependencies |
| `npm run seed` | Load/refresh sample categories and products (safe to repeat) |
| `npm run dev` | Start API (5000) + storefront (5173) |
| `npm test` | Run the API test suite against Atlas (`server/tests/**/*.test.js`) |
| `npm run make-admin --prefix server -- you@example.com` | Promote a registered user to admin (add `--revoke` to undo). After that, admins can also promote others from /admin/customers |

Storefront: http://localhost:5173 · API health: http://localhost:5000/api/health

## Testing results

Final verification on 3 December 2026 against MongoDB Atlas (database `shopera`):

| Check | Result |
| --- | --- |
| `server/.env` has MONGODB_URI and JWT_SECRET (≥ 32 chars) | PASS (checked by name/length only; values never printed) |
| Mongoose connection + ping to `shopera` | PASS |
| Seed is idempotent | PASS – repeated runs keep 14 categories / 53 products, no duplicates |
| All 73 catalogue image URLs (products + categories) return images | PASS |
| `npm test` (api.test.js) | **92 / 92 pass**, 0 fail, 16 suites |
| Test data cleanup | PASS – 14 categories, 53 products, no leftover test records |
| Client production build (`npm run build`) | PASS – no errors or warnings |
| Browser checks (desktop / tablet / mobile, customer + admin) | PASS – no overflow, no broken images, no console errors |
| Secrets scan + `.gitignore` coverage | PASS |

Test suites: 1 Health · 2 Categories · 3 Products · 4 Registration · 5 Login · 6 JWT · 7 Admin
authorization · 8 Cart · 9 Wishlist · 10 Orders · 11 Reviews · 12 Profile and addresses ·
13 Checkout security, isolation and cancellation · 14 Admin dashboard API · 15 Security hardening ·
16 Admin delete clean-up.

Categories: Electronics; Smartphones & Accessories; Laptops & Computers; Fashion & Clothing;
Shoes & Footwear; Home & Kitchen; Furniture & Home Decor; Books & Stationery; Beauty & Personal
Care; Grocery & Daily Essentials; Toys & Games; Sports & Fitness; Watches & Lifestyle; Gifts & Handmade.

## Known issues and possible next steps

There are **no known bugs**. Optional ideas beyond the brief:

1. Razorpay test-mode integration if `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` test keys are added.
2. Deployment (for example Render/Railway for the API and Vercel/Netlify for the client) – only with
   the owner's explicit permission.

Nothing has been committed or pushed; the project is not a Git repository.
