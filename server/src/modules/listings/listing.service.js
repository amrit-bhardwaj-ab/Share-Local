/**
 * modules/listings/listing.service.js
 *
 * Core service for Marketplace Listings (Items & Services).
 *
 * Implements:
 * - Listing creation with mode-strict pricing & metadata
 * - Comprehensive filtering: text search, category, mode, pricing, condition, visibility
 * - Real geospatial proximity search with distance calculation (km) & nearest sorting
 * - Coordinate privacy protection (never exposes exact residential coordinates publicly)
 * - Atomic view count increments & owner permission checks
 */

import Listing from './listing.model.js';
import User from '../users/users.model.js';
import Category from '../categories/category.model.js';
import Community from '../communities/community.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/apiResponse.js';
import { deleteFromCloudinary } from '../../utils/cloudinary.js';
import { escapeRegex } from '../../utils/regexUtils.js';

function isValidCoords(c) {
  return Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);
}

function haversineDistanceKm(coords1, coords2) {
  if (!isValidCoords(coords1) || !isValidCoords(coords2)) {
    return null;
  }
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

function sanitizeListingForViewer(doc, refCoords = null, viewerUserId = null) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const listingCoords = obj.location?.coordinates;
  const distanceKm = refCoords ? haversineDistanceKm(refCoords, listingCoords) : null;

  const ownerId = obj.owner?._id?.toString?.() || obj.owner?.toString?.();
  const isOwner = viewerUserId && ownerId === viewerUserId.toString();

  // Never expose exact residential coordinates publicly to non-owners
  if (!isOwner && obj.location) {
    obj.location = {
      type: 'Point',
    };
  }

  obj.distanceKm = distanceKm;
  return obj;
}

