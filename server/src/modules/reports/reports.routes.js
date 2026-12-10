/**
 * modules/reports/reports.routes.js
 */

import { Router } from 'express';
import { z } from 'zod';
import Report from './reports.model.js';
import { protect } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';

const createReportSchema = z.object({
  targetType: z.enum(['listing', 'user', 'exchange']),
  targetId: z.string().min(10, 'Invalid target ID'),
  reason: z.enum([
    'safety_concern',
    'suspected_scam',
    'inappropriate_behavior',
    'item_misrepresented',
    'no_show',
    'spam',
    'other',
  ]),
  details: z.string().min(5, 'Please provide at least a short explanation').max(1000).trim(),
});

const router = Router();
router.use(protect);

router.post(
  '/',
  validate(createReportSchema),
  asyncHandler(async (req, res) => {
    const report = await Report.create({
      reporter: req.user.userId,
      ...req.body,
    });
    return sendSuccess(
      res,
      201,
      'Safety report submitted. Our team will review this promptly.',
      report
    );
  })
);

export default router;

