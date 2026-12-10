/**
 * services/reviewsService.js
 *
 * API client functions for Verified Exchange Reviews and Community Ratings.
 */

import { api } from './api.js';

export const reviewsService = {
  /**
   * Post review for completed exchange
   */
  async createReview(data) {
    const response = await api.post('/reviews', data);
    return response.data.data;
  },

  /**
   * Get reviews received by a user
   */
  async getUserReviews(userId) {
    const response = await api.get(`/reviews/user/${userId}`);
    return response.data.data;
  },

  /**
   * Get reviews for a specific listing
   */
  async getListingReviews(listingId) {
    const response = await api.get(`/reviews/listing/${listingId}`);
    return response.data.data;
  },
};

