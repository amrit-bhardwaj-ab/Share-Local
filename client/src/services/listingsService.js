/**
 * services/listingsService.js
 *
 * API client functions for categories and marketplace listings.
 */

import { api } from './api.js';

export const listingsService = {
  /**
   * Fetch all categories
   */
  async getCategories(type) {
    const params = type ? { type } : {};
    const { data } = await api.get('/categories', { params });
    return data.data;
  },

  /**
   * Fetch listings with query filters and pagination
   */
  async getListings(params = {}) {
    const { data } = await api.get('/listings', { params });
    return data;
  },

  /**
   * Get single listing details by ID
   */
  async getListingById(id) {
    const { data } = await api.get(`/listings/${id}`);
    return data.data;
  },

  /**
   * Upload listing image files
   */
  async uploadImages(files) {
    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));
    const { data } = await api.post('/listings/upload-images', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },

  /**
   * Create new listing
   */
  async createListing(listingData) {
    const { data } = await api.post('/listings', listingData);
    return data.data;
  },

  /**
   * Update existing listing
   */
  async updateListing(id, updateData) {
    const { data } = await api.patch(`/listings/${id}`, updateData);
    return data.data;
  },

  /**
   * Delete listing
   */
  async deleteListing(id) {
    const { data } = await api.delete(`/listings/${id}`);
    return data.data;
  },

  /**
   * Get current user's listings
   */
  async getMyListings() {
    const { data } = await api.get('/listings/my');
    return data.data;
  },
};

