import API from "./api";

// Super admin WhatsApp inbox. New messages arrive on the private Echo channel
// WHATSAPP_INBOX_CHANNEL; these calls load the inbox and catch up after a
// reconnection.
const BASE_URL = "/v1/admin/super-admin/whatsapp";

export const WHATSAPP_INBOX_CHANNEL = "super-admin.whatsapp";

export const WHATSAPP_EVENTS = {
  MESSAGE_RECEIVED: ".whatsapp.message.received",
  CONVERSATION_READ: ".whatsapp.conversation.read",
};

export const getWhatsAppConversations = (params) => API.get(`${BASE_URL}/conversations`, { params });

export const getWhatsAppMessages = (conversationId, params) =>
  API.get(`${BASE_URL}/conversations/${conversationId}/messages`, { params });

export const markWhatsAppConversationRead = (conversationId) =>
  API.post(`${BASE_URL}/conversations/${conversationId}/read`);
