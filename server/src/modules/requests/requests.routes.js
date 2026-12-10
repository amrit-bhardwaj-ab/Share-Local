/**
 * modules/requests/requests.routes.js
 */

import { Router } from 'express';
import { RequestsController } from './requests.controller.js';
import { protect, requireVerifiedEmail } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createRequestSchema,
  acceptRequestSchema,
  rejectRequestSchema,
} from './requests.validator.js';

const router = Router();

// All request endpoints require authentication
router.use(protect);

router.post('/', requireVerifiedEmail, validate(createRequestSchema), RequestsController.create);
router.get('/', RequestsController.getMyRequests);
router.put('/:id/accept', validate(acceptRequestSchema), RequestsController.accept);
router.put('/:id/reject', validate(rejectRequestSchema), RequestsController.reject);
router.put('/:id/cancel', RequestsController.cancel);

export default router;
