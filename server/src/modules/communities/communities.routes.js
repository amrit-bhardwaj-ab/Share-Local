/**
 * modules/communities/communities.routes.js
 */

import { Router } from 'express';
import { z } from 'zod';
import { CommunitiesController } from './communities.controller.js';
import { protect, optionalAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const createCommunitySchema = z.object({
  name: z.string().min(3).max(120).trim(),
  description: z.string().min(10).max(1000).trim(),
  type: z.enum(['college', 'university', 'neighbourhood', 'workplace', 'interest']),
  joinPolicy: z.enum(['open', 'invite_code', 'domain_email', 'admin_approval']).default('open'),
  inviteCode: z.string().trim().optional(),
  allowedEmailDomains: z.array(z.string().trim()).optional().default([]),
  city: z.string().min(2).max(80).trim(),
  state: z.string().max(80).trim().optional().default(''),
  neighbourhood: z.string().max(100).trim().optional().default(''),
  coordinates: z.array(z.number()).length(2).optional(),
});

const verifyOtpSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

const router = Router();

router.get('/', optionalAuth, CommunitiesController.getAll);
router.get('/my', protect, CommunitiesController.getMy);
router.get('/:id', optionalAuth, CommunitiesController.getById);

router.post(
  '/',
  protect,
  requireVerifiedEmail,
  validate(createCommunitySchema),
  CommunitiesController.create
);
router.post('/:id/join', protect, requireVerifiedEmail, CommunitiesController.join);
router.post(
  '/:id/verify-domain-email',
  protect,
  requireVerifiedEmail,
  validate(verifyOtpSchema),
  CommunitiesController.verifyDomainOtp
);
router.patch('/:id/members/:userId', protect, CommunitiesController.manageMember);
router.delete('/:id/leave', protect, CommunitiesController.leave);

export default router;

