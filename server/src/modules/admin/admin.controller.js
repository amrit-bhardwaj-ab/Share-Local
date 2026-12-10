/**
 * modules/admin/admin.controller.js
 */

import { AdminService } from './admin.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class AdminController {
  static getStats = asyncHandler(async (req, res) => {
    const stats = await AdminService.getOverviewStats();
    return sendSuccess(res, 200, 'Admin stats retrieved', stats);
  });

  static getReports = asyncHandler(async (req, res) => {
    const reports = await AdminService.getReports(req.query.status);
    return sendSuccess(res, 200, 'Reports retrieved', reports);
  });

  static updateReport = asyncHandler(async (req, res) => {
    const report = await AdminService.updateReport(
      req.params.id,
      req.body || {},
      req.user.userId
    );
    return sendSuccess(res, 200, 'Report updated', report);
  });

  static getDisputes = asyncHandler(async (req, res) => {
    const disputes = await AdminService.getDisputedExchanges(req.query.status);
    return sendSuccess(res, 200, 'Disputes retrieved', disputes);
  });

  static resolveDispute = asyncHandler(async (req, res) => {
    const exchange = await AdminService.resolveDispute(
      req.params.id,
      req.body || {},
      req.user.userId
    );
    return sendSuccess(res, 200, 'Dispute resolved', exchange);
  });

  static getUsers = asyncHandler(async (req, res) => {
    const users = await AdminService.getUsers(req.query.search);
    return sendSuccess(res, 200, 'Users retrieved', users);
  });

  static toggleBan = asyncHandler(async (req, res) => {
    const user = await AdminService.toggleBanUser(
      req.params.id,
      req.body || {},
      req.user.userId
    );
    return sendSuccess(
      res,
      200,
      user.isBanned ? 'User banned' : 'User unbanned',
      user
    );
  });

  static verifyInstitution = asyncHandler(async (req, res) => {
    const user = await AdminService.verifyInstitution(
      req.params.id,
      req.body?.verified !== false
    );
    return sendSuccess(res, 200, 'Institution verification updated', user);
  });

  static updateUserRole = asyncHandler(async (req, res) => {
    const user = await AdminService.updateUserRole(
      req.params.id,
      req.body?.role,
      req.user.userId
    );
    return sendSuccess(res, 200, 'User role updated', user);
  });

  static getListings = asyncHandler(async (req, res) => {
    const listings = await AdminService.getListings(req.query.status, req.query.search);
    return sendSuccess(res, 200, 'Listings retrieved', listings);
  });

  static takeDownListing = asyncHandler(async (req, res) => {
    const listing = await AdminService.takeDownListing(req.params.id);
    return sendSuccess(res, 200, 'Listing taken down', listing);
  });
}

