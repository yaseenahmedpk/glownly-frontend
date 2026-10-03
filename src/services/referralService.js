import API from "./api";

export const validateReferral = (code) =>
  API.get(`/v1/validate/referral/${code}`);

export const registerCustomerByReferral = (data) =>
  API.post("/v1/customer-registration-by-referral", data);

export const verifyOtp = (data) =>
  API.post("/v1/user/verify-otp", data);
