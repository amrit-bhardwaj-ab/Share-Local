/**
 * services/requestsService.js
 *
 * API client functions for Exchange Requests.
 */

import { api } from './api.js';

export const requestsService = {
  /**
   * Submit new exchange request
   */
  async createRequest(data) {
    const response = await api.post('/requests', data);
    return response.data.data;
  },

  /**
   * Fetch user's requests (sent, received, or all)
   */
  async getMyRequests(params = {}) {
    const response = await api.get('/requests', { params });
    return response.data.data;
  },

  /**
   * Accept an incoming request (provider only)
   */
  async acceptRequest(id, data = {}) {
    const response = await api.put(`/requests/${id}/accept`, data);
    return response.data.data;
  },

  /**
   * Reject an incoming request (provider only)
   */
  async rejectRequest(id, reason = '') {
    const response = await api.put(`/requests/${id}/reject`, { reason });
    return response.data.data;
  },

  /**
   * Cancel an outgoing request (requester only)
   */
  async cancelRequest(id) {
    const response = await api.put(`/requests/${id}/cancel`);
    return response.data.data;
  },
};