export class ListingService {
  /**
   * Create a new item or service listing
   */
  static async createListing(userId, data) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.unauthorized('User not found');
    }

    const category = await Category.findById(data.category);
    if (!category) {
      throw ApiError.badRequest('Invalid category ID');
    }

    if (data.community) {
      const communityDoc = await Community.findById(data.community);
      if (!communityDoc || !communityDoc.isActive) {
        throw ApiError.badRequest('Invalid or inactive community');
      }
      const isMember = communityDoc.members.some(
        (m) => m.user.toString() === userId.toString() && m.status === 'active'
      );
      if (!isMember && user.role !== 'admin') {
        throw ApiError.forbidden('You must be an active member of this community to post inside it');
      }
    }

    let coordinates = data.coordinates;
    if (!isValidCoords(coordinates)) {
      coordinates = isValidCoords(user.location?.coordinates)
        ? user.location.coordinates
        : [0, 0];
    }

    let images = [];
    if (data.images && data.images.length > 0) {
      images = data.images.map((img) =>
        typeof img === 'string' ? { url: img, publicId: null } : img
      );
    }

    // Enforce pricing consistency with exchange mode
    const pricing = { ...(data.pricing || {}) };
    if (data.exchangeMode === 'give' || data.exchangeMode === 'lend') {
      pricing.isFree = true;
      pricing.amount = 0;
      pricing.unit = 'flat';
    } else if (pricing.isFree) {
      pricing.amount = 0;
    }

    const listing = new Listing({
      ...data,
      pricing,
      images,
      owner: user._id,
      city: data.city || user.city || '',
      neighbourhood: data.neighbourhood || user.neighbourhood || '',
      locationLabel:
        data.locationLabel ||
        [data.neighbourhood || user.neighbourhood, data.city || user.city]
          .filter(Boolean)
          .join(', '),
      location: {
        type: 'Point',
        coordinates,
      },
    });

    await listing.save();

    const populated = await Listing.findById(listing._id)
      .populate('category', 'name slug icon')
      .populate('owner', 'name avatarUrl trustScore isVerified city neighbourhood')
      .populate('community', 'name slug type');

    return sanitizeListingForViewer(populated, null, userId);
  }

  /**
   * Query and filter marketplace listings with real geospatial proximity & distance sorting
   */
  static async getListings(queryParams, currentUser = null) {
    const { page, limit, skip } = parsePagination(queryParams);
    const {
      search,
      category,
      listingType,
      exchangeMode,
      isFree,
      minPrice,
      maxPrice,
      condition,
      community,
      city,
      neighbourhood,
      lat,
      lng,
      radiusKm,
      sortBy = 'nearest',
    } = queryParams;

    const query = { status: 'active' };

    if (community) {
      query.community = community;
    }

    if (listingType && ['item', 'service'].includes(listingType)) {
      query.listingType = listingType;
    }

    if (category) {
      if (category.match(/^[0-9a-fA-F]{24}$/)) {
        query.category = category;
      } else {
        const catDoc = await Category.findOne({ slug: category });
        if (catDoc) query.category = catDoc._id;
      }
    }

    if (exchangeMode && exchangeMode !== 'all') {
      const modes = exchangeMode.split(',').map((m) => m.trim());
      query.exchangeMode = { $in: modes };
    }

    if (isFree === 'true' || isFree === true) {
      query['pricing.isFree'] = true;
    } else if (isFree === 'false' || isFree === false) {
      query['pricing.isFree'] = false;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      query['pricing.amount'] = {};
      if (minPrice !== undefined && !isNaN(Number(minPrice))) {
        query['pricing.amount'].$gte = Number(minPrice);
      }
      if (maxPrice !== undefined && !isNaN(Number(maxPrice))) {
        query['pricing.amount'].$lte = Number(maxPrice);
      }
    }

    if (condition && condition !== 'all') {
      query.condition = condition;
    }

    if (city && city.trim() !== '') {
      query.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
    }
    if (neighbourhood && neighbourhood.trim() !== '') {
      query.neighbourhood = new RegExp(escapeRegex(neighbourhood.trim()), 'i');
    }

    // Visibility rule: community_only listings are strictly scoped to active members of that community (or same city when unlinked)
    if (!currentUser) {
      query.visibility = { $ne: 'community_only' };
    } else if (currentUser.role !== 'admin') {
      const memberCommunities = await Community.find({
        isActive: true,
        members: {
          $elemMatch: {
            user: currentUser.userId,
            status: 'active',
          },
        },
      }).select('_id');

      const memberCommunityIds = memberCommunities.map((c) => c._id);
      const userCity = currentUser.userDoc?.city;

      const communityOrClauses = [
        { visibility: { $ne: 'community_only' } },
        { owner: currentUser.userId },
      ];

      if (memberCommunityIds.length > 0) {
        communityOrClauses.push({
          visibility: 'community_only',
          community: { $in: memberCommunityIds },
        });
      }

      if (userCity) {
        communityOrClauses.push({
          visibility: 'community_only',
          community: null,
          city: new RegExp(`^${escapeRegex(userCity.trim())}$`, 'i'),
        });
      }

      query.$and = query.$and || [];
      query.$and.push({ $or: communityOrClauses });
    }

    if (search && search.trim() !== '') {
      query.$text = { $search: search.trim() };
    }

    // Reference coordinates: explicit query coords first, otherwise logged-in user's profile coords
    let refCoords = null;
    if (lat !== undefined && lng !== undefined) {
      const parsedLat = parseFloat(lat);
      const parsedLng = parseFloat(lng);
      if (!isNaN(parsedLat) && !isNaN(parsedLng) && !(parsedLat === 0 && parsedLng === 0)) {
        refCoords = [parsedLng, parsedLat];
      }
    } else if (isValidCoords(currentUser?.userDoc?.location?.coordinates)) {
      refCoords = currentUser.userDoc.location.coordinates;
    }

    // Apply geospatial radius filter when coordinates & numeric radiusKm are active
    if (refCoords && radiusKm && radiusKm !== 'all' && radiusKm !== 'city') {
      const radiusInKm = parseFloat(radiusKm);
      if (!isNaN(radiusInKm) && radiusInKm > 0) {
        const radiusInRadians = radiusInKm / 6378.1;
        query.location = {
          $geoWithin: {
            $centerSphere: [refCoords, radiusInRadians],
          },
        };
      }
    }

    // If sorting by nearest and we have reference coordinates, sort by distance using $geoNear or in-memory on bounded page
    if (sortBy === 'nearest' && refCoords) {
      const allMatched = await Listing.find(query)
        .populate('category', 'name slug icon')
        .populate('owner', 'name avatarUrl trustScore isVerified city neighbourhood')
        .populate('community', 'name slug type');

      const withDistances = allMatched
        .map((doc) => sanitizeListingForViewer(doc, refCoords, currentUser?.userId))
        .sort((a, b) => {
          const da = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
          const db = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
          if (da !== db) return da - db;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });

      const total = withDistances.length;
      const paginated = withDistances.slice(skip, skip + limit);

      return {
        listings: paginated,
        meta: buildPaginationMeta(page, limit, total),
      };
    }

    let sort = { createdAt: -1 };
    if (sortBy === 'price_asc') {
      sort = { 'pricing.amount': 1 };
    } else if (sortBy === 'price_desc') {
      sort = { 'pricing.amount': -1 };
    } else if (sortBy === 'popular') {
      sort = { viewCount: -1, createdAt: -1 };
    }

    const [listingsDocs, total] = await Promise.all([
      Listing.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('category', 'name slug icon')
        .populate('owner', 'name avatarUrl trustScore isVerified city neighbourhood')
        .populate('community', 'name slug type'),
      Listing.countDocuments(query),
    ]);

    const listings = listingsDocs.map((doc) =>
      sanitizeListingForViewer(doc, refCoords, currentUser?.userId)
    );

    return {
      listings,
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  /**
   * Get single listing by ID and increment its view count
   */
  static async getListingById(id, queryParams = {}, currentUser = null) {
    const listing = await Listing.findById(id)
      .populate('category', 'name slug icon description')
      .populate('community', 'name slug type joinPolicy')
      .populate(
        'owner',
        'name avatarUrl trustScore averageRating totalReviews totalExchanges isVerified institutionName institutionVerified city state neighbourhood bio createdAt'
      );

    if (!listing || listing.status === 'inactive') {
      throw ApiError.notFound('Listing');
    }

    if (listing.visibility === 'community_only') {
      const viewerId = currentUser?.userId?.toString();
      const ownerId = listing.owner?._id?.toString?.() || listing.owner?.toString?.();
      const isAdmin = currentUser?.role === 'admin';

      if (!viewerId) {
        throw ApiError.forbidden('Sign in and join this community to view community-only listings');
      }

      if (!isAdmin && viewerId !== ownerId && listing.community) {
        const commDoc = await Community.findById(listing.community._id || listing.community);
        const isMember = commDoc?.members?.some(
          (m) => m.user.toString() === viewerId && m.status === 'active'
        );
        if (!isMember) {
          throw ApiError.forbidden('You must be an active member of this community to view this listing');
        }
      }
    }

    Listing.findByIdAndUpdate(id, { $inc: { viewCount: 1 } }).exec();

    let refCoords = null;
    if (queryParams.lat !== undefined && queryParams.lng !== undefined) {
      const pLat = parseFloat(queryParams.lat);
      const pLng = parseFloat(queryParams.lng);
      if (!isNaN(pLat) && !isNaN(pLng) && !(pLat === 0 && pLng === 0)) {
        refCoords = [pLng, pLat];
      }
    } else if (isValidCoords(currentUser?.userDoc?.location?.coordinates)) {
      refCoords = currentUser.userDoc.location.coordinates;
    }

    return sanitizeListingForViewer(listing, refCoords, currentUser?.userId);
  }

  /**
   * Update listing details (only owner or admin)
   */
  static async updateListing(listingId, userId, updateData, userRole = 'user') {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw ApiError.notFound('Listing');
    }

    if (listing.owner.toString() !== userId && userRole !== 'admin') {
      throw ApiError.forbidden('You do not have permission to modify this listing');
    }

    const allowed = [
      'title',
      'description',
      'category',
      'exchangeMode',
      'visibility',
      'community',
      'pricing',
      'condition',
      'depositRequired',
      'depositAmount',
      'availability',
      'lendingTerms',
      'saleDetails',
      'serviceDetails',
      'images',
      'tags',
      'status',
      'city',
      'neighbourhood',
    ];

    allowed.forEach((field) => {
      if (updateData[field] !== undefined) {
        listing[field] = updateData[field];
      }
    });

    await listing.save();

    const updated = await Listing.findById(listing._id)
      .populate('category', 'name slug icon')
      .populate('owner', 'name avatarUrl trustScore isVerified city neighbourhood');

    return sanitizeListingForViewer(updated, null, userId);
  }

  /**
   * Soft-delete listing (mark as inactive)
   */
  static async deleteListing(listingId, userId, userRole = 'user') {
    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw ApiError.notFound('Listing');
    }

    if (listing.owner.toString() !== userId && userRole !== 'admin') {
      throw ApiError.forbidden('You do not have permission to delete this listing');
    }

    listing.status = 'inactive';
    await listing.save();

    // Clean up hosted Cloudinary assets (best-effort)
    if (Array.isArray(listing.images) && listing.images.length > 0) {
      await Promise.all(
        listing.images
          .filter((img) => img?.publicId && img.publicId.includes('/'))
          .map((img) => deleteFromCloudinary(img.publicId))
      );
    }

    return { id: listingId, status: 'inactive' };
  }

  /**
   * Get all listings posted by a specific user
   */
  static async getMyListings(userId) {
    return Listing.find({ owner: userId, status: { $ne: 'inactive' } })
      .sort({ createdAt: -1 })
      .populate('category', 'name slug icon');
  }
}
