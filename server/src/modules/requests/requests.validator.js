/**
 * modules/requests/requests.validator.js
 *
 * Zod validation schemas for requests and exchange transitions.
 */

import { z } from 'zod';

export const createRequestSchema = z.object({
  listingId: z.string({ required_error: 'Listing ID is required' }),
  message: z.string().max(500, 'Message cannot exceed 500 characters').optional().default(''),
  proposedDate: z.string().optional().nullable(),
  proposedDuration: z.number().min(1).max(365).optional().default(1),
  durationUnit: z
    .enum(['hours', 'days', 'weeks', 'sessions', 'not_applicable'])
    .optional()
    .default('not_applicable'),
  proposedPrice: z.number().min(0).optional(),
  preferredPaymentMethod: z
    .enum(['upi', 'cash', 'free', 'not_applicable'])
    .optional()
    .default('not_applicable'),
  preferredServiceMode: z
    .enum(['in_person', 'online', 'not_applicable'])
    .optional()
    .default('not_applicable'),
  depositAgreed: z.boolean().optional().default(false),
});

export const acceptRequestSchema = z.object({
  note: z.string().max(500).optional().default(''),
  confirmedDuration: z.number().min(1).optional(),
});

export const rejectRequestSchema = z.object({
  reason: z.string().max(500).optional().default('Provider is unavailable at this time.'),
});

export const handoverSchema = z.object({
  note: z.string().max(500).optional().default('Item / service delivered'),
  handoverPin: z.string().trim().optional().default(''),
});

export const confirmReturnSchema = z.object({
  condition: z
    .enum(['as_expected', 'good', 'minor_wear', 'damaged', 'not_applicable'])
    .optional()
    .default('as_expected'),
  note: z.string().max(500).optional().default('Item returned and inspected'),
  returnPin: z.string().trim().optional().default(''),
});
