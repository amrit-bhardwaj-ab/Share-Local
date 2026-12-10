/**
 * utils/ApiError.js
 *
 * Custom error class for API errors.
 *
 * WHY: JavaScript's built-in Error class doesn't carry an HTTP status
 * code. By creating our own ApiError class, we can throw errors like:
 *
 *   throw new ApiError(404, 'Listing not found');
 *
 * Our central error handler (middleware/errorHandler.js) then catches
 * these and sends the correct HTTP status + message to the client.
 *
 * This keeps all our controllers clean — no repetitive res.status(x).json(...)
 * scattered everywhere.
 */

export class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code (400, 401, 403, 404, 500...)
   * @param {string} message    - Human-readable error description
   * @param {Array}  errors     - Optional array of validation errors
   * @param {string} errorCode  - Optional machine-readable error code (e.g. 'LISTING_NOT_FOUND')
   */
  constructor(statusCode, message, errors = [], errorCode = null) {
    super(message);

    this.statusCode = statusCode;
    this.message = message;
    this.errors = errors;
    this.errorCode = errorCode;
    this.isOperational = true; // Marks this as an expected, handled error

    // Captures the exact location in code where this error was thrown
    Error.captureStackTrace(this, this.constructor);
  }

  // ── Convenience factory methods ──────────────────────────────────────────

  static badRequest(message, errors = []) {
    return new ApiError(400, message, errors, 'BAD_REQUEST');
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message, [], 'UNAUTHORIZED');
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new ApiError(403, message, [], 'FORBIDDEN');
  }

  static notFound(resource = 'Resource') {
    return new ApiError(404, `${resource} not found`, [], 'NOT_FOUND');
  }

  static conflict(message) {
    return new ApiError(409, message, [], 'CONFLICT');
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.') {
    return new ApiError(429, message, [], 'RATE_LIMITED');
  }

  static internal(message = 'Something went wrong on our end') {
    return new ApiError(500, message, [], 'INTERNAL_ERROR');
  }
}

