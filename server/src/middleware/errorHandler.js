/**
 * middleware/errorHandler.js
 *
 * Global Express error handler — the last middleware in the chain.
 *
 * HOW EXPRESS ERROR HANDLING WORKS:
 * When any middleware or controller calls next(error), or when an
 * asyncHandler catches a thrown error, Express skips all normal
 * middleware and calls this function instead.
 *
 * We MUST define this with 4 parameters (err, req, res, next) for
 * Express to recognize it as an error handler.
 *
 * WHY CENTRALIZE THIS?
 * Without this, every controller would need its own try/catch and
 * res.status().json() calls. With this, controllers just throw and
 * the response format is guaranteed to be consistent.
 */

import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const errorHandler = (err, req, res, next) => {
  // ── 1. Handle Mongoose Validation Errors ─────────────────────────────
  // These happen when data doesn't match our Mongoose schema (e.g. a
  // required field is missing).
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      error: { code: 'VALIDATION_ERROR', details: errors },
    });
  }

  // ── 2. Handle Mongoose Duplicate Key Errors ───────────────────────────
  // Error code 11000 means a unique index was violated (e.g. email
  // already registered).
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `${field} already exists`,
      error: { code: 'CONFLICT', details: [] },
    });
  }

  // ── 3. Handle Invalid Mongoose ObjectId ──────────────────────────────
  // If someone passes a malformed ID in a URL param like /listings/abc
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format',
      error: { code: 'INVALID_ID', details: [] },
    });
  }

  // ── 4. Handle JWT Errors ──────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token',
      error: { code: 'INVALID_TOKEN', details: [] },
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired',
      error: { code: 'TOKEN_EXPIRED', details: [] },
    });
  }

  // ── 5. Handle Our Own ApiError ────────────────────────────────────────
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.errorCode || 'ERROR',
        details: err.errors,
      },
    });
  }

  // ── 6. Handle Everything Else (unexpected errors) ─────────────────────
  // In development, expose the full stack trace so we can debug.
  // In production, hide internal details from the client.
  console.error('Unhandled error:', err);

  return res.status(500).json({
    success: false,
    message: env.isDevelopment ? err.message : 'Something went wrong on our end',
    error: {
      code: 'INTERNAL_ERROR',
      details: env.isDevelopment ? [{ stack: err.stack }] : [],
    },
  });
};

