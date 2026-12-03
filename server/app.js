// Builds the Express application (middleware + routes).
// Kept separate from server.js so automated tests can import it.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import env from './config/env.js';
import { dbStatus } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { getHomeSections } from './controllers/productController.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { sanitizeBody } from './middleware/sanitizeMiddleware.js';

const app = express();

// Behind a hosting proxy (e.g. Render) trust the first proxy hop, so rate limiting and logs
// see the real client IP instead of the proxy's.
if (env.isProduction) app.set('trust proxy', 1);

// --- Security & parsing middleware ---
app.use(helmet());
app.use(
  cors({
    // Only the storefront origin(s) in CLIENT_URL (plus local Vite) may call the API from a browser.
    // Requests without an Origin header (curl, health checks, server-to-server) are not CORS requests.
    origin(origin, callback) {
      callback(null, !origin || env.clientUrls.includes(origin));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(sanitizeBody); // strips $operator / __proto__ keys from JSON bodies (NoSQL-injection defence)
if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

const limiter = (limit, windowMinutes, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
  });

// General limit for every API route, plus a stricter one for login/registration
// to slow down password-guessing attacks.
app.use('/api', limiter(500, 15, 'Too many requests, please try again later.'));
// (Only the login/register endpoints - profile and address edits use the general limit.)
app.use(['/api/auth/login', '/api/auth/register'], limiter(30, 15, 'Too many sign-in attempts. Please wait 15 minutes and try again.'));

// --- Routes ---
app.get('/api/health', (req, res) => {
  res.json({ success: true, service: 'shopera-api', database: dbStatus(), time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.get('/api/home', getHomeSections); // all homepage product rails in one request

// --- Errors ---
app.use('/api', notFound);
app.use(errorHandler);

export default app;
