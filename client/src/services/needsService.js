import { api } from './api.js';

export const needsService = {
  getAll: async (params = {}) => {
    const res = await api.get('/needs', { params });
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/needs/${id}`);
    return res.data;
  },
  create: async (payload) => {
    const res = await api.post('/needs', payload);
    return res.data;
  },
  respond: async (id, payload) => {
    const res = await api.post(`/needs/${id}/respond`, payload);
    return res.data;
  },
  updateStatus: async (id, status, fulfilledBy = null) => {
    const res = await api.patch(`/needs/${id}/status`, { status, fulfilledBy });
    return res.data;
  },
  remove: async (id) => {
    const res = await api.delete(`/needs/${id}`);
    return res.data;
  },
};
