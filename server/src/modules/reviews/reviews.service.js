/**
 * modules/reviews/reviews.service.js
 *
 * Core service for Exchange Reviews and User Reputation Aggregation.
 */

import Review from './reviews.model.js';
import Exchange from '../exchanges/exchanges.model.js';
import User from '../users/users.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { calculateTrustScore } from '../../utils/reputationUtils.js';

export class ReviewsService {
  /**
   * Post a review for a completed exchange
   */
  static async createReview(reviewerId, data) {
    const { exchangeId, rating, comment, tags, wouldExchangeAgain } = data;

    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    if (exchange.status !== 'completed') {
      throw ApiError.forbidden('Reviews can only be submitted after an exchange is completed');
    }

    // Determine who is being reviewed (the counterparty)
    let revieweeId;
    if (exchange.provider.toString() === reviewerId) {
      revieweeId = exchange.requester;
    } else if (exchange.requester.toString() === reviewerId) {
      revieweeId = exchange.provider;
    } else {
      throw ApiError.forbidden('You were not a participant in this exchange');
    }

    // Check if user has already reviewed this exchange
    const existing = await Review.findOne({
      exchange: exchangeId,
      reviewer: reviewerId,
    });
    if (existing) {
      throw ApiError.conflict('You have already submitted a review for this exchange');
    }

    const review = new Review({
      exchange: exchangeId,
      reviewer: reviewerId,
      reviewee: revieweeId,
      listing: exchange.listing,
      rating,
      comment,
      tags: tags || [],
      wouldExchangeAgain: wouldExchangeAgain !== undefined ? wouldExchangeAgain : true,
    });
    await review.save();

    // ── Update Reviewee's Aggregate Reputation ─────────────────────────────
    const allUserReviews = await Review.find({ reviewee: revieweeId });
    const totalReviews = allUserReviews.length;
    const averageRating =
      allUserReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews;

    const reviewee = await User.findById(revieweeId);
    if (reviewee) {
      reviewee.averageRating = parseFloat(averageRating.toFixed(1));
      reviewee.totalReviews = totalReviews;
      reviewee.trustScore = calculateTrustScore(reviewee);
      await reviewee.save();
    }

    return Review.findById(review._id)
      .populate('reviewer', 'name avatarUrl trustScore city neighbourhood')
      .populate('listing', 'title images exchangeMode');
  }

  /**
   * Get all reviews received by a user
   */
  static async getUserReviews(userId) {
    return Review.find({ reviewee: userId })
      .sort({ createdAt: -1 })
      .populate('reviewer', 'name avatarUrl trustScore city neighbourhood')
      .populate('listing', 'title images exchangeMode');
  }

  /**
   * Get all reviews linked to a specific listing
   */
  static async getListingReviews(listingId) {
    return Review.find({ listing: listingId })
      .sort({ createdAt: -1 })
      .populate('reviewer', 'name avatarUrl trustScore city neighbourhood');
  }
}

