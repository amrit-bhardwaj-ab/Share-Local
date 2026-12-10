/**
 * modules/reviews/reviews.validator.js
 *
 * Zod validation schema for creating exchange reviews.
 */

import { z } from 'zod';

export const createReviewSchema = z.object({
  exchangeId: z.string({ required_error: 'Exchange ID is required' }),
  rating: z
    .number({ required_error: 'Rating is required' })
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating cannot exceed 5'),
  comment: z
    .string()
    .max(1000, 'Comment cannot exceed 1000 characters')
    .optional()
    .default(''),
  tags: z
    .array(
      z.enum([
        'reliable',
        'great_condition',
        'punctual',
        'friendly',
        'as_described',
        'fast_response',
        'recommended',
      ])
    )
    .optional()
    .default([]),
  wouldExchangeAgain: z.boolean().optional().default(true),
});

