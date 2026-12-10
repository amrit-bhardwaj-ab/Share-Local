/**
 * modules/communities/communities.service.js
 *
 * Service for creating, discovering, joining, and verifying college/neighbourhood communities.
 */

import crypto from 'crypto';
import Community from './community.model.js';
import User from '../users/users.model.js';
import Listing from '../listings/listing.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertRealEmailDomain } from '../../utils/emailUtils.js';
import { sendVerificationOtpEmail } from '../../utils/mailer.js';
import { calculateTrustScore } from '../../utils/reputationUtils.js';
import { escapeRegex } from '../../utils/regexUtils.js';

// Ephemeral short-lived OTP store for institutional domain email verification (15 min TTL)
const domainOtpStore = new Map();

function slugify(text) {
  return (
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    crypto.randomBytes(2).toString('hex')
  );
}

function hashCode(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function formatCommunitySummary(doc, currentUserId = null) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.inviteCode;

  const activeMembers = (obj.members || []).filter((m) => m.status === 'active');
  const pendingMembers = (obj.members || []).filter((m) => m.status === 'pending');

  const myMembership = currentUserId
    ? (obj.members || []).find(
        (m) => (m.user?._id?.toString?.() || m.user?.toString?.()) === currentUserId.toString()
      )
    : null;

  return {
    ...obj,
    memberCount: activeMembers.length,
    pendingCount: pendingMembers.length,
    myMembershipStatus: myMembership?.status || null,
    myRole: myMembership?.role || null,
    isMember: myMembership?.status === 'active',
    isCommunityAdmin: myMembership?.role === 'admin' && myMembership?.status === 'active',
  };
}

export class CommunitiesService {
  /**
   * Create a new community or institution circle
   */
  static async createCommunity(userId, data) {
    const user = await User.findById(userId);
    if (!user) throw ApiError.unauthorized('User not found');

    const {
      name,
      description,
      type,
      joinPolicy = 'open',
      inviteCode,
      allowedEmailDomains = [],
      city,
      state = '',
      neighbourhood = '',
      coordinates,
    } = data;

    if (joinPolicy === 'invite_code' && (!inviteCode || inviteCode.trim().length < 4)) {
      throw ApiError.badRequest('Please provide an invite code of at least 4 characters.');
    }

    if (joinPolicy === 'domain_email' && allowedEmailDomains.length === 0) {
      throw ApiError.badRequest(
        'Please specify at least one allowed institutional email domain (e.g. mnit.ac.in).'
      );
    }

    const community = new Community({
      name,
      slug: slugify(name),
      description,
      type,
      joinPolicy,
      inviteCode: joinPolicy === 'invite_code' ? inviteCode.trim().toUpperCase() : null,
      allowedEmailDomains: allowedEmailDomains.map((d) => d.trim().toLowerCase().replace(/^@/, '')),
      city: city || user.city,
      state: state || user.state || '',
      neighbourhood: neighbourhood || user.neighbourhood || '',
      location: {
        type: 'Point',
        coordinates:
          Array.isArray(coordinates) && coordinates.length === 2
            ? coordinates
            : user.location?.coordinates || [0, 0],
      },
      creator: user._id,
      members: [
        {
          user: user._id,
          role: 'admin',
          status: 'active',
          verifiedMethod: 'creator',
        },
      ],
    });

    await community.save();

    await User.findByIdAndUpdate(userId, { $addToSet: { communities: community._id } });

    return formatCommunitySummary(community, userId);
  }

