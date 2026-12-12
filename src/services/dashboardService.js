import API from "./api";

export function getDashboardStats(params = {}) {
  return API.get("/v1/admin/dashboard-stats", { params });
}

export function getBusinessDashboard(businessId, params = {}) {
  return API.get(`/v1/business-dashboard/${businessId}`, { params });
}

export function getSuperAdminDashboard(params = {}) {
  return API.get("/v1/admin/super-admin/dashboard", { params });
}

export function getSuperAdminDashboardFilters() {
  return API.get("/v1/admin/super-admin/dashboard/filters");
}
