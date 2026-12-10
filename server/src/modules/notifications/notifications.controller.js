/**
 * modules/notifications/notifications.controller.js
 */

import { NotificationsService } from './notifications.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class NotificationsController {
  static getMy = asyncHandler(async (req, res) => {
    const result = await NotificationsService.getMyNotifications(req.user.userId, req.query);
    return sendSuccess(res, 200, 'Notifications retrieved', result);
  });

  static markRead = asyncHandler(async (req, res) => {
    const notif = await NotificationsService.markAsRead(req.params.id, req.user.userId);
    return sendSuccess(res, 200, 'Notification marked as read', notif);
  });

  static markAllRead = asyncHandler(async (req, res) => {
    const result = await NotificationsService.markAllAsRead(req.user.userId);
    return sendSuccess(res, 200, 'All notifications marked as read', result);
  });

  static remove = asyncHandler(async (req, res) => {
    const result = await NotificationsService.deleteNotification(req.params.id, req.user.userId);
    return sendSuccess(res, 200, 'Notification removed', result);
  });
}

