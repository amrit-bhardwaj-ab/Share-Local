/**
 * services/adminService.js
 *
 * API client for Admin & Moderation endpoints.
 */

import { api } from './api.js';

export const adminService = {
  async getStats() {
    const { data } = await api.get('/admin/stats');
    return data.data;
  },

  async getReports(status = 'all') {
    const { data } = await api.get('/admin/reports', { params: { status } });
    return data.data;
  },

  async updateReport(id, payload) {
    const { data } = await api.patch(`/admin/reports/${id}`, payload);
    return data.data;
  },

  async getDisputes(status = 'disputed') {
    const { data } = await api.get('/admin/disputes', { params: { status } });
    return data.data;
  },

  async resolveDispute(id, payload) {
    const { data } = await api.put(`/admin/disputes/${id}/resolve`, payload);
    return data.data;
  },

  async getUsers(search = '') {
    const { data } = await api.get('/admin/users', { params: { search } });
    return data.data;
  },

  async toggleBan(id, { isBanned, reason = '' }) {
    const { data } = await api.put(`/admin/users/${id}/ban`, { isBanned, reason });
    return data.data;
  },

  async verifyInstitution(id, verified = true) {
    const { data } = await api.put(`/admin/users/${id}/verify-institution`, { verified });
    return data.data;
  },

  async updateUserRole(id, role) {
    const { data } = await api.patch(`/admin/users/${id}/role`, { role });
    return data.data;
  },

  async getListings(status = 'active', search = '') {
    const { data } = await api.get('/admin/listings', { params: { status, search } });
    return data.data;
  },

  async takeDownListing(id) {
    const { data } = await api.delete(`/admin/listings/${id}`);
    return data.data;
  },
};

