/**
 * modules/needs/needs.service.js
 *
 * Service for Public "Looking For" / Need Requests Board.
 */

import Need from './need.model.js';
import User from '../users/users.model.js';
import Category from '../categories/category.model.js';
import Listing from '../listings/listing.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/apiResponse.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { escapeRegex } from '../../utils/regexUtils.js';

function isValidCoords(c) {
  return Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);
}

function haversineDistanceKm(coords1, coords2) {
  if (!isValidCoords(coords1) || !isValidCoords(coords2)) return null;
  const [lng1, lat1] = coords1;
  const [lng2, lat2] = coords2;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function sanitizeNeed(doc, refCoords = null, viewerUserId = null) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const distanceKm = refCoords ? haversineDistanceKm(refCoords, obj.location?.coordinates) : null;
  const seekerId = obj.seeker?._id?.toString?.() || obj.seeker?.toString?.();
  const isOwner = viewerUserId && seekerId === viewerUserId.toString();

  if (!isOwner && obj.location) {
    obj.location = { type: 'Point' };
  }
  obj.distanceKm = distanceKm;
  return obj;
}

export class NeedsService {
  static async createNeed(userId, data) {
    const user = await User.findById(userId);
    if (!user) throw ApiError.unauthorized('User not found');

    if (data.category) {
      const cat = await Category.findById(data.category);
      if (!cat) throw ApiError.badRequest('Invalid category ID');
    }

    let coordinates = data.coordinates;
    if (!isValidCoords(coordinates)) {
      coordinates = isValidCoords(user.location?.coordinates)
        ? user.location.coordinates
        : [0, 0];
    }

    const need = await Need.create({
      title: data.title,
      description: data.description,
      category: data.category || null,
      exchangeMode: data.exchangeMode || 'lend',
      urgency: data.urgency || 'medium',
      budgetMax: ['give', 'lend'].includes(data.exchangeMode) ? 0 : Number(data.budgetMax || 0),
      neededUntil: data.neededUntil || null,
      city: data.city || user.city || '',
      neighbourhood: data.neighbourhood || user.neighbourhood || '',
      location: { type: 'Point', coordinates },
      seeker: user._id,
    });

    const populated = await Need.findById(need._id)
      .populate('category', 'name slug icon')
      .populate('seeker', 'name avatarUrl trustScore isVerified city neighbourhood');

    return sanitizeNeed(populated, null, userId);
  }

  static async getNeeds(queryParams = {}, currentUser = null) {
    const { page, limit, skip } = parsePagination(queryParams);
    const {
      status = 'open',
      exchangeMode,
      urgency,
      category,
      city,
      search,
      lat,
      lng,
      radiusKm,
      mine,
    } = queryParams;

    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    if (mine === 'true' && currentUser?.userId) {
      query.seeker = currentUser.userId;
      if (!queryParams.status) delete query.status;
    }
    if (exchangeMode && exchangeMode !== 'all') {
      query.exchangeMode = exchangeMode;
    }
    if (urgency && urgency !== 'all') {
      query.urgency = urgency;
    }
    if (category) {
      query.category = category;
    }
    if (city && city.trim()) {
      query.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
    }
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ title: rx }, { description: rx }];
    }

    let refCoords = null;
    if (lat !== undefined && lng !== undefined) {
      const pLat = parseFloat(lat);
      const pLng = parseFloat(lng);
      if (!isNaN(pLat) && !isNaN(pLng) && !(pLat === 0 && pLng === 0)) {
        refCoords = [pLng, pLat];
      }
    } else if (isValidCoords(currentUser?.userDoc?.location?.coordinates)) {
      refCoords = currentUser.userDoc.location.coordinates;
    }

    if (refCoords && radiusKm && radiusKm !== 'all' && radiusKm !== 'city') {
      const rKm = parseFloat(radiusKm);
      if (!isNaN(rKm) && rKm > 0) {
        query.location = {
          $geoWithin: {
            $centerSphere: [refCoords, rKm / 6378.1],
          },
        };
      }
    }

    const [docs, total] = await Promise.all([
      Need.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('category', 'name slug icon')
        .populate('seeker', 'name avatarUrl trustScore isVerified city neighbourhood')
        .populate('responses.responder', 'name avatarUrl trustScore isVerified')
        .populate('responses.listing', 'title images exchangeMode pricing'),
      Need.countDocuments(query),
    ]);

    return {
      needs: docs.map((d) => sanitizeNeed(d, refCoords, currentUser?.userId)),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  static async getNeedById(id, currentUser = null) {
    const need = await Need.findById(id)
      .populate('category', 'name slug icon')
      .populate('seeker', 'name avatarUrl trustScore isVerified city neighbourhood')
      .populate('responses.responder', 'name avatarUrl trustScore isVerified city')
      .populate('responses.listing', 'title images exchangeMode pricing status');

    if (!need) throw ApiError.notFound('Need request');
    return sanitizeNeed(need, null, currentUser?.userId);
  }

  static async respondToNeed(needId, userId, { message, listingId = null }, io = null) {
    const need = await Need.findById(needId);
    if (!need) throw ApiError.notFound('Need request');
    if (need.status !== 'open') {
      throw ApiError.badRequest('This need request is no longer open for responses');
    }
    if (need.seeker.toString() === userId.toString()) {
      throw ApiError.badRequest('You cannot respond to your own need request');
    }

    if (listingId) {
      const listing = await Listing.findById(listingId);
      if (!listing || listing.owner.toString() !== userId.toString()) {
        throw ApiError.badRequest('Referenced listing must exist and belong to you');
      }
    }

    need.responses.push({
      responder: userId,
      message,
      listing: listingId || null,
    });
    await need.save();

    const responder = await User.findById(userId).select('name');
    await NotificationsService.createAndEmit(io, {
      recipient: need.seeker,
      sender: userId,
      type: 'need_response',
      title: 'Someone can help with your request!',
      message: `${responder?.name || 'A neighbour'} replied to "${need.title}"`,
      link: '/needs',
      metadata: { needId: need._id },
    });

    return NeedsService.getNeedById(need._id, { userId });
  }

  static async updateNeedStatus(needId, userId, status, fulfilledBy = null, userRole = 'user') {
    const need = await Need.findById(needId);
    if (!need) throw ApiError.notFound('Need request');

    if (need.seeker.toString() !== userId.toString() && userRole !== 'admin') {
      throw ApiError.forbidden('Only the creator of this request can update its status');
    }

    need.status = status;
    if (status === 'fulfilled') {
      need.fulfilledBy = fulfilledBy || null;
      need.fulfilledAt = new Date();
    } else if (status === 'open') {
      need.fulfilledBy = null;
      need.fulfilledAt = null;
    }

    await need.save();
    return NeedsService.getNeedById(need._id, { userId });
  }

  static async deleteNeed(needId, userId, userRole = 'user') {
    const need = await Need.findById(needId);
    if (!need) throw ApiError.notFound('Need request');

    if (need.seeker.toString() !== userId.toString() && userRole !== 'admin') {
      throw ApiError.forbidden('You do not have permission to remove this request');
    }

    await need.deleteOne();
    return { deleted: true };
  }
}

