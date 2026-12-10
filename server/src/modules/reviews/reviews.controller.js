/**
 * modules/reviews/reviews.controller.js
 *
 * HTTP handlers for Exchange Reviews.
 */

import { ReviewsService } from './reviews.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export class ReviewsController {
  /**
   * POST /api/v1/reviews
   */
  static create = asyncHandler(async (req, res) => {
    const review = await ReviewsService.createReview(req.user.userId, req.body);
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: review.reviewee,
      sender: req.user.userId,
      type: 'review_received',
      title: 'New Exchange Review',
      message: `${review.reviewer?.name || 'A neighbour'} rated your exchange ${review.rating}/5 ★`,
      link: '/profile',
      metadata: { reviewId: review._id },
    });
    return sendSuccess(res, 201, 'Review submitted successfully', review);
  });

  /**
   * GET /api/v1/reviews/user/:userId
   */
  static getUserReviews = asyncHandler(async (req, res) => {
    const reviews = await ReviewsService.getUserReviews(req.params.userId);
    return sendSuccess(res, 200, 'User reviews retrieved', reviews);
  });

  /**
   * GET /api/v1/reviews/listing/:listingId
   */
  static getListingReviews = asyncHandler(async (req, res) => {
    const reviews = await ReviewsService.getListingReviews(req.params.listingId);
    return sendSuccess(res, 200, 'Listing reviews retrieved', reviews);
  });
}

