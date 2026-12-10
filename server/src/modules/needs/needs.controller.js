/**
 * modules/needs/needs.controller.js
 */

import { NeedsService } from './needs.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class NeedsController {
  static create = asyncHandler(async (req, res) => {
    const need = await NeedsService.createNeed(req.user.userId, req.body);
    return sendSuccess(res, 201, 'Need request published to neighbours', need);
  });

  static getAll = asyncHandler(async (req, res) => {
    const result = await NeedsService.getNeeds(req.query, req.user || null);
    return sendSuccess(res, 200, 'Need requests retrieved', result.needs, result.meta);
  });

  static getById = asyncHandler(async (req, res) => {
    const need = await NeedsService.getNeedById(req.params.id, req.user || null);
    return sendSuccess(res, 200, 'Need request retrieved', need);
  });

  static respond = asyncHandler(async (req, res) => {
    const io = req.app?.locals?.io || null;
    const need = await NeedsService.respondToNeed(
      req.params.id,
      req.user.userId,
      req.body,
      io
    );
    return sendSuccess(res, 200, 'Response posted and neighbour notified', need);
  });

  static updateStatus = asyncHandler(async (req, res) => {
    const need = await NeedsService.updateNeedStatus(
      req.params.id,
      req.user.userId,
      req.body.status,
      req.body.fulfilledBy || null,
      req.user.role
    );
    return sendSuccess(res, 200, 'Need request status updated', need);
  });

  static remove = asyncHandler(async (req, res) => {
    const result = await NeedsService.deleteNeed(req.params.id, req.user.userId, req.user.role);
    return sendSuccess(res, 200, 'Need request deleted', result);
  });
}

