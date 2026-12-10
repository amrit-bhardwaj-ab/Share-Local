/**
 * services/messagingService.js
 *
 * API client functions for Conversations and Chat Messages.
 */

import { api } from './api.js';

export const messagingService = {
  /**
   * Start or fetch existing conversation
   */
  async startConversation(data) {
    const response = await api.post('/conversations', data);
    return response.data.data;
  },

  /**
   * Fetch all conversations for the logged-in user
   */
  async getMyConversations() {
    const response = await api.get('/conversations');
    return response.data.data;
  },

  /**
   * Get messages and participant details for a conversation
   */
  async getConversationDetails(conversationId) {
    const response = await api.get(`/conversations/${conversationId}`);
    return response.data.data;
  },

  /**
   * Send a message inside a conversation
   */
  async sendMessage(conversationId, text) {
    const response = await api.post(`/conversations/${conversationId}/messages`, { text });
    return response.data.data;
  },
};

