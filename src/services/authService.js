import axios from "axios";
import API from "./api";

export const login = (data) => API.post("/v1/user/login", data);
export const signup = async (data) => {
  const res = await API.post("/v1/user/register", data);
  return res.data;
};
export const getRegistrationMetaData = () => API.get("/v1/registration/meta");
export const logout = () => API.post("/v1/user/logout");
export const numberVerification = (data) =>
  API.post("/v1/user/verify-number", data);
// Forgotten password: WhatsApp code, then the new password (as in the mobile app).
export const sendPasswordOtp = (mobileNumber) =>
  API.post(`/v1/user/send/whatsapp-otp/${encodeURIComponent(mobileNumber)}`);
export const verifyPasswordOtp = (mobileNumber, code) =>
  API.post("/v1/user/verify-otp", { mobile_number: mobileNumber, code });
export const changePasswordByNumber = (data) =>
  API.post("/v1/user/change-password-by-number", data);
export const resetPassword = (data) =>
  API.post("/v1/user/reset-password", data);
export const getBusinessCategories = () =>
  API.get("/v1/registration/business-categories");
export const saveBusinessDetails = async (data) => {
  const res = await API.post("/v1/user/business-details", data);
  return res.data;
};
export const userEmailVerification = (verifyUrl) => API.get(verifyUrl);
export const getProfile = () => API.get("/v1/user/profile");
export const updateProfile = (data) => {
  if (data instanceof FormData) {
    data.append("_method", "PUT");
    return API.post("/v1/user/profile", data);
  }
  return API.put("/v1/user/profile", data);
};
export const changePassword = (data) =>
  API.put("/v1/user/change-password", data);
export const getStates = (countryId) => API.get(`/v1/states/${countryId}`);
export const verifyEmail = (data) =>
  API.post("/v1/user/profile/verify-email", data);
export const requestMobileVerification = (data) =>
  API.post("/v1/user/profile/verify-number", data);
export const updateBusinessDetails = (data) => {
  if (data instanceof FormData) {
    data.append("_method", "PUT");
    return API.post("/v1/user/business-profile", data);
  }
  return API.put("/v1/user/business-profile", data);
};
export const verifyStaffInvitation = (token) =>
  API.post("/v1/staff/verify-invitation", { token });
export const setStaffPassword = (data) =>
  API.post("/v1/staff/set-password", data);
