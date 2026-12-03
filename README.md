# Shopera

**Everything you need, all in one place.**

Shopera is a full-stack, multi-category e-commerce marketplace built with the **MERN** stack
(MongoDB, Express, React, Node.js). Shoppers browse 14 categories, search and filter the catalogue,
keep a cart and wishlist, check out with clearly labelled demo payments, and track their orders.
Administrators run the store from a protected dashboard: sales statistics, products, categories,
inventory, orders, customers and reviews.

> **Demo project.** Products, prices and ratings are sample content: brands are fictional and photos
> are illustrative stock images from [Unsplash](https://unsplash.com/license). Seeded star ratings
> are flagged as demo ratings and are never shown as genuine customer reviews.

---

## Highlights

- **Complete shopping flow:** catalogue → product page → cart → checkout → order tracking → cancellation.
- **Server-side trust:** prices, discounts, delivery fees, totals and stock are always calculated
  by the API from MongoDB. Anything the browser sends about prices is ignored. Stock is decremented
  atomically inside a MongoDB transaction, so overselling is impossible.
- **Role-based security:** JWT authentication, bcrypt-hashed passwords, and admin-only endpoints
  enforced on the server (401 for guests, 403 for customers).
- **Admin dashboard** with 7 sections, lazy-loaded so shoppers never download it.
- **92 automated API tests** running against the real MongoDB Atlas database, covering
  authentication, authorization, data isolation, checkout security, the admin APIs and security hardening.
- Responsive on mobile, tablet and desktop, with loading skeletons, empty states, error retries,
  toast notifications and image fallbacks throughout.

## Features

### Customers

| Area | What you can do |
| --- | --- |
| Homepage | Hero carousel, 14-category showcase, Featured, Today's deals, Trending, Best sellers, Special offers, Recommended and New arrivals rails |
| Search & filters | Search by name, brand, tag or category; filter by category, price range, rating, in-stock, deals and best sellers; 7 sort options; shareable URLs; mobile filter drawer; pagination |
| Product details | Image gallery, price / MRP / discount, stock status, quantity selector, Add to cart, Buy now, wishlist, specifications, related products |
| Reviews | Star rating and comment (one per customer per product); "Verified purchase" badge after delivery; product rating recalculated from real reviews |
| Account | Register / sign in, edit profile, address book (Home / Work / Other, default address) |
| Cart & wishlist | Guest cart in the browser, merged into the account on sign-in; quantity limits (stock and 10 per item); save for later; move wishlist items to cart |
| Checkout | Saved or new address, payment method (Demo UPI, Demo Card, Cash on Delivery), order summary with free delivery from ₹499 |
| Orders | Order history, tracking timeline (Placed → Confirmed → Shipped → Out for Delivery → Delivered), cancellation while Placed or Confirmed (stock restored automatically) |

### Administrators (`/admin`)

| Section | What you can do |
| --- | --- |
| Overview | KPI cards (total sales in ₹ excluding cancelled orders, orders, customers, products), orders by status, low-stock alerts, recent orders, sales by category |
| Products | Search, filter and sort; add / edit (MRP, discount % and selling price kept in sync, stock, up to 8 image URLs, specifications, highlights, tags, Featured / Trending / Deal / Visible flags); delete with confirmation |
| Categories | Add / edit with an auto-generated URL slug, description, image and visibility; delete only when no products use the category |
| Inventory | Out-of-stock and low-stock (1–5) views with inline quantity updates |
| Orders | Filter by status, search by order number or customer, view items and delivery address, update status (Cancel restores stock; delivering a Cash on Delivery order marks it paid) |
| Customers | Search users, see order counts and amount spent, promote / demote admins (you cannot remove your own admin role) |
| Reviews | Browse all reviews, filter by stars, delete inappropriate ones (product rating recalculated) |

Only users with the `admin` role see the **Admin Dashboard** link. Everyone registers as a customer;
the first administrator is created with a script (see [Create an administrator](#5-create-an-administrator)).

## Demo payment disclaimer

**Shopera does not process real payments.** Checkout offers *Demo UPI* and *Demo Card*, which
simulate a successful payment and create a reference such as `DEMO-UPI-1A2B3C4D`, and *Cash on
Delivery*. No card numbers, UPI IDs or bank details are collected, no money is charged, and no
financial transaction takes place. The checkout page shows this clearly.

The code checks for optional Razorpay **test** keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
They are not configured, so only the demo methods are offered.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, JavaScript (ES modules), React Router 7, Context API, Axios |
| Styling | Custom CSS design system (design tokens, no CSS framework), Lucide React icons |
| Backend | Node.js 18+ (developed on Node 22), Express 5, REST API |
| Database | MongoDB Atlas with Mongoose 9 (schemas, validation, indexes, transactions) |
| Auth | JSON Web Tokens (HS256, Bearer header), bcrypt password hashing (12 rounds) |
| Security | Helmet security headers, CORS allow-list, rate limiting, NoSQL-operator sanitising, central error handler |
| Testing | Node's built-in test runner (`node --test`), end to end against the real database |

## Project structure

```
Shopera/
├── client/                         React + Vite storefront and admin dashboard (port 5173)
│   ├── public/                     favicon
│   └── src/
│       ├── assets/                 image fallback
│       ├── components/             Header, NavBar, MenuDrawer, AccountMenu, Footer, ProductCard, ProductRail,
│       │                           ProtectedRoute, AdminRoute, StatusStates, SafeImage, Icons (Lucide)
│       │   ├── home/               hero carousel, category grid, promos, trust strip, deal countdown
│       │   ├── listing/            filter panel, pagination
│       │   ├── product/            image gallery, reviews
│       │   ├── account/            address form and card
│       │   ├── cart/               price summary
│       │   └── admin/              shared admin UI (modal, tables, pager), product form
│       ├── context/                Auth, Cart, Wishlist, Toast providers
│       ├── hooks/                  useFetch, useLocalStorage
│       ├── layouts/                MainLayout (header, nav, footer)
│       ├── pages/                  Home, ProductList, ProductDetail, Cart, Wishlist, Help, NotFound,
│       │                           auth/, account/, checkout/, orders/, admin/ (7 sections, lazy-loaded)
│       ├── services/               api.js (Axios + JWT), catalogService, accountService, adminService
│       ├── styles/                 design tokens and page styles (admin.css loads with the dashboard)
│       └── utils/                  ₹ formatting, order status helpers
├── server/                         Express REST API (port 5000)
│   ├── config/                     env.js (the only file that reads process.env), db.js (Atlas connection)
│   ├── controllers/                auth, profile, product, category, cart, wishlist, review, order, admin
│   ├── data/catalog.js             sample catalogue: 14 categories, 53 products
│   ├── middleware/                 auth (protect, authorize), error handler, body sanitiser
│   ├── models/                     User, Category, Product, Cart, Wishlist, Review, Order
│   ├── routes/                     one router per resource + admin router
│   ├── scripts/                    seed.js, makeAdmin.js
│   ├── tests/api.test.js           end-to-end API test suite
│   ├── utils/                      helpers, pricing, serializers
│   ├── app.js                      Express app (middleware + routes)
│   ├── server.js                   entry point: check config → connect database → listen
│   └── .env.example                environment variable names (placeholders only)
├── PROJECT_CONTEXT.md              detailed build log, phase history and verification results
└── package.json                    root scripts that run both apps
```

## Getting started

### 1. Requirements

- Node.js 18 or newer
- A MongoDB Atlas cluster (a free M0 cluster is enough) with a **replica set**, because orders use
  transactions. Add your machine's IP address to the Atlas *Network Access* list.

### 2. Install dependencies

```bash
npm run install:all        # root, server and client
```

### 3. Configure environment variables

Copy the example file and fill in your own values:

```bash
cp server/.env.example server/.env
```

`server/.env` is git-ignored and must never be committed. Example with **placeholders only**:

```ini
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<db-user>:<db-password>@<cluster-host>/shopera?retryWrites=true&w=majority
JWT_SECRET=<a-random-string-of-at-least-32-characters>
CLIENT_URL=http://localhost:5173
# Optional
# JWT_EXPIRES_IN=7d
# RAZORPAY_KEY_ID=<razorpay-test-key-id>
# RAZORPAY_KEY_SECRET=<razorpay-test-key-secret>
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string (database `shopera`) |
| `JWT_SECRET` | Yes (32+ characters) | Signs login tokens. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `PORT` | No (`5000`) | API port |
| `CLIENT_URL` | No (`http://localhost:5173`) | The only browser origin allowed by CORS |
| `NODE_ENV` | No (`development`) | `development`, `test` or `production` |
| `JWT_EXPIRES_IN` | No (`7d`) | Login session length |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | No | Razorpay **test** keys; without them checkout offers demo payments only |

The client needs no environment variables: in development Vite proxies `/api` to the API on port 5000.

### 4. Load the sample catalogue

```bash
npm run seed               # 14 categories + 53 products; safe to run again (updates, never duplicates)
```

### 5. Create an administrator

Register an account on the website, then promote it:

```bash
npm run make-admin --prefix server -- you@example.com            # make admin
npm run make-admin --prefix server -- you@example.com --revoke   # back to customer
```

After that, admins can promote other users from **Admin Dashboard → Customers**.

### 6. Run the app

```bash
npm run dev                # API on :5000 and storefront on :5173
```

- Storefront: http://localhost:5173
- Admin dashboard: http://localhost:5173/admin
- API health check: http://localhost:5000/api/health

Run them separately with `npm run server` and `npm run client`.

### Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Run the API test suite against the configured Atlas database (creates and then deletes its own test data) |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start --prefix server` | Start the API without auto-reload |

## Database models

| Model | Key fields | Notes |
| --- | --- | --- |
| **User** | name, email (unique), password (bcrypt hash, never returned), phone, addresses[], role (`customer` / `admin`), isActive | Registration always creates a customer; up to 10 addresses with exactly one default |
| **Category** | name, slug (unique), description, image, sortOrder, isActive | Cannot be deleted while products use it |
| **Product** | name, slug (unique), brand, category → Category, price, mrp, stock, images[], shortDescription, description, highlights[], specifications (map), tags[], rating, numRatings, ratingsAreDemo, isFeatured, isBestSeller, isDeal, isActive | Discount % is derived from price and MRP; MRP ≥ price is validated |
| **Cart** | user → User (unique), items[{ product, quantity }] | Totals are recalculated from current prices on every read |
| **Wishlist** | user → User (unique), products[] | Duplicates prevented with `$addToSet` |
| **Review** | product, user, rating 1–5, comment, isVerifiedPurchase | One review per customer per product; recalculates the product rating |
| **Order** | orderNumber, user, items[] (price snapshot), shippingAddress, itemsTotal, discount, shippingFee, totalAmount, paymentMethod, paymentStatus, isDemoPayment, estimatedDelivery, status, statusHistory[], cancelReason | Created, cancelled and status-updated inside MongoDB transactions |

## REST API reference

Base URL: `http://localhost:5000/api`. Protected routes need `Authorization: Bearer <token>`.
Errors always look like `{ "success": false, "message": "...", "errors"?: [{ "field", "message" }] }`.

**Access:** Public = anyone · User = signed in · Owner = the signed-in owner (others get 404) · Admin = admin role (customers get 403).

### Auth & profile

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a customer account → `{ token, user }` |
| POST | `/auth/login` | Public | Sign in → `{ token, user }` |
| GET | `/auth/me` | User | Current user |
| PUT | `/auth/profile` | User | Update name and phone (email and role cannot be changed here) |
| POST | `/auth/addresses` | User | Add an address |
| PUT | `/auth/addresses/:addressId` | Owner | Edit an address |
| DELETE | `/auth/addresses/:addressId` | Owner | Delete an address |
| PUT | `/auth/addresses/:addressId/default` | Owner | Make it the default address |

### Catalogue

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | API and database status |
| GET | `/home` | Public | All homepage rails in one request |
| GET | `/products` | Public | List with `q`, `category`, `minPrice`, `maxPrice`, `rating`, `deals`, `bestsellers`, `featured`, `inStock`, `sort`, `page`, `limit` |
| GET | `/products/:id` | Public | Product by id or slug, plus related products |
| POST | `/products` | Admin | Create a product |
| PUT | `/products/:id` | Admin | Update a product |
| DELETE | `/products/:id` | Admin | Delete a product (also its reviews and cart / wishlist entries) |
| GET | `/categories` | Public | Visible categories with product counts |
| GET | `/categories/:id` | Public | Category by id or slug |
| POST | `/categories` | Admin | Create (slug generated from the name) |
| PUT | `/categories/:id` | Admin | Update |
| DELETE | `/categories/:id` | Admin | Delete (400 while products still use it) |
| GET | `/reviews/:productId` | Public | Reviews and rating summary (paginated) |
| POST | `/reviews` | User | `{ productId, rating, comment }` |

### Cart, wishlist & orders

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/cart` | User | Cart with live prices and totals |
| POST | `/cart` | User | Add `{ productId, quantity }` |
| PUT | `/cart/:productId` | User | Set `{ quantity }` |
| DELETE | `/cart/:productId` | User | Remove an item |
| DELETE | `/cart` | User | Empty the cart |
| GET | `/wishlist` | User | Saved products |
| POST | `/wishlist` | User | Add `{ productId }` |
| DELETE | `/wishlist/:productId` | User | Remove |
| GET | `/orders/payment-options` | User | Available (demo) payment methods |
| GET | `/orders` | User | My orders, newest first |
| GET | `/orders/:id` | Owner / Admin | One order |
| POST | `/orders` | User | `{ addressId or shippingAddress, paymentMethod, items? }`; uses the cart when `items` is omitted. Prices and totals are computed by the server |
| PUT | `/orders/:id/cancel` | Owner | `{ reason? }`; only while Placed or Confirmed; restores stock |

### Admin (all routes: Admin)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/stats` | Sales (excluding cancelled orders), order counts by status, customers, products, low-stock list, recent orders, category summary |
| GET | `/admin/products` | All products including hidden ones; `q`, `category`, `stock` (`out`, `low`, `attention`, `in`), `status`, `sort`, `page`, `limit` |
| PATCH | `/admin/products/:id/stock` | `{ stock }` quick inventory update |
| GET | `/admin/categories` | All categories including hidden ones, with product counts |
| GET | `/admin/orders` | All orders; `status`, `q` (order number, customer name or email), `page`, `limit` |
| PUT | `/admin/orders/:id/status` | `{ status, note? }`; forward-only; Cancelled restores stock; Delivered + COD marks it paid |
| GET | `/admin/users` | Users (no password hashes) with join date, order count and amount spent |
| PUT | `/admin/users/:id/role` | `{ role: "customer" or "admin" }`; you cannot demote yourself |
| GET | `/admin/reviews` | All reviews with product and reviewer; `q`, `rating`, `page`, `limit` |
| DELETE | `/admin/reviews/:id` | Delete a review and recalculate the product rating |

## Security

- Passwords are hashed with bcrypt (12 rounds) and never returned by the API.
- JWTs are verified with a pinned algorithm (HS256), and the user is reloaded from the database on
  every request, so role changes and disabled accounts take effect immediately.
- Every write and admin endpoint is protected on the server, regardless of what the UI shows.
- Carts, wishlists, addresses and orders are always scoped to the signed-in user; another user's
  resources return 404.
- JSON bodies are stripped of MongoDB operator keys (`$ne`, `$gt`, …) and `__proto__`; every query
  value is converted to a string, number or ObjectId first, and search text is regex-escaped.
- Error responses never include stack traces; unexpected errors return a generic message.
- Helmet security headers, a CORS allow-list (only `CLIENT_URL`), a 1 MB body limit, and rate limits
  (stricter on login and registration).
- Secrets live only in `server/.env`, which is git-ignored; the repository contains variable names only.

## Testing

```bash
npm test
```

The suite starts its own copy of the API on a random port, runs **92 tests in 16 suites** against
MongoDB Atlas, and deletes every user, order, review, product and category it created, so the 14
seeded categories and 53 products stay intact. It covers health, catalogue queries, registration
and login, JWT handling, admin authorization, cart, wishlist, orders (transactions, rollback,
overselling), reviews, profile and addresses, checkout security and data isolation, the admin
dashboard API, and security hardening (NoSQL injection, forged tokens, headers, CORS, error output).

## License

Portfolio project. Product photos are used under the [Unsplash License](https://unsplash.com/license);
all brand names are fictional.
