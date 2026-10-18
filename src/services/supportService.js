import API from "./api";

export const getSupportConversations = () =>
  API.get("/v1/agent/support-conversations");

export const getConversationMessages = (conversationId) =>
  API.get(`/v1/conversations/${conversationId}/messages`);

export const sendMessage = (conversationId, data) =>
  API.post(`/v1/conversations/${conversationId}/messages`, data);

export const markAsRead = (conversationId) =>
  API.put(`/v1/conversations/${conversationId}/read`);
