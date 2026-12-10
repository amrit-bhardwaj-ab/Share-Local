/**
 * modules/admin/admin.service.js
 *
 * Moderation, safety report review, dispute mediation, and user/institution verification service.
 */

import User from '../users/users.model.js';
import Listing from '../listings/listing.model.js';
import Exchange from '../exchanges/exchanges.model.js';
import Report from '../reports/reports.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { calculateTrustScore } from '../../utils/reputationUtils.js';
import { deleteFromCloudinary } from '../../utils/cloudinary.js';
import { escapeRegex } from '../../utils/regexUtils.js';

export class AdminService {
  /**
   * Dashboard overview metrics
   */
  static async getOverviewStats() {
    const [
      totalUsers,
      verifiedUsers,
      bannedUsers,
      activeListings,
      completedExchanges,
      disputedExchanges,
      openReports,
      pendingInstitutions,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ isBanned: true }),
      Listing.countDocuments({ status: 'active' }),
      Exchange.countDocuments({ status: 'completed' }),
      Exchange.countDocuments({ status: 'disputed' }),
      Report.countDocuments({ status: { $in: ['open', 'under_review'] } }),
      User.countDocuments({
        institutionName: { $nin: ['', null] },
        institutionVerified: false,
      }),
    ]);

    return {
      totalUsers,
      verifiedUsers,
      bannedUsers,
      activeListings,
      completedExchanges,
      disputedExchanges,
      openReports,
      pendingInstitutions,
    };
  }

  /**
   * List safety reports with populated reporter and target summary
   */
  static async getReports(status = 'all') {
    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }

    const reports = await Report.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('reporter', 'name email trustScore');

    return Promise.all(
      reports.map(async (rep) => {
        const obj = rep.toObject();
        if (obj.targetType === 'listing') {
          obj.targetDetails = await Listing.findById(obj.targetId)
            .select('title status exchangeMode owner city neighbourhood')
            .populate('owner', 'name email isBanned');
        } else if (obj.targetType === 'user') {
          obj.targetDetails = await User.findById(obj.targetId).select(
            'name email isBanned trustScore'
          );
        } else if (obj.targetType === 'exchange') {
          obj.targetDetails = await Exchange.findById(obj.targetId)
            .select('status exchangeMode disputeReason amountPaid')
            .populate('listing', 'title');
        }
        return obj;
      })
    );
  }

  /**
   * Update report status and optionally deactivate target listing or ban owner
   */
  static async updateReport(reportId, { status, action }, adminUserId) {
    const report = await Report.findById(reportId);
    if (!report) {
      throw ApiError.notFound('Report');
    }

    if (action === 'deactivate_listing' && report.targetType === 'listing') {
      await this.takeDownListing(report.targetId);
    }

    if (action === 'ban_owner' && report.targetType === 'listing') {
      const listing = await Listing.findById(report.targetId).select('owner');
      if (listing?.owner && listing.owner.toString() !== adminUserId) {
        await this.toggleBanUser(
          listing.owner.toString(),
          { isBanned: true, reason: `Banned following safety report (${report.reason})` },
          adminUserId
        );
      }
    }

    if (status) {
      report.status = status;
    }
    await report.save();

    return report;
  }

  /**
   * List disputed (or all) exchanges for mediation
   */
  static async getDisputedExchanges(status = 'disputed') {
    const query = status && status !== 'all' ? { status } : {};
    return Exchange.find(query)
      .sort({ updatedAt: -1 })
      .limit(100)
      .populate('listing', 'title exchangeMode status')
      .populate('provider', 'name email trustScore isBanned')
      .populate('requester', 'name email trustScore isBanned');
  }

  /**
   * Mediate and resolve a disputed exchange
   */
  static async resolveDispute(exchangeId, { resolution, note = '' }, adminUserId) {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    if (resolution === 'cancel_and_restore') {
      exchange.status = 'cancelled';
      exchange.timeline.push({
        event: 'admin_dispute_cancelled',
        timestamp: new Date(),
        actor: adminUserId,
        note: note || 'Moderator cancelled disputed exchange and restored listing.',
      });
      await exchange.save();
      await Listing.findByIdAndUpdate(exchange.listing, { status: 'active' });
    } else if (resolution === 'mark_completed') {
      exchange.status = 'completed';
      exchange.completedDate = new Date();
      exchange.timeline.push({
        event: 'admin_dispute_completed',
        timestamp: new Date(),
        actor: adminUserId,
        note: note || 'Moderator closed dispute as completed.',
      });
      await exchange.save();
      if (['sell', 'give'].includes(exchange.exchangeMode)) {
        await Listing.findByIdAndUpdate(exchange.listing, { status: 'completed' });
      } else {
        await Listing.findByIdAndUpdate(exchange.listing, { status: 'active' });
      }
    } else {
      throw ApiError.badRequest('Invalid dispute resolution action');
    }

    return exchange;
  }

  /**
   * Search and manage community users
   */
  static async getUsers(search = '') {
    const query = {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { name: regex },
        { email: regex },
        { city: regex },
        { institutionName: regex },
      ];
    }

    return User.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .select(
        'name email role isVerified institutionName institutionVerified trustScore totalExchanges city neighbourhood isBanned bannedReason isDeactivated createdAt'
      );
  }

  /**
   * Ban or unban a user account
   */
  static async toggleBanUser(targetUserId, { isBanned, reason = '' }, adminUserId) {
    if (targetUserId === adminUserId) {
      throw ApiError.badRequest('You cannot ban your own account');
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      throw ApiError.notFound('User');
    }

    if (user.role === 'admin' && isBanned) {
      throw ApiError.forbidden('Cannot ban an admin account directly');
    }

    user.isBanned = Boolean(isBanned);
    user.bannedReason = isBanned ? reason || 'Violated community safety guidelines' : null;
    if (isBanned) {
      user.refreshToken = null;
    }
    await user.save();

    if (isBanned) {
      await Listing.updateMany(
        { owner: targetUserId, status: { $in: ['active', 'reserved'] } },
        { $set: { status: 'inactive' } }
      );
    }

    return user;
  }

  /**
   * Approve or revoke institution verification status
   */
  static async verifyInstitution(targetUserId, verified = true) {
    const user = await User.findById(targetUserId);
    if (!user) {
      throw ApiError.notFound('User');
    }

    user.institutionVerified = Boolean(verified);
    user.trustScore = calculateTrustScore(user);
    await user.save();

    return user;
  }

  /**
   * Update user role (admin only)
   */
  static async updateUserRole(targetUserId, role, adminUserId) {
    if (targetUserId === adminUserId) {
      throw ApiError.badRequest('You cannot change your own role');
    }
    if (!['user', 'moderator', 'admin'].includes(role)) {
      throw ApiError.badRequest('Invalid role');
    }

    const user = await User.findByIdAndUpdate(
      targetUserId,
      { $set: { role } },
      { new: true }
    ).select('name email role isVerified');

    if (!user) {
      throw ApiError.notFound('User');
    }

    return user;
  }

  /**
   * List marketplace listings for moderation
   */
  static async getListings(status = 'active', search = '') {
    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ title: regex }, { city: regex }, { neighbourhood: regex }];
    }

    return Listing.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('owner', 'name email isBanned')
      .populate('category', 'name');
  }

  /**
   * Moderator takedown of an offending listing
   */
  static async takeDownListing(listingId) {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw ApiError.notFound('Listing');
    }

    listing.status = 'inactive';
    await listing.save();

    if (Array.isArray(listing.images) && listing.images.length > 0) {
      await Promise.all(
        listing.images
          .filter((img) => img?.publicId && img.publicId.includes('/'))
          .map((img) => deleteFromCloudinary(img.publicId))
      );
    }

    return listing;
  }
}

