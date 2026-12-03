/**
 * End-to-end API tests against the real MongoDB Atlas database.
 *
 *   npm test        (from the server folder, or the project root)
 *
 * - Starts its own copy of the API on a random free port (no need to stop `npm run dev`).
 * - Requires the database to be seeded first (npm run seed).
 * - Creates throwaway users (*@shopera.test), a test category and a test product,
 *   then deletes everything it created in the `after` hook - even if tests fail.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test'; // quiet request logging; must be set before the app is imported

const runId = crypto.randomBytes(4).toString('hex');
const email = (name) => `test.${runId}.${name}@shopera.test`;
const PASSWORD = `Pw${crypto.randomBytes(6).toString('hex')}9`; // random each run, meets the password rules

let server;
let baseUrl;
let models;
let db;

/** Small fetch wrapper: returns { status, body }. */
async function api(method, path, { token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// Shared state between the ordered tests below.
const state = {};
const address = {
  fullName: 'Test Customer',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '411001',
};

before(async () => {
  const { default: app } = await import('../app.js');
  db = await import('../config/db.js');
  models = {
    User: (await import('../models/User.js')).default,
    Product: (await import('../models/Product.js')).default,
    Category: (await import('../models/Category.js')).default,
    Cart: (await import('../models/Cart.js')).default,
    Wishlist: (await import('../models/Wishlist.js')).default,
    Review: (await import('../models/Review.js')).default,
    Order: (await import('../models/Order.js')).default,
  };
  await db.connectDB();
  await Promise.all(Object.values(models).map((m) => m.init())); // ensure unique indexes exist
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  // Clean up everything this run created.
  const { User, Product, Category, Cart, Wishlist, Review, Order } = models || {};
  if (User) {
    const users = await User.find({ email: new RegExp(`^test\\.${runId}\\.`) }).select('_id').lean();
    const ids = users.map((u) => u._id);
    await Promise.all([
      Cart.deleteMany({ user: { $in: ids } }),
      Wishlist.deleteMany({ user: { $in: ids } }),
      Review.deleteMany({ user: { $in: ids } }),
      Order.deleteMany({ user: { $in: ids } }),
      Product.deleteMany({ slug: new RegExp(`^test-${runId}`) }),
      Category.deleteMany({ slug: new RegExp(`^test-${runId}`) }),
    ]);
    await User.deleteMany({ _id: { $in: ids } });
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  if (db) await db.disconnectDB();
});

// ---------------------------------------------------------------------------
describe('1. Health and database', () => {
  it('reports the database as connected', async () => {
    const { status, body } = await api('GET', '/health');
    assert.equal(status, 200);
    assert.equal(body.database, 'connected');
  });
});

describe('2. Categories API (public)', () => {
  it('lists active categories with product counts', async () => {
    const { status, body } = await api('GET', '/categories');
    assert.equal(status, 200);
    assert.ok(body.data.length >= 14, 'expected the 14 seeded categories');
    assert.ok(body.data.every((c) => typeof c.productCount === 'number'));
    state.category = body.data.find((c) => c.slug === 'electronics');
    assert.ok(state.category, 'electronics category should exist (run npm run seed)');
  });

  it('gets one category by slug and by id', async () => {
    const bySlug = await api('GET', '/categories/electronics');
    assert.equal(bySlug.status, 200);
    const byId = await api('GET', `/categories/${state.category.id}`);
    assert.equal(byId.status, 200);
    assert.equal(byId.body.data.slug, 'electronics');
  });

  it('returns 404 for an unknown category', async () => {
    assert.equal((await api('GET', '/categories/does-not-exist')).status, 404);
  });
});

describe('3. Products API (public)', () => {
  it('lists products with pagination info', async () => {
    const { status, body } = await api('GET', '/products?limit=5&page=2');
    assert.equal(status, 200);
    assert.equal(body.count, 5);
    assert.equal(body.page, 2);
    assert.ok(body.total >= 25, 'expected at least 25 seeded products');
    assert.equal(body.pages, Math.ceil(body.total / 5));
    const p = body.data[0];
    for (const field of ['id', 'name', 'slug', 'price', 'mrp', 'discountPercent', 'images', 'category', 'categoryName', 'inStock']) {
      assert.ok(field in p, `product should have "${field}"`);
    }
  });

  it('searches by keyword', async () => {
    const { body } = await api('GET', '/products?q=headphones');
    assert.ok(body.total >= 1);
    assert.ok(body.data.some((p) => /headphones/i.test(p.name)));
  });

  it('treats regex characters in search as plain text', async () => {
    const { status, body } = await api('GET', `/products?q=${encodeURIComponent('.*(')}`);
    assert.equal(status, 200);
    assert.equal(body.total, 0);
  });

  it('filters by category', async () => {
    const { body } = await api('GET', '/products?category=books-stationery&limit=100');
    assert.ok(body.total >= 1);
    assert.ok(body.data.every((p) => p.category === 'books-stationery'));
  });

  it('filters by price range', async () => {
    const { body } = await api('GET', '/products?minPrice=1000&maxPrice=3000&limit=100');
    assert.ok(body.total >= 1);
    assert.ok(body.data.every((p) => p.price >= 1000 && p.price <= 3000));
  });

  it('rejects minPrice greater than maxPrice', async () => {
    assert.equal((await api('GET', '/products?minPrice=500&maxPrice=100')).status, 400);
  });

  it('sorts by price (low to high and high to low)', async () => {
    const asc = (await api('GET', '/products?sort=price_asc&limit=100')).body.data.map((p) => p.price);
    assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
    const desc = (await api('GET', '/products?sort=price_desc&limit=100')).body.data.map((p) => p.price);
    assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
  });

  it('search also matches category names', async () => {
    const { body } = await api('GET', '/products?q=furniture&limit=100');
    assert.ok(body.total >= 1);
    assert.ok(body.data.some((p) => p.category === 'furniture-home-decor'));
  });

  it('sorts by featured (featured products first)', async () => {
    const { status, body } = await api('GET', '/products?sort=featured&limit=100');
    assert.equal(status, 200);
    const flags = body.data.map((p) => Boolean(p.isFeatured));
    assert.deepEqual(flags, [...flags].sort((a, b) => Number(b) - Number(a)));
  });

  it('returns homepage sections including featured and special offers', async () => {
    const { status, body } = await api('GET', '/home');
    assert.equal(status, 200);
    for (const key of ['featured', 'deals', 'trending', 'bestSellers', 'newArrivals', 'recommended', 'specialOffers']) {
      assert.ok(Array.isArray(body.data[key]) && body.data[key].length > 0, `${key} should not be empty`);
    }
    const offers = body.data.specialOffers.map((p) => p.discountPercent);
    assert.ok(offers.every((d) => d > 0));
    assert.deepEqual(offers, [...offers].sort((a, b) => b - a));
  });

  it('gets one product by slug and by id, with related products', async () => {
    const bySlug = await api('GET', '/products/auralis-studio-wireless-headphones');
    assert.equal(bySlug.status, 200);
    assert.ok(bySlug.body.data.specifications);
    assert.ok(Array.isArray(bySlug.body.related));
    const byId = await api('GET', `/products/${bySlug.body.data.id}`);
    assert.equal(byId.status, 200);
    assert.equal(byId.body.data.slug, 'auralis-studio-wireless-headphones');
  });

  it('returns 404 for an unknown product', async () => {
    assert.equal((await api('GET', '/products/not-a-real-product')).status, 404);
  });

  it('serves the homepage rails', async () => {
    const { status, body } = await api('GET', '/home');
    assert.equal(status, 200);
    for (const rail of ['deals', 'trending', 'bestSellers', 'newArrivals', 'recommended']) {
      assert.ok(body.data[rail].length > 0, `${rail} should not be empty`);
    }
  });
});

describe('4. Registration', () => {
  it('rejects invalid input with field errors', async () => {
    const { status, body } = await api('POST', '/auth/register', {
      body: { name: 'A', email: 'not-an-email', password: 'short', confirmPassword: 'different' },
    });
    assert.equal(status, 400);
    const fields = body.errors.map((e) => e.field);
    assert.ok(fields.includes('name') && fields.includes('email') && fields.includes('password'));
  });

  it('registers a customer and ignores an attempt to self-assign admin', async () => {
    const { status, body } = await api('POST', '/auth/register', {
      body: { name: 'Test Customer', email: email('customer'), password: PASSWORD, confirmPassword: PASSWORD, role: 'admin' },
    });
    assert.equal(status, 201);
    assert.ok(body.token);
    assert.equal(body.user.role, 'customer');
    assert.equal(body.user.password, undefined, 'password must never be returned');
    state.customerToken = body.token;
    state.customerId = body.user.id;
  });

  it('stores only a bcrypt hash of the password', async () => {
    const user = await models.User.findById(state.customerId).select('+password').lean();
    assert.notEqual(user.password, PASSWORD);
    assert.match(user.password, /^\$2[aby]\$12\$/);
  });

  it('refuses a duplicate email', async () => {
    const { status } = await api('POST', '/auth/register', {
      body: { name: 'Someone Else', email: email('customer').toUpperCase(), password: PASSWORD },
    });
    assert.equal(status, 409);
  });

  it('registers a second customer and a future admin', async () => {
    const other = await api('POST', '/auth/register', { body: { name: 'Other Customer', email: email('other'), password: PASSWORD } });
    assert.equal(other.status, 201);
    state.otherToken = other.body.token;
    const admin = await api('POST', '/auth/register', { body: { name: 'Test Admin', email: email('admin'), password: PASSWORD } });
    assert.equal(admin.status, 201);
    assert.equal(admin.body.user.role, 'customer', 'new accounts are never admins');
    state.adminToken = admin.body.token;
    state.adminId = admin.body.user.id;
  });
});

describe('5. Login', () => {
  it('rejects a wrong password with a generic message', async () => {
    const { status, body } = await api('POST', '/auth/login', { body: { email: email('customer'), password: 'Wrong12345' } });
    assert.equal(status, 401);
    assert.equal(body.message, 'Invalid email or password');
  });

  it('rejects an unknown email with the same message', async () => {
    const { status, body } = await api('POST', '/auth/login', { body: { email: email('nobody'), password: PASSWORD } });
    assert.equal(status, 401);
    assert.equal(body.message, 'Invalid email or password');
  });

  it('logs in with correct credentials (email is case-insensitive)', async () => {
    const { status, body } = await api('POST', '/auth/login', { body: { email: email('customer').toUpperCase(), password: PASSWORD } });
    assert.equal(status, 200);
    assert.ok(body.token);
    state.customerToken = body.token;
  });
});

describe('6. JWT authentication and protected routes', () => {
  it('GET /auth/me needs a token', async () => {
    assert.equal((await api('GET', '/auth/me')).status, 401);
  });

  it('rejects a tampered token', async () => {
    const tampered = `${state.customerToken.slice(0, -4)}abcd`;
    assert.equal((await api('GET', '/auth/me', { token: tampered })).status, 401);
  });

  it('returns the profile for a valid token', async () => {
    const { status, body } = await api('GET', '/auth/me', { token: state.customerToken });
    assert.equal(status, 200);
    assert.equal(body.user.email, email('customer'));
  });

  it('cart, wishlist and orders all require sign-in', async () => {
    for (const path of ['/cart', '/wishlist', '/orders']) {
      assert.equal((await api('GET', path)).status, 401, `${path} should need a token`);
    }
  });
});

describe('7. Admin authorization (products and categories)', () => {
  it('blocks guests (401) and customers (403) from admin actions', async () => {
    const body = { name: 'Nope', brand: 'X', category: 'electronics', price: 1, mrp: 1, images: ['x'], description: 'x' };
    assert.equal((await api('POST', '/products', { body })).status, 401);
    assert.equal((await api('POST', '/products', { token: state.customerToken, body })).status, 403);
    assert.equal((await api('POST', '/categories', { token: state.customerToken, body: { name: 'Nope' } })).status, 403);
  });

  it('allows an admin after promotion', async () => {
    await models.User.updateOne({ _id: state.adminId }, { role: 'admin' }); // what `npm run make-admin` does
    const { status, body } = await api('POST', '/categories', {
      token: state.adminToken,
      body: { name: `Test ${runId} Gadgets`, slug: `test-${runId}-gadgets`, description: 'Temporary test category' },
    });
    assert.equal(status, 201);
    state.testCategoryId = body.data.id;
  });

  it('validates products (MRP must be at least the price)', async () => {
    const { status } = await api('POST', '/products', {
      token: state.adminToken,
      body: { name: 'Bad', brand: 'T', category: state.testCategoryId, price: 500, mrp: 400, images: ['https://example.com/a.jpg'], description: 'x' },
    });
    assert.equal(status, 400);
  });

  it('creates, updates and reads a product as admin', async () => {
    const created = await api('POST', '/products', {
      token: state.adminToken,
      body: {
        name: 'Test Gadget',
        slug: `test-${runId}-gadget`,
        brand: 'TestBrand',
        category: state.testCategoryId,
        price: 400,
        mrp: 500,
        stock: 3,
        images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e'],
        description: 'A temporary product created by the automated tests.',
        specifications: { Colour: 'Black' },
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.discountPercent, 20);
    state.productId = created.body.data.id;

    const updated = await api('PUT', `/products/${state.productId}`, { token: state.adminToken, body: { price: 450, role: 'ignored' } });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.price, 450);
  });

  it('refuses to delete a category that still has products', async () => {
    assert.equal((await api('DELETE', `/categories/${state.testCategoryId}`, { token: state.adminToken })).status, 400);
  });
});

describe('8. Cart API', () => {
  it('adds a product', async () => {
    const { status, body } = await api('POST', '/cart', { token: state.customerToken, body: { productId: state.productId, quantity: 2 } });
    assert.equal(status, 201);
    assert.equal(body.data.items.length, 1);
    assert.equal(body.data.subtotal, 900);
  });

  it('refuses more than the available stock', async () => {
    const { status } = await api('POST', '/cart', { token: state.customerToken, body: { productId: state.productId, quantity: 2 } });
    assert.equal(status, 400);
  });

  it('updates the quantity and recalculates totals', async () => {
    const { status, body } = await api('PUT', `/cart/${state.productId}`, { token: state.customerToken, body: { quantity: 3 } });
    assert.equal(status, 200);
    assert.equal(body.data.items[0].quantity, 3);
    assert.equal(body.data.subtotal, 1350);
    assert.equal(body.data.itemsTotal, 1500);
    assert.equal(body.data.discount, 150);
    assert.equal(body.data.shippingFee, 0);
  });

  it('rejects an invalid product id and quantity above stock', async () => {
    assert.equal((await api('POST', '/cart', { token: state.customerToken, body: { productId: 'abc' } })).status, 400);
    assert.equal((await api('PUT', `/cart/${state.productId}`, { token: state.customerToken, body: { quantity: 5 } })).status, 400);
  });

  it('removes a product', async () => {
    const { status, body } = await api('DELETE', `/cart/${state.productId}`, { token: state.customerToken });
    assert.equal(status, 200);
    assert.equal(body.data.items.length, 0);
  });

  it('keeps carts separate per user', async () => {
    await api('POST', '/cart', { token: state.customerToken, body: { productId: state.productId, quantity: 1 } });
    const other = await api('GET', '/cart', { token: state.otherToken });
    assert.equal(other.body.data.items.length, 0);
    await api('DELETE', `/cart/${state.productId}`, { token: state.customerToken });
  });
});

describe('9. Wishlist API', () => {
  it('adds a product only once', async () => {
    await api('POST', '/wishlist', { token: state.customerToken, body: { productId: state.productId } });
    const { status, body } = await api('POST', '/wishlist', { token: state.customerToken, body: { productId: state.productId } });
    assert.equal(status, 201);
    assert.equal(body.data.count, 1);
  });

  it('lists and removes products', async () => {
    const list = await api('GET', '/wishlist', { token: state.customerToken });
    assert.equal(list.body.data.products[0].id, state.productId);
    const removed = await api('DELETE', `/wishlist/${state.productId}`, { token: state.customerToken });
    assert.equal(removed.body.data.count, 0);
  });
});

describe('10. Orders API', () => {
  it('refuses an order with an empty cart', async () => {
    const { status } = await api('POST', '/orders', { token: state.customerToken, body: { paymentMethod: 'cod', shippingAddress: address } });
    assert.equal(status, 400);
  });

  it('refuses Razorpay (not configured) and unknown payment methods', async () => {
    const { status } = await api('POST', '/orders', {
      token: state.customerToken,
      body: { paymentMethod: 'razorpay', shippingAddress: address, items: [{ productId: state.productId, quantity: 1 }] },
    });
    assert.equal(status, 400);
  });

  it('rolls back stock when the order is invalid (transaction)', async () => {
    await api('POST', '/cart', { token: state.customerToken, body: { productId: state.productId, quantity: 2 } });
    const { status } = await api('POST', '/orders', {
      token: state.customerToken,
      body: { paymentMethod: 'cod', shippingAddress: { ...address, pincode: '12' } },
    });
    assert.equal(status, 400);
    const product = await models.Product.findById(state.productId).lean();
    assert.equal(product.stock, 3, 'stock must be unchanged after a failed order');
  });

  it('places an order from the cart: prices from the DB, stock reduced, cart emptied', async () => {
    const { status, body } = await api('POST', '/orders', {
      token: state.customerToken,
      body: { paymentMethod: 'cod', shippingAddress: address, items: undefined },
    });
    assert.equal(status, 201);
    const order = body.data;
    assert.match(order.orderNumber, /^SHP-\d{6}-[0-9A-F]{6}$/);
    assert.equal(order.status, 'Placed');
    assert.equal(order.paymentStatus, 'pending');
    assert.equal(order.items[0].price, 450);
    assert.equal(order.totalAmount, 900);
    state.orderId = order._id;

    const product = await models.Product.findById(state.productId).lean();
    assert.equal(product.stock, 1);
    const cart = await api('GET', '/cart', { token: state.customerToken });
    assert.equal(cart.body.data.items.length, 0);
  });

  it('prevents overselling', async () => {
    const { status } = await api('POST', '/orders', {
      token: state.customerToken,
      body: { paymentMethod: 'demo', shippingAddress: address, items: [{ productId: state.productId, quantity: 2 }] },
    });
    assert.equal(status, 409);
  });

  it('lists my orders and shows an order to its owner', async () => {
    const list = await api('GET', '/orders', { token: state.customerToken });
    assert.equal(list.status, 200);
    assert.equal(list.body.total, 1);
    const one = await api('GET', `/orders/${state.orderId}`, { token: state.customerToken });
    assert.equal(one.status, 200);
  });

  it("hides another customer's order (404) but shows it to an admin", async () => {
    assert.equal((await api('GET', `/orders/${state.orderId}`, { token: state.otherToken })).status, 404);
    assert.equal((await api('GET', `/orders/${state.orderId}`, { token: state.adminToken })).status, 200);
    const all = await api('GET', '/orders?scope=all', { token: state.adminToken });
    assert.ok(all.body.data.some((o) => o._id === state.orderId));
    const otherScope = await api('GET', '/orders?scope=all', { token: state.otherToken });
    assert.equal(otherScope.body.total, 0, 'customers cannot use scope=all');
  });
});

describe('11. Reviews API', () => {
  it('lists reviews publicly', async () => {
    const { status, body } = await api('GET', `/reviews/${state.productId}`);
    assert.equal(status, 200);
    assert.equal(body.total, 0);
  });

  it('requires sign-in and validates the rating', async () => {
    assert.equal((await api('POST', '/reviews', { body: { productId: state.productId, rating: 5, comment: 'Great gadget overall.' } })).status, 401);
    const bad = await api('POST', '/reviews', { token: state.customerToken, body: { productId: state.productId, rating: 7, comment: 'Great gadget overall.' } });
    assert.equal(bad.status, 400);
  });

  it('creates a review and recalculates the product rating', async () => {
    const { status, body } = await api('POST', '/reviews', {
      token: state.customerToken,
      body: { productId: state.productId, rating: 4, comment: 'Solid build quality and good value.' },
    });
    assert.equal(status, 201);
    assert.equal(body.data.isVerifiedPurchase, false, 'order is not delivered yet');
    const product = await api('GET', `/products/${state.productId}`);
    assert.equal(product.body.data.rating, 4);
    assert.equal(product.body.data.numRatings, 1);
    assert.equal(product.body.data.ratingsAreDemo, false);
  });

  it('allows only one review per customer per product', async () => {
    const { status } = await api('POST', '/reviews', {
      token: state.customerToken,
      body: { productId: state.productId, rating: 5, comment: 'Trying to review a second time.' },
    });
    assert.equal(status, 409);
  });
});

describe('12. Profile and address book', () => {
  it('updates name and phone, ignores email/role changes', async () => {
    const { status, body } = await api('PUT', '/auth/profile', {
      token: state.customerToken,
      body: { name: '  Priya Sharma ', phone: '9123456780', email: 'hacker@evil.test', role: 'admin' },
    });
    assert.equal(status, 200);
    assert.equal(body.user.name, 'Priya Sharma');
    assert.equal(body.user.phone, '9123456780');
    assert.equal(body.user.email, email('customer'));
    assert.equal(body.user.role, 'customer');
  });

  it('validates profile input and requires sign-in', async () => {
    assert.equal((await api('PUT', '/auth/profile', { token: state.customerToken, body: { phone: '12345' } })).status, 400);
    assert.equal((await api('PUT', '/auth/profile', { token: state.customerToken, body: { name: 'A' } })).status, 400);
    assert.equal((await api('PUT', '/auth/profile', { body: { name: 'Nobody' } })).status, 401);
  });

  it('adds addresses - the first becomes the default', async () => {
    const first = await api('POST', '/auth/addresses', { token: state.customerToken, body: { ...address, label: 'Home' } });
    assert.equal(first.status, 201);
    state.homeAddressId = first.body.addressId;
    const second = await api('POST', '/auth/addresses', {
      token: state.customerToken,
      body: { ...address, label: 'Work', line1: '5th Floor, Tech Park', city: 'Bengaluru', state: 'Karnataka', pincode: '560103' },
    });
    assert.equal(second.status, 201);
    state.workAddressId = second.body.addressId;
    const list = second.body.user.addresses;
    assert.equal(list.length, 2);
    assert.equal(list.find((a) => a.id === state.homeAddressId).isDefault, true);
    assert.equal(list.filter((a) => a.isDefault).length, 1);
  });

  it('rejects invalid addresses', async () => {
    const bad = await api('POST', '/auth/addresses', { token: state.customerToken, body: { ...address, pincode: '012345', label: 'Castle' } });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.errors.some((e) => e.field === 'pincode'));
    assert.ok(bad.body.errors.some((e) => e.field === 'label'));
  });

  it('edits an address and switches the default', async () => {
    const edit = await api('PUT', `/auth/addresses/${state.workAddressId}`, {
      token: state.customerToken,
      body: { ...address, label: 'Work', line1: '7th Floor, Tech Park', city: 'Bengaluru', state: 'Karnataka', pincode: '560103' },
    });
    assert.equal(edit.status, 200);
    assert.equal(edit.body.user.addresses.find((a) => a.id === state.workAddressId).line1, '7th Floor, Tech Park');

    const def = await api('PUT', `/auth/addresses/${state.workAddressId}/default`, { token: state.customerToken });
    assert.equal(def.status, 200);
    const defaults = def.body.user.addresses.filter((a) => a.isDefault);
    assert.deepEqual(defaults.map((a) => a.id), [state.workAddressId]);
  });

  it("cannot touch another customer's address (404)", async () => {
    assert.equal((await api('PUT', `/auth/addresses/${state.homeAddressId}/default`, { token: state.otherToken })).status, 404);
    assert.equal((await api('DELETE', `/auth/addresses/${state.homeAddressId}`, { token: state.otherToken })).status, 404);
  });

  it('deletes the default address and promotes another one', async () => {
    const extra = await api('POST', '/auth/addresses', { token: state.customerToken, body: { ...address, label: 'Other', isDefault: true } });
    const extraId = extra.body.addressId;
    assert.equal(extra.body.user.addresses.find((a) => a.id === extraId).isDefault, true);
    const del = await api('DELETE', `/auth/addresses/${extraId}`, { token: state.customerToken });
    assert.equal(del.status, 200);
    assert.equal(del.body.user.addresses.length, 2);
    assert.equal(del.body.user.addresses.filter((a) => a.isDefault).length, 1);
  });
});

describe('13. Checkout security, data isolation and cancellation', () => {
  it('admin restocks the test product (setup)', async () => {
    const { status } = await api('PUT', `/products/${state.productId}`, { token: state.adminToken, body: { stock: 5 } });
    assert.equal(status, 200);
  });

  it('describes the available (demo) payment options', async () => {
    const { status, body } = await api('GET', '/orders/payment-options', { token: state.customerToken });
    assert.equal(status, 200);
    assert.equal(body.data.demoMode, true);
    assert.deepEqual(body.data.methods.map((m) => m.id).sort(), ['cod', 'demo_card', 'demo_upi']);
  });

  it('ignores tampered prices from the browser and charges database prices', async () => {
    const { status, body } = await api('POST', '/orders', {
      token: state.customerToken,
      body: {
        paymentMethod: 'demo_upi',
        addressId: state.homeAddressId,
        items: [{ productId: state.productId, quantity: 1, price: 1, mrp: 1, discount: 999 }],
        totalAmount: 1,
        itemsTotal: 1,
        shippingFee: 0,
      },
    });
    assert.equal(status, 201);
    const order = body.data;
    assert.equal(order.items[0].price, 450, 'price comes from MongoDB, not the request');
    assert.equal(order.items[0].mrp, 500);
    assert.equal(order.itemsTotal, 500);
    assert.equal(order.discount, 50);
    assert.equal(order.shippingFee, 40, 'below the free-delivery threshold');
    assert.equal(order.totalAmount, 490);
    assert.equal(order.status, 'Placed');
    assert.equal(order.paymentStatus, 'paid');
    assert.equal(order.isDemoPayment, true);
    assert.match(order.paymentRef.demoTransactionId, /^DEMO-UPI-[0-9A-F]{8}$/);
    assert.equal(order.shippingAddress.line1, address.line1, 'saved address copied onto the order');
    assert.ok(new Date(order.estimatedDelivery.from) < new Date(order.estimatedDelivery.to));
    state.demoOrderId = order._id;
  });

  it('decrements stock for the ordered quantity', async () => {
    const product = await models.Product.findById(state.productId).lean();
    assert.equal(product.stock, 4);
  });

  it("refuses an order to someone else's saved address", async () => {
    const { status } = await api('POST', '/orders', {
      token: state.otherToken,
      body: { paymentMethod: 'cod', addressId: state.homeAddressId, items: [{ productId: state.productId, quantity: 1 }] },
    });
    assert.equal(status, 404);
    assert.equal((await models.Product.findById(state.productId).lean()).stock, 4);
  });

  it("User B cannot view or cancel User A's order", async () => {
    assert.equal((await api('GET', `/orders/${state.demoOrderId}`, { token: state.otherToken })).status, 404);
    assert.equal((await api('PUT', `/orders/${state.demoOrderId}/cancel`, { token: state.otherToken })).status, 404);
    const list = await api('GET', '/orders', { token: state.otherToken });
    assert.ok(list.body.data.every((o) => o._id !== state.demoOrderId));
    const order = await models.Order.findById(state.demoOrderId).lean();
    assert.equal(order.status, 'Placed');
    assert.equal((await models.Product.findById(state.productId).lean()).stock, 4);
  });

  it("keeps carts separate: User B never sees User A's cart", async () => {
    await api('POST', '/cart', { token: state.customerToken, body: { productId: state.productId, quantity: 1 } });
    const other = await api('GET', '/cart', { token: state.otherToken });
    assert.ok(other.body.data.items.every((i) => i.product.id !== state.productId));
    assert.equal((await api('PUT', `/cart/${state.productId}`, { token: state.otherToken, body: { quantity: 2 } })).status, 404);
    const cleared = await api('DELETE', '/cart', { token: state.customerToken });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.data.items.length, 0);
  });

  it('lists orders newest first', async () => {
    const { body } = await api('GET', '/orders', { token: state.customerToken });
    const dates = body.data.map((o) => new Date(o.createdAt).getTime());
    assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
    assert.equal(body.data[0]._id, state.demoOrderId);
  });

  it('owner cancels the order: status Cancelled, stock restored, demo payment refunded', async () => {
    const { status, body } = await api('PUT', `/orders/${state.demoOrderId}/cancel`, {
      token: state.customerToken,
      body: { reason: 'Changed my mind' },
    });
    assert.equal(status, 200);
    assert.equal(body.data.status, 'Cancelled');
    assert.equal(body.data.paymentStatus, 'refunded');
    assert.equal(body.data.cancelReason, 'Changed my mind');
    assert.equal(body.data.statusHistory.at(-1).status, 'Cancelled');
    assert.equal((await models.Product.findById(state.productId).lean()).stock, 5);
  });

  it('cannot cancel twice, or cancel an order that has shipped', async () => {
    assert.equal((await api('PUT', `/orders/${state.demoOrderId}/cancel`, { token: state.customerToken })).status, 400);
    assert.equal((await models.Product.findById(state.productId).lean()).stock, 5, 'stock is not restored twice');

    await models.Order.updateOne({ _id: state.orderId }, { $set: { status: 'Shipped' } });
    assert.equal((await api('PUT', `/orders/${state.orderId}/cancel`, { token: state.customerToken })).status, 400);
  });
});

describe('14. Admin dashboard API (/api/admin)', () => {
  const ADMIN_ENDPOINTS = [
    ['GET', '/admin/stats'],
    ['GET', '/admin/products'],
    ['PATCH', '/admin/products/000000000000000000000000/stock', { stock: 1 }],
    ['GET', '/admin/categories'],
    ['GET', '/admin/orders'],
    ['PUT', '/admin/orders/000000000000000000000000/status', { status: 'Confirmed' }],
    ['GET', '/admin/users'],
    ['PUT', '/admin/users/000000000000000000000000/role', { role: 'admin' }],
    ['GET', '/admin/reviews'],
    ['DELETE', '/admin/reviews/000000000000000000000000'],
  ];

  it('blocks guests (401) and customers (403) from every admin endpoint', async () => {
    for (const [method, path, body] of ADMIN_ENDPOINTS) {
      assert.equal((await api(method, path, { body })).status, 401, `guest ${method} ${path}`);
      assert.equal((await api(method, path, { token: state.customerToken, body })).status, 403, `customer ${method} ${path}`);
    }
  });

  it('customers cannot promote themselves to admin', async () => {
    const { status } = await api('PUT', `/admin/users/${state.adminId}/role`, { token: state.customerToken, body: { role: 'customer' } });
    assert.equal(status, 403);
    const me = await api('GET', '/auth/me', { token: state.customerToken });
    assert.equal(me.body.user.role, 'customer');
  });

  it('returns dashboard statistics (revenue excludes cancelled orders)', async () => {
    const { status, body } = await api('GET', '/admin/stats', { token: state.adminToken });
    assert.equal(status, 200);
    const s = body.data;
    const [expected] = await models.Order.aggregate([{ $match: { status: { $ne: 'Cancelled' } } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]);
    assert.equal(s.totalSales, expected?.total || 0);
    assert.equal(s.totalOrders, await models.Order.countDocuments());
    assert.equal(s.totalProducts, await models.Product.countDocuments());
    assert.equal(s.totalCustomers, await models.User.countDocuments({ role: 'customer' }));
    assert.deepEqual(Object.keys(s.ordersByStatus), ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled']);
    assert.equal(Object.values(s.ordersByStatus).reduce((a, b) => a + b, 0), s.totalOrders);
    assert.equal(s.lowStockLimit, 5);
    assert.ok(s.lowStockProducts.every((p) => p.stock <= 5));
    assert.ok(s.lowStockProducts.some((p) => p.id === state.productId), 'test product (stock 5) is low stock');
    assert.ok(s.recentOrders.length > 0 && s.recentOrders.length <= 8);
    const cat = s.categorySummary.find((c) => c.id === state.testCategoryId);
    assert.equal(cat.products, 1);
    assert.equal(cat.unitsSold, 2, 'only the non-cancelled order counts');
    assert.equal(cat.sales, 900);
  });

  it('lists all orders with search and status filters', async () => {
    const all = await api('GET', `/admin/orders?q=${encodeURIComponent(email('customer'))}`, { token: state.adminToken });
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 2);
    assert.equal(all.body.data[0].user.email, email('customer'));
    const shipped = await api('GET', '/admin/orders?status=Shipped', { token: state.adminToken });
    assert.ok(shipped.body.data.length > 0 && shipped.body.data.every((o) => o.status === 'Shipped'));
    assert.ok(shipped.body.data.some((o) => o._id === state.orderId));
    assert.equal((await api('GET', '/admin/orders?status=Lost', { token: state.adminToken })).status, 400);
  });

  it('advances an order Placed → Confirmed → Shipped → Delivered (COD becomes paid)', async () => {
    const placed = await api('POST', '/orders', {
      token: state.customerToken,
      body: { paymentMethod: 'cod', addressId: state.homeAddressId, items: [{ productId: state.productId, quantity: 1 }] },
    });
    assert.equal(placed.status, 201);
    state.flowOrderId = placed.body.data._id;
    assert.equal((await models.Product.findById(state.productId).lean()).stock, 4);

    for (const next of ['Confirmed', 'Shipped', 'Delivered']) {
      const { status, body } = await api('PUT', `/admin/orders/${state.flowOrderId}/status`, { token: state.adminToken, body: { status: next } });
      assert.equal(status, 200, `move to ${next}`);
      assert.equal(body.data.status, next);
      assert.equal(body.data.statusHistory.at(-1).status, next);
    }
    const order = await models.Order.findById(state.flowOrderId).lean();
    assert.equal(order.paymentStatus, 'paid', 'COD is collected on delivery');
    assert.ok(order.paidAt);
    assert.deepEqual(order.statusHistory.map((h) => h.status), ['Placed', 'Confirmed', 'Shipped', 'Delivered']);
  });

  it('rejects invalid, backwards and final-state status changes', async () => {
    const put = (id, status) => api('PUT', `/admin/orders/${id}/status`, { token: state.adminToken, body: { status } });
    assert.equal((await put(state.flowOrderId, 'Cancelled')).status, 400, 'delivered orders are final');
    assert.equal((await put(state.flowOrderId, 'Shipped')).status, 400);
    assert.equal((await put(state.orderId, 'Placed')).status, 400, 'cannot move backwards');
    assert.equal((await put(state.orderId, 'Teleported')).status, 400);
    assert.equal((await put('000000000000000000000000', 'Confirmed')).status, 404);
  });

  it('admin cancellation restores stock exactly once', async () => {
    const before = (await models.Product.findById(state.productId).lean()).stock; // 4
    const { status, body } = await api('PUT', `/admin/orders/${state.orderId}/status`, {
      token: state.adminToken,
      body: { status: 'Cancelled', note: 'Courier could not deliver' },
    });
    assert.equal(status, 200);
    assert.equal(body.data.status, 'Cancelled');
    assert.equal(body.data.cancelReason, 'Courier could not deliver');
    assert.equal(body.data.paymentStatus, 'pending', 'unpaid COD is not marked refunded');
    assert.equal((await models.Product.findById(state.productId).lean()).stock, before + 2);
    assert.equal((await api('PUT', `/admin/orders/${state.orderId}/status`, { token: state.adminToken, body: { status: 'Cancelled' } })).status, 400);
    assert.equal((await models.Product.findById(state.productId).lean()).stock, before + 2, 'not restored twice');
  });

  it('lists users without password hashes, with order counts', async () => {
    const { status, body } = await api('GET', `/admin/users?q=${runId}`, { token: state.adminToken });
    assert.equal(status, 200);
    assert.equal(body.total, 3);
    for (const u of body.data) {
      assert.equal(u.password, undefined);
      assert.ok(u.joinedAt);
    }
    const customer = body.data.find((u) => u.email === email('customer'));
    assert.equal(customer.orderCount, 3);
    assert.equal(customer.totalSpent, 490, 'only the delivered order counts (450 + ₹40 delivery)');
    assert.equal(body.data.find((u) => u.id === state.adminId).isSelf, true);
    const admins = await api('GET', `/admin/users?q=${runId}&role=admin`, { token: state.adminToken });
    assert.deepEqual(admins.body.data.map((u) => u.id), [state.adminId]);
  });

  it('promotes and demotes users but never the signed-in admin', async () => {
    const other = (await models.User.findOne({ email: email('other') }).lean())._id;
    const up = await api('PUT', `/admin/users/${other}/role`, { token: state.adminToken, body: { role: 'admin' } });
    assert.equal(up.status, 200);
    assert.equal(up.body.data.role, 'admin');
    assert.equal((await api('GET', '/admin/stats', { token: state.otherToken })).status, 200, 'promotion applies immediately');
    const down = await api('PUT', `/admin/users/${other}/role`, { token: state.adminToken, body: { role: 'customer' } });
    assert.equal(down.body.data.role, 'customer');
    assert.equal((await api('GET', '/admin/stats', { token: state.otherToken })).status, 403, 'demotion applies immediately');

    const self = await api('PUT', `/admin/users/${state.adminId}/role`, { token: state.adminToken, body: { role: 'customer' } });
    assert.equal(self.status, 400);
    assert.equal((await models.User.findById(state.adminId).lean()).role, 'admin');
    assert.equal((await api('PUT', `/admin/users/${other}/role`, { token: state.adminToken, body: { role: 'superuser' } })).status, 400);
  });

  it('manages inventory: quick stock updates, stock filters, validation', async () => {
    const zero = await api('PATCH', `/admin/products/${state.productId}/stock`, { token: state.adminToken, body: { stock: 0 } });
    assert.equal(zero.status, 200);
    assert.equal(zero.body.data.stock, 0);
    const out = await api('GET', `/admin/products?stock=out&q=${runId}`, { token: state.adminToken });
    assert.deepEqual(out.body.data.map((p) => p.id), [state.productId]);
    for (const bad of [-1, 2.5, 'lots']) {
      assert.equal((await api('PATCH', `/admin/products/${state.productId}/stock`, { token: state.adminToken, body: { stock: bad } })).status, 400);
    }
    const back = await api('PATCH', `/admin/products/${state.productId}/stock`, { token: state.adminToken, body: { stock: 3 } });
    assert.equal(back.body.data.stock, 3);
    const low = await api('GET', `/admin/products?stock=low&q=${runId}`, { token: state.adminToken });
    assert.equal(low.body.total, 1);
  });

  it('manages products: validation, specifications, flags, inactive products', async () => {
    const put = (body) => api('PUT', `/products/${state.productId}`, { token: state.adminToken, body });
    assert.equal((await put({ images: ['javascript:alert(1)'] })).status, 400);
    assert.equal((await put({ images: [] })).status, 400);
    assert.equal((await put({ price: 'free' })).status, 400);
    assert.equal((await put({ price: 600, mrp: 500 })).status, 400);

    const ok = await put({
      specifications: { Colour: 'Silver', ' Weight ': ' 200 g ', Empty: '' },
      images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e', 'https://example.com/b.jpg'],
      isFeatured: true,
      isBestSeller: true,
      isActive: false,
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.data.specifications, { Colour: 'Silver', Weight: '200 g' });
    assert.equal(ok.body.data.images.length, 2);
    assert.equal(ok.body.data.isFeatured, true);

    assert.equal((await api('GET', `/products/${state.productId}`)).status, 404, 'inactive products are hidden from the store');
    const inactive = await api('GET', `/admin/products?status=inactive&q=${runId}`, { token: state.adminToken });
    assert.deepEqual(inactive.body.data.map((p) => p.id), [state.productId]);
    assert.equal((await put({ isActive: true })).status, 200);
  });

  it('manages categories: list all, auto slug, edit, validate, delete unused', async () => {
    const list = await api('GET', '/admin/categories', { token: state.adminToken });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.find((c) => c.id === state.testCategoryId).productCount, 1);

    const created = await api('POST', '/categories', {
      token: state.adminToken,
      body: { name: `Test ${runId} Home Décor & Lights`, description: 'Temporary', image: 'https://example.com/c.jpg' },
    });
    assert.equal(created.status, 201);
    assert.match(created.body.data.slug, new RegExp(`^test-${runId}-home-d`));
    const id = created.body.data.id;

    assert.equal((await api('POST', '/categories', { token: state.adminToken, body: { name: '   ' } })).status, 400);
    assert.equal((await api('PUT', `/categories/${id}`, { token: state.adminToken, body: { image: 'not a url' } })).status, 400);
    const edited = await api('PUT', `/categories/${id}`, { token: state.adminToken, body: { description: 'Lamps and decor', isActive: false } });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.data.description, 'Lamps and decor');

    const inUse = await api('DELETE', `/categories/${state.testCategoryId}`, { token: state.adminToken });
    assert.equal(inUse.status, 400);
    assert.match(inUse.body.message, /still belong/);
    assert.equal((await api('DELETE', `/categories/${id}`, { token: state.adminToken })).status, 200);
  });

  it('lists reviews and deletes them, recalculating the product rating', async () => {
    const second = await api('POST', '/reviews', {
      token: state.otherToken,
      body: { productId: state.productId, rating: 2, comment: 'Average battery life for me.' },
    });
    assert.equal(second.status, 201);
    let product = await models.Product.findById(state.productId).lean();
    assert.equal(product.rating, 3);
    assert.equal(product.numRatings, 2);

    const { status, body } = await api('GET', `/admin/reviews?q=${runId}`, { token: state.adminToken });
    assert.equal(status, 200);
    assert.equal(body.total, 2);
    const mine = body.data.find((r) => r.user.email === email('customer'));
    assert.equal(mine.product.id, state.productId);
    assert.equal(mine.product.name, 'Test Gadget');
    assert.equal(mine.rating, 4);

    const del = await api('DELETE', `/admin/reviews/${mine.id}`, { token: state.adminToken });
    assert.equal(del.status, 200);
    product = await models.Product.findById(state.productId).lean();
    assert.equal(product.rating, 2);
    assert.equal(product.numRatings, 1);

    const last = body.data.find((r) => r.user.email === email('other'));
    assert.equal((await api('DELETE', `/admin/reviews/${last.id}`, { token: state.adminToken })).status, 200);
    product = await models.Product.findById(state.productId).lean();
    assert.equal(product.rating, 0);
    assert.equal(product.numRatings, 0);
    assert.equal((await api('DELETE', `/admin/reviews/${last.id}`, { token: state.adminToken })).status, 404);
  });
});

describe('15. Security hardening', () => {
  const raw = (path, init = {}) => fetch(`${baseUrl}${path}`, init);

  it('ignores MongoDB operators in login bodies (no NoSQL injection)', async () => {
    const { status, body } = await api('POST', '/auth/login', { body: { email: { $ne: null }, password: { $ne: null } } });
    assert.ok(status === 400 || status === 401, `expected 400/401, got ${status}`);
    assert.equal(body.token, undefined);
    const nested = await api('POST', '/auth/login', { body: { email: email('customer'), password: { $gt: '' } } });
    assert.equal(nested.status, 401);
  });

  it('strips $operator and __proto__ keys so they cannot change roles', async () => {
    const res = await raw('/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.customerToken}` },
      body: '{"name":"Priya Sharma","$set":{"role":"admin"},"__proto__":{"role":"admin"},"role":"admin"}',
    });
    assert.equal(res.status, 200);
    const me = await api('GET', '/auth/me', { token: state.customerToken });
    assert.equal(me.body.user.role, 'customer');
    assert.equal({}.role, undefined, 'Object prototype is not polluted');
  });

  it('treats operator-looking query strings as plain text', async () => {
    for (const path of ['/products?q[$ne]=x', '/products?category[$gt]=', '/products?minPrice[$gt]=0', '/products?q=.*&sort=$where']) {
      const { status } = await api('GET', path);
      assert.ok(status === 200 || status === 400, `${path} -> ${status}`);
    }
    const regex = await api('GET', '/products?q=(a+)+$');
    assert.equal(regex.status, 200, 'regex characters are escaped');
  });

  it('rejects tokens signed with another secret, the wrong algorithm, or a bad subject', async () => {
    const { default: jwt } = await import('jsonwebtoken');
    const { default: env } = await import('../config/env.js');
    const forged = jwt.sign({ sub: state.adminId }, 'not-the-real-secret-but-long-enough-123456', { algorithm: 'HS256' });
    assert.equal((await api('GET', '/admin/stats', { token: forged })).status, 401);
    const none = jwt.sign({ sub: state.adminId }, null, { algorithm: 'none' });
    assert.equal((await api('GET', '/admin/stats', { token: none })).status, 401);
    const badSub = jwt.sign({ sub: { $ne: null } }, env.jwtSecret, { algorithm: 'HS256' });
    assert.equal((await api('GET', '/auth/me', { token: badSub })).status, 401);
    const expired = jwt.sign({ sub: state.adminId }, env.jwtSecret, { algorithm: 'HS256', expiresIn: -10 });
    assert.equal((await api('GET', '/auth/me', { token: expired })).status, 401);
  });

  it('every product and category write is admin-only (403 for customers)', async () => {
    const t = { token: state.customerToken, body: { name: 'Hacked' } };
    assert.equal((await api('PUT', `/products/${state.productId}`, t)).status, 403);
    assert.equal((await api('DELETE', `/products/${state.productId}`, t)).status, 403);
    assert.equal((await api('PUT', `/categories/${state.testCategoryId}`, t)).status, 403);
    assert.equal((await api('DELETE', `/categories/${state.testCategoryId}`, t)).status, 403);
    assert.equal((await api('PUT', `/products/${state.productId}`, { body: { name: 'Hacked' } })).status, 401);
  });

  it('returns clean JSON errors without stack traces', async () => {
    const bad = await raw('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":' });
    assert.equal(bad.status, 400);
    const badBody = await bad.json();
    assert.equal(badBody.success, false);
    assert.equal(badBody.stack, undefined);

    const missing = await api('GET', '/does-not-exist');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.success, false);

    const cast = await api('GET', `/orders/not-an-id`, { token: state.customerToken });
    assert.equal(cast.status, 400);
    assert.equal(cast.body.stack, undefined);

    const huge = await raw('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x'.repeat(1_100_000) }) });
    assert.equal(huge.status, 413);
  });

  it('sends security headers and only allows the storefront origin (CORS)', async () => {
    const res = await raw('/health');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy'));
    assert.ok(res.headers.get('strict-transport-security'));
    assert.equal(res.headers.get('x-powered-by'), null);

    const { default: env } = await import('../config/env.js');
    const good = await raw('/health', { headers: { Origin: env.clientUrl } });
    assert.equal(good.headers.get('access-control-allow-origin'), env.clientUrl);
    const local = await raw('/health', { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(local.headers.get('access-control-allow-origin'), 'http://localhost:5173', 'local Vite is always allowed');
    const evil = await raw('/health', { headers: { Origin: 'https://evil.example' } });
    assert.notEqual(evil.headers.get('access-control-allow-origin'), 'https://evil.example');
    assert.notEqual(evil.headers.get('access-control-allow-origin'), '*');
  });

  it('never returns password hashes', async () => {
    const me = await api('GET', '/auth/me', { token: state.customerToken });
    assert.equal(me.body.user.password, undefined);
    const users = await api('GET', `/admin/users?q=${runId}`, { token: state.adminToken });
    assert.ok(users.body.data.every((u) => u.password === undefined));
    const stored = await models.User.findOne({ email: email('customer') }).select('+password').lean();
    assert.match(stored.password, /^\$2[aby]\$12\$/, 'bcrypt hash with 12 rounds');
  });
});

describe('16. Admin delete clean-up', () => {
  it('deletes the product, its reviews, then the empty category', async () => {
    assert.equal((await api('DELETE', `/products/${state.productId}`, { token: state.adminToken })).status, 200);
    assert.equal(await models.Review.countDocuments({ product: state.productId }), 0);
    assert.equal((await api('DELETE', `/categories/${state.testCategoryId}`, { token: state.adminToken })).status, 200);
    assert.equal((await api('GET', `/products/${state.productId}`)).status, 404);
  });
});
