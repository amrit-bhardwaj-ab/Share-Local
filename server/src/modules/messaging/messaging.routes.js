/**
 * modules/messaging/messaging.routes.js
 */

import { Router } from 'express';
import { MessagingController } from './messaging.controller.js';
import { protect, requireVerifiedEmail } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { startConversationSchema, sendMessageSchema } from './messaging.validator.js';

const router = Router();

router.use(protect);

router.post('/', requireVerifiedEmail, validate(startConversationSchema), MessagingController.start);
router.get('/', MessagingController.getMyConversations);
router.get('/:id', MessagingController.getDetails);
router.post(
  '/:id/messages',
  requireVerifiedEmail,
  validate(sendMessageSchema),
  MessagingController.sendMessage
);

export default router;
