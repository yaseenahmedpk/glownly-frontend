import API from "./api";

const BASE_URL = "/v1/admin/activity-logs";

export const getActivityLogs = (params) => API.get(BASE_URL, { params });

export const getActivityLogFilters = () => API.get(`${BASE_URL}/filters`);
