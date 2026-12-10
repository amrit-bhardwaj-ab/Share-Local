/**
 * modules/messaging/messaging.controller.js
 *
 * HTTP handlers for Conversations and Messages.
 */

import { MessagingService } from './messaging.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class MessagingController {
  /**
   * POST /api/v1/conversations
   */
  static start = asyncHandler(async (req, res) => {
    const io = req.app.locals.io;
    const conversation = await MessagingService.startConversation(
      req.user.userId,
      req.body,
      io
    );
    return sendSuccess(res, 201, 'Conversation started', conversation);
  });

  /**
   * GET /api/v1/conversations
   */
  static getMyConversations = asyncHandler(async (req, res) => {
    const conversations = await MessagingService.getMyConversations(req.user.userId);
    return sendSuccess(res, 200, 'Conversations retrieved', conversations);
  });

  /**
   * GET /api/v1/conversations/:id
   */
  static getDetails = asyncHandler(async (req, res) => {
    const details = await MessagingService.getConversationDetails(
      req.params.id,
      req.user.userId
    );
    return sendSuccess(res, 200, 'Conversation messages retrieved', details);
  });

  /**
   * POST /api/v1/conversations/:id/messages
   */
  static sendMessage = asyncHandler(async (req, res) => {
    const io = req.app.locals.io;
    const message = await MessagingService.sendMessage(
      req.params.id,
      req.user.userId,
      req.body.text,
      io
    );
    return sendSuccess(res, 201, 'Message sent', message);
  });
}

