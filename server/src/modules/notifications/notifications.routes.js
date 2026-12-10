/**
 * modules/notifications/notifications.routes.js
 */

import express from 'express';
import { NotificationsController } from './notifications.controller.js';
import { protect } from '../../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', NotificationsController.getMy);
router.patch('/read-all', NotificationsController.markAllRead);
router.patch('/:id/read', NotificationsController.markRead);
router.delete('/:id', NotificationsController.remove);

export default router;

