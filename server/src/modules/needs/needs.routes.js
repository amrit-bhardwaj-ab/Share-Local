/**
 * modules/needs/needs.routes.js
 */

import express from 'express';
import { z } from 'zod';
import { NeedsController } from './needs.controller.js';
import { protect, optionalAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = express.Router();

const createNeedSchema = z.object({
  title: z.string().min(4).max(120).trim(),
  description: z.string().min(10).max(1500).trim(),
  category: z.string().optional().nullable(),
  exchangeMode: z.enum(['give', 'lend', 'rent', 'sell', 'service']).optional().default('lend'),
  urgency: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  budgetMax: z.number().min(0).optional().default(0),
  neededUntil: z.string().optional().nullable(),
  city: z.string().optional().default(''),
  neighbourhood: z.string().optional().default(''),
  coordinates: z.array(z.number()).length(2).optional(),
});

const respondNeedSchema = z.object({
  message: z.string().min(4, 'Please write a short offer or reply').max(600).trim(),
  listingId: z.string().optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.enum(['open', 'fulfilled', 'closed']),
  fulfilledBy: z.string().optional().nullable(),
});

router.get('/', optionalAuth, NeedsController.getAll);
router.get('/:id', optionalAuth, NeedsController.getById);

router.post('/', protect, requireVerifiedEmail, validate(createNeedSchema), NeedsController.create);
router.post(
  '/:id/respond',
  protect,
  requireVerifiedEmail,
  validate(respondNeedSchema),
  NeedsController.respond
);
router.patch('/:id/status', protect, validate(updateStatusSchema), NeedsController.updateStatus);
router.delete('/:id', protect, NeedsController.remove);

export default router;

