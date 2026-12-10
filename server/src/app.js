/**
 * app.js
 *
 * Express application setup.
 *
 * This file creates and configures the Express app — middleware,
 * security headers, routes, and the error handler.
 *
 * It does NOT start the HTTP server (that's app.js's job) so we
 * can import the app cleanly in tests without binding to a port.
 */

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';

import { corsOptions } from './config/corsOptions.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { env } from './config/env.js';

// Import the central router (registers all module routes)
import { router as apiRouter } from './routes/index.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Respect reverse-proxy headers (X-Forwarded-For, HTTPS) on Render/Railway/Nginx
app.set('trust proxy', 1);

// ── Security Middleware ────────────────────────────────────────────────────

/**
 * helmet — sets security-related HTTP headers automatically.
 * Protects against common attacks like clickjacking, XSS, etc.
 */
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

/**
 * cors — allows our React frontend (different port) to call this API.
 * Configured in config/corsOptions.js.
 */
app.use(cors(corsOptions));

/**
 * mongoSanitize — strips keys that start with '$' or contain '.'
 * from req.body and req.query. Prevents MongoDB injection attacks.
 *
 * Example attack it blocks:
 *   POST /login { "email": { "$gt": "" }, "password": "anything" }
 */
app.use(mongoSanitize());

// ── General Middleware ─────────────────────────────────────────────────────

/**
 * express.json — parses incoming requests with JSON bodies.
 * Limit of 10mb to handle image metadata but reject oversized payloads.
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * cookieParser — parses Cookie headers, making cookies available as
 * req.cookies. Used for the JWT refresh token cookie.
 */
app.use(cookieParser());

/**
 * morgan — HTTP request logger. In development, logs every request
 * with method, URL, status, and response time.
 */
if (env.isDevelopment) {
  app.use(morgan('dev'));
}

// ── Static Uploaded Images ─────────────────────────────────────────────────
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// ── Rate Limiting ──────────────────────────────────────────────────────────

/**
 * Apply the general rate limiter to all API routes.
 * Stricter limiters (auth, AI) are applied within their own routers.
 */
app.use('/api/v1', generalLimiter);

// ── Root & Health Check ────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ShareLocal API is running',
    environment: env.NODE_ENV,
    endpoints: {
      health: '/health',
      status: '/api/v1/status',
    },
  });
});

/**
 * GET /health
 * Returns a simple status check. Used by deployment platforms (Render,
 * Railway) to know if the server is alive.
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ShareLocal API is running',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ── API Routes ─────────────────────────────────────────────────────────────

/**
 * All API routes are prefixed with /api/v1.
 * The version prefix (v1) means we can introduce /api/v2 later without
 * breaking existing clients.
 */
app.use('/api/v1', apiRouter);

// ── 404 Handler ────────────────────────────────────────────────────────────

/**
 * If no route matched, send a 404. This must come AFTER all routes.
 */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    error: { code: 'NOT_FOUND', details: [] },
  });
});

// ── Global Error Handler ───────────────────────────────────────────────────

/**
 * Must be last. Catches all errors passed via next(err).
 */
app.use(errorHandler);

export default app;

