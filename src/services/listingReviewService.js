import API from "./api";

// Super admin only.
const BASE_URL = "/v1/admin/super-admin/listings";

export const getListingReviews = (params) => API.get(BASE_URL, { params });
export const getListingReview = (id) => API.get(`${BASE_URL}/${id}`);
// `version` is the one the reviewer saw: the API refuses (409) when the shop has changed since.
export const approveListing = (id, version) => API.post(`${BASE_URL}/${id}/approve`, { version });
export const requestListingChanges = (id, data) => API.post(`${BASE_URL}/${id}/request-changes`, data);
export const pauseListing = (id) => API.post(`${BASE_URL}/${id}/pause`);
export const resumeListing = (id) => API.post(`${BASE_URL}/${id}/resume`);
