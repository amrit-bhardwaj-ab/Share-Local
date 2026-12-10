/**
 * services/exchangesService.js
 *
 * API client functions for Confirmed Exchanges and Lifecycles.
 */

import { api } from './api.js';

export const exchangesService = {
  /**
   * Fetch user's exchanges
   */
  async getMyExchanges(params = {}) {
    const response = await api.get('/exchanges', { params });
    return response.data.data;
  },

  /**
   * Get single exchange details by ID
   */
  async getExchangeById(id) {
    const response = await api.get(`/exchanges/${id}`);
    return response.data.data;
  },

  /**
   * Confirm item handover or service session started (with 4-digit Handover PIN)
   */
  async confirmHandover(id, { note = '', handoverPin = '' } = {}) {
    const response = await api.put(`/exchanges/${id}/handover`, { note, handoverPin });
    return response.data.data;
  },

  /**
   * Save agreed meetup location and time
   */
  async updateMeetupPlan(id, { meetupLocation, meetupTime }) {
    const response = await api.put(`/exchanges/${id}/meetup`, { meetupLocation, meetupTime });
    return response.data.data;
  },

  /**
   * Borrower/renter initiates item return
   */
  async initiateReturn(id, note = '') {
    const response = await api.put(`/exchanges/${id}/return-initiate`, { note });
    return response.data.data;
  },

  /**
   * Confirm return of lent or rented item (with 4-digit Return PIN & condition check)
   */
  async confirmReturn(id, data = {}) {
    const response = await api.put(`/exchanges/${id}/return-confirm`, data);
    return response.data.data;
  },

  /**
   * Buyer/requester confirms condition inspected & item received
   */
  async completeExchange(id, { note = '', conditionVerified = true, handoverPin = '' } = {}) {
    const response = await api.put(`/exchanges/${id}/complete`, {
      note,
      conditionVerified,
      handoverPin,
    });
    return response.data.data;
  },

  /**
   * Flag an issue or safety dispute on an exchange
   */
  async raiseDispute(id, reason = '') {
    const response = await api.put(`/exchanges/${id}/dispute`, { reason });
    return response.data.data;
  },
  /**
   * Cancel an uncompleted exchange and restore the listing
   */
  async cancelExchange(id, reason = '') {
    const response = await api.put(`/exchanges/${id}/cancel`, { reason });
    return response.data.data;
  },
};

