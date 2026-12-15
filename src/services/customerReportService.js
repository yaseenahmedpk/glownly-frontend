import API from "./api";

const BASE_URL = "/v1/admin/super-admin";

export const getCustomers = (params) => API.get(`${BASE_URL}/customers`, { params });

export const getCustomerVisits = (params) => API.get(`${BASE_URL}/customer-visits`, { params });

export const getPendingCustomers = (params) => API.get(`${BASE_URL}/pending-customers`, { params });

export const getPendingCustomerVisits = (params) => API.get(`${BASE_URL}/pending-customer-visits`, { params });

export const getPendingVisitWhatsAppLogs = (visitId) =>
  API.get(`${BASE_URL}/pending-customer-visits/${visitId}/whatsapp-logs`);
