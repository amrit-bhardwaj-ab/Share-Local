/**
 * modules/notifications/notifications.service.js
 *
 * Service for creating, querying, marking read, and emitting live notifications.
 */

import Notification from './notification.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/apiResponse.js';

export class NotificationsService {
  /**
   * Persist a notification and push via Socket.IO if recipient is connected.
   * Never throws on failure so parent workflows stay resilient.
   */
  static async createAndEmit(
    io,
    { recipient, sender = null, type = 'system', title, message, link = '/', metadata = {} }
  ) {
    try {
      if (!recipient) return null;
      if (sender && sender.toString() === recipient.toString()) {
        return null;
      }

      const notification = await Notification.create({
        recipient,
        sender,
        type,
        title,
        message,
        link,
        metadata,
      });

      const populated = await Notification.findById(notification._id).populate(
        'sender',
        'name avatarUrl'
      );

      if (io) {
        io.to(`user_${recipient.toString()}`).emit('new_notification', populated);
      }

      return populated;
    } catch (err) {
      console.warn('Notification emit failed:', err.message);
      return null;
    }
  }

  /**
   * Fetch user's notifications + unread count
   */
  static async getMyNotifications(userId, queryParams = {}) {
    const { page, limit, skip } = parsePagination({
      page: queryParams.page || 1,
      limit: queryParams.limit || 20,
    });

    const filter = { recipient: userId };
    if (queryParams.unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('sender', 'name avatarUrl'),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: userId, isRead: false }),
    ]);

    return {
      notifications,
      unreadCount,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  /**
   * Mark single notification as read
   */
  static async markAsRead(notificationId, userId) {
    const notif = await Notification.findById(notificationId);
    if (!notif) {
      throw ApiError.notFound('Notification');
    }
    if (notif.recipient.toString() !== userId.toString()) {
      throw ApiError.forbidden('You can only update your own notifications');
    }
    if (!notif.isRead) {
      notif.isRead = true;
      notif.readAt = new Date();
      await notif.save();
    }
    return notif;
  }

  /**
   * Mark all notifications for the user as read
   */
  static async markAllAsRead(userId) {
    const result = await Notification.updateMany(
      { recipient: userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return { modifiedCount: result.modifiedCount || 0 };
  }

  /**
   * Delete single notification
   */
  static async deleteNotification(notificationId, userId) {
    const notif = await Notification.findById(notificationId);
    if (!notif) {
      throw ApiError.notFound('Notification');
    }
    if (notif.recipient.toString() !== userId.toString()) {
      throw ApiError.forbidden('You can only delete your own notifications');
    }
    await notif.deleteOne();
    return { deleted: true };
  }
}

