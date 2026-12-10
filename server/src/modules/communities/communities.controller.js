/**
 * modules/communities/communities.controller.js
 */

import { CommunitiesService } from './communities.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class CommunitiesController {
  static create = asyncHandler(async (req, res) => {
    const community = await CommunitiesService.createCommunity(req.user.userId, req.body);
    return sendSuccess(res, 201, 'Community created successfully', community);
  });

  static getAll = asyncHandler(async (req, res) => {
    const communities = await CommunitiesService.getCommunities(req.query, req.user?.userId);
    return sendSuccess(res, 200, 'Communities retrieved', communities);
  });

  static getMy = asyncHandler(async (req, res) => {
    const communities = await CommunitiesService.getMyCommunities(req.user.userId);
    return sendSuccess(res, 200, 'Your communities retrieved', communities);
  });

  static getById = asyncHandler(async (req, res) => {
    const community = await CommunitiesService.getCommunityById(req.params.id, req.user?.userId);
    return sendSuccess(res, 200, 'Community details retrieved', community);
  });

  static join = asyncHandler(async (req, res) => {
    const result = await CommunitiesService.joinCommunity(
      req.params.id,
      req.user.userId,
      req.body || {}
    );
    const msg =
      result.status === 'active'
        ? 'Joined community successfully!'
        : result.status === 'otp_sent'
        ? `Verification code sent to ${result.email}`
        : 'Membership request submitted for approval';
    return sendSuccess(res, 200, msg, result);
  });

  static verifyDomainOtp = asyncHandler(async (req, res) => {
    const result = await CommunitiesService.verifyInstitutionalOtp(
      req.params.id,
      req.user.userId,
      req.body.otp
    );
    return sendSuccess(res, 200, 'Institutional email verified and community joined!', result);
  });

  static manageMember = asyncHandler(async (req, res) => {
    const community = await CommunitiesService.manageMember(
      req.params.id,
      req.user.userId,
      req.params.userId,
      req.body?.action
    );
    if (req.body?.action === 'approve') {
      await NotificationsService.createAndEmit(req.app?.locals?.io, {
        recipient: req.params.userId,
        sender: req.user.userId,
        type: 'community_approved',
        title: 'Community Membership Approved',
        message: `Welcome! You are now an active member of ${community.name}.`,
        link: `/communities/${req.params.id}`,
        metadata: { communityId: req.params.id },
      });
    }
    return sendSuccess(res, 200, 'Membership updated', community);
  });

  static leave = asyncHandler(async (req, res) => {
    const result = await CommunitiesService.leaveCommunity(req.params.id, req.user.userId);
    return sendSuccess(res, 200, 'Left community', result);
  });
}
