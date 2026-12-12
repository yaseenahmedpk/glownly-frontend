import API from "./api";

const base = (businessId) => `/v1/business-onboarding/${businessId}`;

export const getOnboarding = (businessId) =>
  API.get(base(businessId), { timeout: 10000 });
export const saveOnboardingProfile = (businessId, data) =>
  API.put(`${base(businessId)}/profile`, data);
export const saveOnboardingBranch = (businessId, data) =>
  API.put(`${base(businessId)}/branch`, data);
export const saveOnboardingServices = (businessId, services) =>
  API.put(`${base(businessId)}/services`, { services });
export const dismissOnboardingChecklist = (businessId) =>
  API.post(`${base(businessId)}/dismiss-checklist`);
