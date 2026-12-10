/**
 * modules/requests/requests.controller.js
 *
 * HTTP handlers for Exchange Requests.
 */

import { RequestsService } from './requests.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class RequestsController {
  /**
   * POST /api/v1/requests
   */
  static create = asyncHandler(async (req, res) => {
    const request = await RequestsService.createRequest(req.user.userId, req.body);
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: request.provider?._id || request.provider,
      sender: req.user.userId,
      type: 'request_received',
      title: 'New Exchange Request',
      message: `${request.requester?.name || 'A neighbour'} requested "${request.listing?.title || 'your listing'}"`,
      link: '/requests?tab=received',
      metadata: { requestId: request._id },
    });
    return sendSuccess(res, 201, 'Exchange request sent to provider', request);
  });

  /**
   * GET /api/v1/requests
   */
  static getMyRequests = asyncHandler(async (req, res) => {
    const { type, status } = req.query;
    const requests = await RequestsService.getMyRequests(req.user.userId, type, status);
    return sendSuccess(res, 200, 'Requests retrieved', requests);
  });

  /**
   * PUT /api/v1/requests/:id/accept
   */
  static accept = asyncHandler(async (req, res) => {
    const result = await RequestsService.acceptRequest(
      req.params.id,
      req.user.userId,
      req.body
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: result.exchange?.requester?._id || result.request?.requester,
      sender: req.user.userId,
      type: 'request_accepted',
      title: 'Request Accepted!',
      message: `Your request for "${result.exchange?.listing?.title || 'a listing'}" was accepted. Check your Handover PIN!`,
      link: '/requests?tab=deals',
      metadata: { requestId: result.request?._id, exchangeId: result.exchange?._id },
    });
    return sendSuccess(res, 200, 'Request accepted and exchange created', result);
  });

  /**
   * PUT /api/v1/requests/:id/reject
   */
  static reject = asyncHandler(async (req, res) => {
    const request = await RequestsService.rejectRequest(
      req.params.id,
      req.user.userId,
      req.body?.reason
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: request.requester?._id || request.requester,
      sender: req.user.userId,
      type: 'request_rejected',
      title: 'Request Declined',
      message: request.rejectionReason || 'Provider could not accept this request.',
      link: '/requests?tab=sent',
      metadata: { requestId: request._id },
    });
    return sendSuccess(res, 200, 'Request rejected', request);
  });

  /**
   * PUT /api/v1/requests/:id/cancel
   */
  static cancel = asyncHandler(async (req, res) => {
    const request = await RequestsService.cancelRequest(req.params.id, req.user.userId);
    return sendSuccess(res, 200, 'Request cancelled', request);
  });
}

