/**
 * utils/apiResponse.js
 *
 * Standardized API response helpers.
 *
 * WHY: Every API response from ShareLocal follows the same envelope:
 *
 *   Success:
 *   {
 *     "success": true,
 *     "message": "Listing created",
 *     "data": { ... },
 *     "meta": { "page": 1, "total": 42 }  ← optional, for paginated responses
 *   }
 *
 *   Failure:
 *   {
 *     "success": false,
 *     "message": "Listing not found",
 *     "error": { "code": "NOT_FOUND", "details": [] }
 *   }
 *
 * Consistency here makes the frontend code much simpler — it always
 * knows exactly where to find its data.
 */

/**
 * Send a success response.
 *
 * @param {object} res       - Express response object
 * @param {number} statusCode - HTTP status code (default 200)
 * @param {string} message   - Short description of what happened
 * @param {any}    data      - The actual payload
 * @param {object} meta      - Optional pagination or extra metadata
 */
export const sendSuccess = (res, statusCode = 200, message = 'Success', data = null, meta = null) => {
  const response = { success: true, message };

  if (data !== null) response.data = data;
  if (meta !== null) response.meta = meta;

  return res.status(statusCode).json(response);
};

/**
 * Build pagination meta from mongoose query results.
 *
 * @param {number} page    - Current page number (1-based)
 * @param {number} limit   - Items per page
 * @param {number} total   - Total number of matching documents
 */
export const buildPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
  hasNextPage: page < Math.ceil(total / limit),
  hasPrevPage: page > 1,
});

/**
 * Parse pagination query params from the request.
 * Safely defaults to page=1, limit=20.
 * Caps limit at 100 to prevent abuse.
 */
export const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

