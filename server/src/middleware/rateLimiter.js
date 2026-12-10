/**
 * middleware/rateLimiter.js
 *
 * Rate limiting middleware using express-rate-limit.
 */

import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const buildLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message,
      error: { code: 'RATE_LIMITED', details: [] },
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

/**
 * General limiter — applies to all /api/v1/* routes.
 * Uses a generous floor in development so normal browsing & real-time chat never hit 429.
 */
export const generalLimiter = buildLimiter(
  env.RATE_LIMIT_WINDOW_MS,
  env.isDevelopment ? Math.max(env.RATE_LIMIT_MAX_REQUESTS || 100, 600) : Math.max(env.RATE_LIMIT_MAX_REQUESTS || 100, 250),
  'Too many requests. Please slow down.'
);

/**
 * Auth limiter — applies to /api/v1/auth/* sensitive routes.
 */
export const authLimiter = buildLimiter(
  15 * 60 * 1000,
  env.isDevelopment ? 40 : 20,
  'Too many authentication attempts. Please try again in 15 minutes.'
);

/**
 * AI limiter — applies to /api/v1/ai/* routes.
 */
export const aiLimiter = buildLimiter(
  60 * 60 * 1000,
  20,
  'AI feature limit reached. Please try again in an hour.'
);
