import API from "./api";

export const sendSignupOtp = (mobileNumber) =>
  API.post("/v1/business-signup/send-otp", { mobile_number: mobileNumber });

export const verifySignupOtp = (mobileNumber, code) =>
  API.post("/v1/business-signup/verify-otp", {
    mobile_number: mobileNumber,
    code,
  });

export const completeSignup = (data) =>
  API.post("/v1/business-signup/complete", data);
