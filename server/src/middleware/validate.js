/**
 * middleware/validate.js
 *
 * Request validation middleware using Zod schemas.
 * Surfaces the specific first validation error message clearly in `message`
 * alongside the full `details` array.
 */

import { ApiError } from '../utils/ApiError.js';

export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (error) {
      if (error.errors && error.errors.length > 0) {
        const details = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        const firstMessage = details[0]?.message || 'Validation failed';
        return next(new ApiError(400, firstMessage, details, 'VALIDATION_ERROR'));
      }
      next(error);
    }
  };
};
