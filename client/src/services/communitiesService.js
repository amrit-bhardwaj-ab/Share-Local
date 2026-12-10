import { api } from './api.js';

export const communitiesService = {
  getAll: async (params = {}) => {
    const res = await api.get('/communities', { params });
    return res.data;
  },
  getMy: async () => {
    const res = await api.get('/communities/my');
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/communities/${id}`);
    return res.data;
  },
  create: async (payload) => {
    const res = await api.post('/communities', payload);
    return res.data;
  },
  join: async (id, payload = {}) => {
    const res = await api.post(`/communities/${id}/join`, payload);
    return res.data;
  },
  verifyDomainOtp: async (id, otp) => {
    const res = await api.post(`/communities/${id}/verify-domain-email`, { otp });
    return res.data;
  },
  manageMember: async (communityId, userId, action) => {
    const res = await api.patch(`/communities/${communityId}/members/${userId}`, { action });
    return res.data;
  },
  leave: async (id) => {
    const res = await api.delete(`/communities/${id}/leave`);
    return res.data;
  },
};
