/**
 * modules/messaging/messaging.service.js
 *
 * Core service for Conversations and Real-Time Chat.
 * Handles dialogue persistence, unread tracking, and Socket.IO real-time emissions.
 */

import Conversation from './conversation.model.js';
import Message from './message.model.js';
import User from '../users/users.model.js';
import { ApiError } from '../../utils/ApiError.js';

export class MessagingService {
  /**
   * Start or find an existing conversation and optionally send an initial message
   */
  static async startConversation(userId, data, io) {
    const { recipientId, listingId, exchangeId, initialMessage } = data;

    if (String(userId) === String(recipientId)) {
      throw ApiError.badRequest('You cannot start a conversation with yourself');
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      throw ApiError.notFound('Recipient user');
    }

    // Scope conversation lookup strictly so threads across different listings or exchanges never mix
    const baseParticipants = {
      participants: { $all: [userId, recipientId], $size: 2 },
    };

    let conversation = null;
    if (exchangeId) {
      conversation = await Conversation.findOne({
        ...baseParticipants,
        exchange: exchangeId,
      });
      if (!conversation && listingId) {
        conversation = await Conversation.findOne({
          ...baseParticipants,
          listing: listingId,
          exchange: null,
        });
        if (conversation) {
          conversation.exchange = exchangeId;
          await conversation.save();
        }
      }
    } else if (listingId) {
      conversation = await Conversation.findOne({
        ...baseParticipants,
        listing: listingId,
      });
    } else {
      conversation = await Conversation.findOne({
        ...baseParticipants,
        listing: null,
        exchange: null,
      });
    }

    const isNewConversation = !conversation;
    if (!conversation) {
      conversation = new Conversation({
        participants: [userId, recipientId],
        listing: listingId || null,
        exchange: exchangeId || null,
        unreadCounts: new Map([
          [userId.toString(), 0],
          [recipientId.toString(), 0],
        ]),
      });
      await conversation.save();
    }

    // Send initialMessage only when initializing a brand-new or empty conversation
    if (
      initialMessage &&
      initialMessage.trim() !== '' &&
      (isNewConversation || !conversation.lastMessage?.text)
    ) {
      await this.sendMessage(conversation._id, userId, initialMessage.trim(), io);
    }

    return this.getConversationDetails(conversation._id, userId);
  }

  /**
   * Get all active conversations for the authenticated user
   */
  static async getMyConversations(userId) {
    const conversations = await Conversation.find({
      participants: userId,
      isArchived: false,
    })
      .sort({ lastActivityAt: -1 })
      .populate('participants', 'name avatarUrl trustScore city neighbourhood')
      .populate('listing', 'title images exchangeMode pricing')
      .populate('lastMessage.sender', 'name');

    return conversations.map((convo) => {
      const obj = convo.toObject();
      // Format unread count for current user
      const unreadCount = convo.unreadCounts?.get(userId.toString()) || 0;
      // Get the other participant
      const otherParticipant = obj.participants.find(
        (p) => p._id.toString() !== userId.toString()
      );
      return {
        ...obj,
        unreadCount,
        otherParticipant,
      };
    });
  }

  /**
   * Fetch conversation header and message history
   */
  static async getConversationDetails(conversationId, userId) {
    const conversation = await Conversation.findById(conversationId)
      .populate('participants', 'name avatarUrl trustScore city neighbourhood')
      .populate('listing', 'title images exchangeMode pricing city neighbourhood')
      .populate('exchange', 'status exchangeMode returnDueDate');

    if (!conversation) {
      throw ApiError.notFound('Conversation');
    }

    const isParticipant = conversation.participants.some(
      (p) => p._id.toString() === userId.toString()
    );
    if (!isParticipant) {
      throw ApiError.forbidden('You are not a participant in this conversation');
    }

    // Mark messages as read and clear unread count for current user
    if (conversation.unreadCounts) {
      conversation.unreadCounts.set(userId.toString(), 0);
      await conversation.save();
    }

    await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: userId },
        isRead: false,
      },
      {
        $set: { isRead: true, readAt: new Date() },
      }
    );

    const messages = await Message.find({ conversation: conversationId })
      .sort({ createdAt: 1 })
      .populate('sender', 'name avatarUrl');

    const otherParticipant = conversation.participants.find(
      (p) => p._id.toString() !== userId.toString()
    );

    return {
      conversation,
      otherParticipant,
      messages,
    };
  }

  /**
   * Send a message inside a conversation with Socket.IO real-time delivery
   */
  static async sendMessage(conversationId, senderId, text, io) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw ApiError.notFound('Conversation');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === senderId.toString()
    );
    if (!isParticipant) {
      throw ApiError.forbidden('You are not authorized to send messages in this conversation');
    }

    // 1. Create message
    const message = new Message({
      conversation: conversationId,
      sender: senderId,
      text,
    });
    await message.save();

    // 2. Update conversation lastMessage & lastActivityAt
    conversation.lastMessage = {
      text,
      sender: senderId,
      createdAt: new Date(),
    };
    conversation.lastActivityAt = new Date();

    // 3. Increment unread count for other participant(s)
    conversation.participants.forEach((participantId) => {
      const pidStr = participantId.toString();
      if (pidStr !== senderId.toString()) {
        const currentCount = conversation.unreadCounts.get(pidStr) || 0;
        conversation.unreadCounts.set(pidStr, currentCount + 1);
      }
    });

    await conversation.save();

    const populatedMessage = await Message.findById(message._id).populate(
      'sender',
      'name avatarUrl'
    );

    // 4. Real-time Socket.IO emission
    if (io) {
      const convoIdStr = conversation._id.toString();
      // Room for this specific conversation window
      io.to(`conversation_${convoIdStr}`).emit('new_message', populatedMessage);

      // Notification to recipient's personal user room
      conversation.participants.forEach((participantId) => {
        const pidStr = participantId.toString();
        if (pidStr !== senderId.toString()) {
          io.to(`user_${pidStr}`).emit('message_notification', {
            conversationId: convoIdStr,
            message: populatedMessage,
          });
        }
      });
    }

    return populatedMessage;
  }
}

