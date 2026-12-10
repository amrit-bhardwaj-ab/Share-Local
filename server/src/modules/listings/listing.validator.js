/**
 * modules/listings/listing.validator.js
 *
 * Zod validation schemas for listing creation, updates, and query filters.
 * Enforces strict alignment between listingType, exchangeMode, and pricing.
 */

import { z } from 'zod';

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^https?:\/\/.+/.test(val) || val.startsWith('/uploads/'),
    'Image must be a valid URL or uploaded file path'
  );

export const createListingSchema = z
  .object({
    title: z
      .string({ required_error: 'Title is required' })
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title cannot exceed 120 characters')
      .trim(),
    description: z
      .string({ required_error: 'Description is required' })
      .min(10, 'Description must be at least 10 characters')
      .max(2000, 'Description cannot exceed 2000 characters')
      .trim(),
    listingType: z.enum(['item', 'service'], {
      required_error: 'Listing type must be "item" or "service"',
    }),
    category: z.string({ required_error: 'Category ID is required' }),
    exchangeMode: z.enum(['give', 'lend', 'rent', 'sell', 'service'], {
      required_error: 'Exchange mode is required',
    }),
    visibility: z.enum(['public', 'community_only']).optional().default('public'),
    community: z.string().optional().nullable(),
    pricing: z
      .object({
        isFree: z.boolean().default(false),
        amount: z.number().min(0).default(0),
        currency: z.string().default('INR'),
        unit: z
          .enum(['flat', 'per_hour', 'per_day', 'per_week', 'per_session', 'negotiable'])
          .default('flat'),
      })
      .optional()
      .default({ isFree: false, amount: 0, currency: 'INR', unit: 'flat' }),
    condition: z
      .enum(['new', 'like_new', 'good', 'fair', 'poor', 'not_applicable'])
      .optional()
      .default('good'),
    depositRequired: z.boolean().optional().default(false),
    depositAmount: z.number().min(0).optional().default(0),
    availability: z
      .object({
        availableFrom: z.string().optional().nullable(),
        availableUntil: z.string().optional().nullable(),
        pickupInstructions: z.string().max(500).optional().default(''),
      })
      .optional(),
    lendingTerms: z
      .object({
        minDuration: z.number().min(1).optional().default(1),
        maxDuration: z.number().min(1).optional().default(14),
        durationUnit: z.enum(['hours', 'days', 'weeks']).optional().default('days'),
        terms: z.string().max(1000).optional().default(''),
      })
      .optional(),
    saleDetails: z
      .object({
        isNegotiable: z.boolean().optional().default(false),
        itemAge: z.string().max(100).optional().default(''),
        hasBillOrWarranty: z.boolean().optional().default(false),
        paymentMethods: z.array(z.enum(['upi', 'cash'])).optional().default(['upi', 'cash']),
      })
      .optional(),
    serviceDetails: z
      .object({
        deliveryMode: z.enum(['in_person', 'online', 'both']).optional().default('in_person'),
        serviceAreaKm: z.number().min(1).max(100).optional().default(10),
        workingDays: z.string().max(120).optional().default(''),
        workingHours: z.string().max(120).optional().default(''),
        experienceNote: z.string().max(500).optional().default(''),
      })
      .optional(),
    images: z
      .array(
        z.union([
          z.object({
            url: imageUrlSchema,
            publicId: z.string().optional().nullable(),
          }),
          imageUrlSchema,
        ])
      )
      .max(6, 'You can upload up to 6 photos per listing')
      .optional()
      .default([]),
    tags: z.array(z.string().trim().max(30)).max(10).optional().default([]),
    coordinates: z
      .array(z.number())
      .length(2, 'Coordinates must be [longitude, latitude]')
      .optional(),
    locationLabel: z.string().optional(),
    city: z.string().min(2, 'City is required'),
    neighbourhood: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.listingType === 'item' && data.exchangeMode === 'service') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exchangeMode'],
        message: 'Physical items must use Give, Lend, Rent, or Sell mode.',
      });
    }

    if (data.listingType === 'service' && data.exchangeMode !== 'service') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exchangeMode'],
        message: 'Services must use the "service" exchange mode.',
      });
    }

    if (data.exchangeMode === 'rent') {
      if (data.pricing.isFree || data.pricing.amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pricing', 'amount'],
          message: 'Rental listings must have a rental price greater than 0. Use "Lend" for free loans.',
        });
      }
      if (!['per_hour', 'per_day', 'per_week'].includes(data.pricing.unit)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pricing', 'unit'],
          message: 'Rental rate unit must be per hour, per day, or per week.',
        });
      }
    }

    if (data.exchangeMode === 'sell') {
      if (data.pricing.isFree || data.pricing.amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pricing', 'amount'],
          message: 'Items for sale must have a selling price greater than 0. Use "Give Away" for free items.',
        });
      }
      if (!['flat', 'negotiable'].includes(data.pricing.unit)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pricing', 'unit'],
          message: 'Sale pricing must be fixed (flat) or negotiable.',
        });
      }
    }

    if (data.exchangeMode === 'service' && !data.pricing.isFree && data.pricing.amount <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pricing', 'amount'],
        message: 'Paid services must specify a fee greater than 0, or mark the service as free.',
      });
    }

    if (data.depositRequired && (!data.depositAmount || data.depositAmount <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['depositAmount'],
        message: 'Please specify a refundable deposit amount greater than 0.',
      });
    }
  });

export const updateListingSchema = createListingSchema._def.schema.partial().extend({
  status: z.enum(['active', 'reserved', 'completed', 'inactive']).optional(),
});
