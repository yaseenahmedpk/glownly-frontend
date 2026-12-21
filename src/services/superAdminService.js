import API from "./api";

const BASE_URL = "/v1/admin/super-admin";

/** Resolves to { data, options }: the business and the lists its edit form needs. */
export const getBusinessDetails = (id) => API.get(`${BASE_URL}/businesses/${id}`);
export const updateBusinessDetails = (id, payload) => API.put(`${BASE_URL}/businesses/${id}`, payload);

export const getCustomerProfile = (id) => API.get(`${BASE_URL}/customers/${id}`);

export const getCustomerTiers = () => API.get("/v1/customer-tiers");
export const saveCustomerTier = (id, payload) =>
  id ? API.put(`/v1/customer-tiers/${id}`, payload) : API.post("/v1/customer-tiers", payload);
export const deleteCustomerTier = (id) => API.delete(`/v1/customer-tiers/${id}`);

export const getRewardsProgress = (businessId, month) =>
  API.get("/v1/admin/rewards/progress", { params: { business_id: businessId, month } });
export const updateRewardTarget = (branchId, payload) =>
  API.put(`/v1/admin/rewards/branches/${branchId}/target`, payload);

// The shop app is the only one that asks for updates.
const APP = "shop";
export const getAppVersions = () => API.get(`${BASE_URL}/app-versions`, { params: { app: APP } });
export const saveAppVersion = (payload) => API.put(`${BASE_URL}/app-versions`, { app: APP, ...payload });
export const getAppUpdateResponses = (params) =>
  API.get(`${BASE_URL}/app-update-responses`, { params: { app: APP, ...params } });

export const getPackages = () => API.get(`${BASE_URL}/packages`);
export const savePackage = (id, payload) =>
  id ? API.put(`${BASE_URL}/packages/${id}`, payload) : API.post(`${BASE_URL}/packages`, payload);
export const deletePackage = (id) => API.delete(`${BASE_URL}/packages/${id}`);

export const getFeatures = () => API.get(`${BASE_URL}/features`);
export const saveFeature = (id, payload) =>
  id ? API.put(`${BASE_URL}/features/${id}`, payload) : API.post(`${BASE_URL}/features`, payload);
export const deleteFeature = (id) => API.delete(`${BASE_URL}/features/${id}`);

/** `features`: [{ feature_id, state: inherit | on | off, value? }] */
export const updateBusinessFeatures = (businessId, features) =>
  API.put(`${BASE_URL}/businesses/${businessId}/features`, { features });
