import { api } from './api.js';

export const notificationsService = {
  getMy: async (params = {}) => {
    const res = await api.get('/notifications', { params });
    return res.data;
  },
  markAsRead: async (id) => {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data;
  },
  markAllAsRead: async () => {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },
  remove: async (id) => {
    const res = await api.delete(`/notifications/${id}`);
    return res.data;
  },
};