  /**
   * List communities with optional search, type, or city filter
   */
  static async getCommunities(queryParams = {}, currentUserId = null) {
    const { search, type, city } = queryParams;
    const query = { isActive: true };

    if (type && type !== 'all') {
      query.type = type;
    }
    if (city && city.trim()) {
      query.city = new RegExp(escapeRegex(city.trim()), 'i');
    }
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ name: regex }, { description: regex }, { neighbourhood: regex }, { city: regex }];
    }

    const docs = await Community.find(query).sort({ createdAt: -1 }).limit(100);
    return docs.map((d) => formatCommunitySummary(d, currentUserId));
  }

  /**
   * Get communities where the user is an active or pending member
   */
  static async getMyCommunities(userId) {
    const docs = await Community.find({
      isActive: true,
      'members.user': userId,
    }).sort({ createdAt: -1 });
    return docs.map((d) => formatCommunitySummary(d, userId));
  }

  /**
   * Get community details, members (if active member), and community listings
   */
  static async getCommunityById(id, currentUserId = null) {
    const community = await Community.findById(id)
      .populate('creator', 'name avatarUrl trustScore')
      .populate('members.user', 'name avatarUrl trustScore isVerified city neighbourhood');

    if (!community || !community.isActive) {
      throw ApiError.notFound('Community');
    }

    const summary = formatCommunitySummary(community, currentUserId);

    // Only expose member roster & community_only listings to active members
    if (!summary.isMember) {
      summary.members = [];
    }

    const listingQuery = {
      community: community._id,
      status: 'active',
    };
    if (!summary.isMember) {
      listingQuery.visibility = 'public';
    }

    const listings = await Listing.find(listingQuery)
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('category', 'name slug icon')
      .populate('owner', 'name avatarUrl trustScore isVerified city neighbourhood');

    return {
      ...summary,
      listings,
    };
  }

  /**
   * Join a community according to its joinPolicy
   */
  static async joinCommunity(communityId, userId, { inviteCode = '', institutionalEmail = '' } = {}) {
    const community = await Community.findById(communityId).select('+inviteCode');
    if (!community || !community.isActive) {
      throw ApiError.notFound('Community');
    }

    const user = await User.findById(userId);
    if (!user) throw ApiError.unauthorized('User not found');

    const existing = community.members.find((m) => m.user.toString() === userId);
    if (existing) {
      if (existing.status === 'active') {
        throw ApiError.conflict('You are already an active member of this community');
      }
      throw ApiError.conflict('Your membership request is pending approval');
    }

    if (community.joinPolicy === 'open') {
      community.members.push({
        user: user._id,
        role: 'member',
        status: 'active',
        verifiedMethod: 'open',
      });
      await community.save();
      await User.findByIdAndUpdate(userId, { $addToSet: { communities: community._id } });
      return { status: 'active', community: formatCommunitySummary(community, userId) };
    }

    if (community.joinPolicy === 'invite_code') {
      if (!inviteCode || inviteCode.trim().toUpperCase() !== community.inviteCode) {
        throw ApiError.badRequest('Invalid invite code for this community');
      }
      community.members.push({
        user: user._id,
        role: 'member',
        status: 'active',
        verifiedMethod: 'invite_code',
      });
      await community.save();
      await User.findByIdAndUpdate(userId, { $addToSet: { communities: community._id } });
      return { status: 'active', community: formatCommunitySummary(community, userId) };
    }

    if (community.joinPolicy === 'domain_email') {
      const targetEmail = (institutionalEmail || user.email || '').trim().toLowerCase();
      await assertRealEmailDomain(targetEmail);
      const domain = targetEmail.split('@')[1];
      if (!community.allowedEmailDomains.includes(domain)) {
        throw ApiError.badRequest(
          `Your email domain (@${domain}) does not match allowed domains: ${community.allowedEmailDomains
            .map((d) => `@${d}`)
            .join(', ')}`
        );
      }

      // If it's the user's already-verified primary email, join immediately
      if (targetEmail === user.email && user.isVerified) {
        community.members.push({
          user: user._id,
          role: 'member',
          status: 'active',
          verifiedMethod: 'domain_email',
          verifiedEmail: targetEmail,
        });
        await community.save();
        user.communities.addToSet(community._id);
        if (['college', 'university', 'workplace'].includes(community.type)) {
          user.institutionName = community.name;
          user.institutionVerified = true;
          user.trustScore = calculateTrustScore(user);
        }
        await user.save();
        return { status: 'active', community: formatCommunitySummary(community, userId) };
      }

      // Otherwise dispatch a 6-digit OTP to their institutional email
      const otp = String(crypto.randomInt(100000, 999999));
      const key = `${communityId}:${userId}`;
      domainOtpStore.set(key, {
        otpHash: hashCode(otp),
        email: targetEmail,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });

      const mailResult = await sendVerificationOtpEmail({
        to: targetEmail,
        name: user.name,
        otp,
      });

      return {
        status: 'otp_sent',
        email: targetEmail,
        emailDeliveryMode: mailResult.deliveredVia,
      };
    }

    // admin_approval
    community.members.push({
      user: user._id,
      role: 'member',
      status: 'pending',
      verifiedMethod: 'admin_approval',
    });
    await community.save();
    return { status: 'pending', community: formatCommunitySummary(community, userId) };
  }

  /**
   * Verify institutional email 6-digit OTP to activate membership
   */
  static async verifyInstitutionalOtp(communityId, userId, otp) {
    const key = `${communityId}:${userId}`;
    const entry = domainOtpStore.get(key);
    if (!entry || entry.expiresAt < Date.now()) {
      domainOtpStore.delete(key);
      throw ApiError.badRequest('Verification code expired or not found. Please request again.');
    }

    if (hashCode(otp) !== entry.otpHash) {
      throw ApiError.badRequest('Invalid 6-digit institutional verification code.');
    }

    const community = await Community.findById(communityId);
    if (!community) throw ApiError.notFound('Community');

    const user = await User.findById(userId);
    if (!user) throw ApiError.notFound('User');

    if (!community.members.some((m) => m.user.toString() === userId && m.status === 'active')) {
      community.members.push({
        user: user._id,
        role: 'member',
        status: 'active',
        verifiedMethod: 'domain_email',
        verifiedEmail: entry.email,
      });
      await community.save();
    }

    user.communities.addToSet(community._id);
    if (['college', 'university', 'workplace'].includes(community.type)) {
      user.institutionName = community.name;
      user.institutionVerified = true;
      user.trustScore = calculateTrustScore(user);
    }
    await user.save();
    domainOtpStore.delete(key);

    return { status: 'active', community: formatCommunitySummary(community, userId) };
  }

  /**
   * Community admin approves or removes a member
   */
  static async manageMember(communityId, adminUserId, targetUserId, action) {
    const community = await Community.findById(communityId);
    if (!community) throw ApiError.notFound('Community');

    const acting = community.members.find(
      (m) => m.user.toString() === adminUserId && m.status === 'active'
    );
    if (!acting || !['admin', 'moderator'].includes(acting.role)) {
      throw ApiError.forbidden('Only community admins can manage members');
    }

    const target = community.members.find((m) => m.user.toString() === targetUserId);
    if (!target) throw ApiError.notFound('Member request');

    if (action === 'approve') {
      target.status = 'active';
      await community.save();
      const targetUser = await User.findById(targetUserId);
      if (targetUser) {
        targetUser.communities.addToSet(community._id);
        if (['college', 'university', 'workplace'].includes(community.type)) {
          targetUser.institutionName = community.name;
          targetUser.institutionVerified = true;
          targetUser.trustScore = calculateTrustScore(targetUser);
        }
        await targetUser.save();
      }
    } else if (action === 'reject' || action === 'remove') {
      if (target.user.toString() === community.creator.toString()) {
        throw ApiError.badRequest('Cannot remove the community creator');
      }
      community.members = community.members.filter((m) => m.user.toString() !== targetUserId);
      await community.save();
      await User.findByIdAndUpdate(targetUserId, { $pull: { communities: community._id } });
    } else {
      throw ApiError.badRequest('Invalid member action');
    }

    return this.getCommunityById(communityId, adminUserId);
  }

  /**
   * Leave a community
   */
  static async leaveCommunity(communityId, userId) {
    const community = await Community.findById(communityId);
    if (!community) throw ApiError.notFound('Community');

    if (community.creator.toString() === userId) {
      throw ApiError.badRequest('Community creator cannot leave their own community');
    }

    community.members = community.members.filter((m) => m.user.toString() !== userId);
    await community.save();
    await User.findByIdAndUpdate(userId, { $pull: { communities: community._id } });

    return { left: true };
  }
}

