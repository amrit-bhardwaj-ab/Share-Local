/**
 * modules/listings/listing.controller.js
 *
 * HTTP handlers for Marketplace Listings.
 */

import { ListingService } from './listing.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { persistUploadedImage } from '../../middleware/upload.js';
import { ApiError } from '../../utils/ApiError.js';

export class ListingController {
  /**
   * POST /api/v1/listings
   */
  static create = asyncHandler(async (req, res) => {
    const listing = await ListingService.createListing(req.user.userId, req.body);
    return sendSuccess(res, 201, 'Listing created successfully', listing);
  });

  /**
   * POST /api/v1/listings/upload-images
   */
  static uploadImages = asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      throw ApiError.badRequest('Please select at least one image to upload');
    }
    const uploaded = await Promise.all(
      files.map((file) => persistUploadedImage(file, 'sharelocal/listings'))
    );
    return sendSuccess(res, 201, 'Images uploaded successfully', uploaded);
  });

  /**
   * GET /api/v1/listings
   */
  static getAll = asyncHandler(async (req, res) => {
    const { listings, meta } = await ListingService.getListings(req.query, req.user);
    return sendSuccess(res, 200, 'Listings retrieved', listings, meta);
  });

  /**
   * GET /api/v1/listings/my
   */
  static getMyListings = asyncHandler(async (req, res) => {
    const listings = await ListingService.getMyListings(req.user.userId);
    return sendSuccess(res, 200, 'User listings retrieved', listings);
  });

  /**
   * GET /api/v1/listings/:id
   */
  static getById = asyncHandler(async (req, res) => {
    const listing = await ListingService.getListingById(req.params.id, req.query, req.user);
    return sendSuccess(res, 200, 'Listing details retrieved', listing);
  });

  /**
   * PATCH /api/v1/listings/:id
   */
  static update = asyncHandler(async (req, res) => {
    const listing = await ListingService.updateListing(
      req.params.id,
      req.user.userId,
      req.body,
      req.user.role
    );
    return sendSuccess(res, 200, 'Listing updated successfully', listing);
  });

  /**
   * DELETE /api/v1/listings/:id
   */
  static delete = asyncHandler(async (req, res) => {
    const result = await ListingService.deleteListing(
      req.params.id,
      req.user.userId,
      req.user.role
    );
    return sendSuccess(res, 200, 'Listing deleted', result);
  });
}

