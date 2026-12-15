import API from "./api";

// Website contact form messages (super admins only).
const BASE_URL = "/v1/admin/super-admin/contact-messages";

export const CONTACT_TOPICS = ["general", "demo", "free_offer", "support", "account_deletion"];

export const CONTACT_STATUSES = ["new", "read", "replied", "archived"];

export const getContactMessages = (params) => API.get(BASE_URL, { params });

export const getContactMessage = (id) => API.get(`${BASE_URL}/${id}`);

export const updateContactMessageStatus = (id, status) => API.patch(`${BASE_URL}/${id}/status`, { status });
