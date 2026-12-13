import API from "./api";
import { useAuthStore } from "../stores/authStore";

// Screens for owners and branch managers: always about the selected business.
const businessId = () => useAuthStore().company?.id;
const clean = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));
const forBusiness = (params = {}) => ({ params: { business_id: businessId(), ...clean(params) } });
const approver = () => ({ approved_by: useAuthStore().user.id });

export const getStaffAttendanceDay = (date, filters) =>
  API.get("/v1/admin/staff-attendance", forBusiness({ from: date, to: date, ...filters }));
export const updateStaffAttendance = (staffMemberId, payload) =>
  API.put(`/v1/staff-attendance/${staffMemberId}`, { business_id: businessId(), ...clean(payload) });
/** Closes today: staff who did not check in are marked absent. */
export const closeAttendance = (branchIds) =>
  API.post("/v1/attendance/close", { business_id: businessId(), branch_ids: branchIds });

export const getLeaveRequests = () => API.get("/v1/staff-leaves", forBusiness());
export const approveLeave = (id) => API.post(`/v1/staff-leaves/${id}/approve`, approver());
export const rejectLeave = (id, reason) =>
  API.post(`/v1/staff-leaves/${id}/reject`, { ...approver(), rejection_reason: reason });

export const getLeaveTypes = () => API.get("/v1/leave-types", forBusiness());
export const saveLeaveType = (id, payload) =>
  id
    ? API.put(`/v1/leave-types/${id}`, payload)
    : API.post("/v1/leave-types", { ...payload, business_id: businessId() });
export const deleteLeaveType = (id) => API.delete(`/v1/leave-types/${id}`);

export const getLeavePolicies = () => API.get("/v1/leave-policies", forBusiness());
export const getLeavePolicyOptions = () => API.get(`/v1/leave-policies/meta/${businessId()}`);
export const saveLeavePolicy = (id, payload) =>
  id
    ? API.put(`/v1/leave-policies/${id}`, payload)
    : API.post("/v1/leave-policies", { ...payload, business_id: businessId() });
export const deleteLeavePolicy = (id) => API.delete(`/v1/leave-policies/${id}`);

export const getAdvanceRequests = () => API.get("/v1/staff-advances", forBusiness());
export const approveAdvance = (id) => API.post(`/v1/staff-advances/${id}/approve`, approver());
export const rejectAdvance = (id, reason) =>
  API.post(`/v1/staff-advances/${id}/reject`, { ...approver(), rejection_reason: reason });

export const getCustomerReport = () =>
  API.get(`/v1/admin/customers/${businessId()}`, { params: { include_pending: 1 } });
export const getCustomerDetails = (id) => API.get(`/v1/admin/customer-complete-details/${id}`);
export const getPendingCustomerDetails = (id) => API.get(`/v1/admin/pending-customers/${id}`, forBusiness());

export const getEarnings = (filters) =>
  API.get("/v1/reports/earning", forBusiness({ include_pending: 1, ...filters }));
/** `business` is for the super admin, who has no selected business. */
export const getAttendanceSalary = (year, month, business) =>
  API.get("/v1/reports/attendance-salary", forBusiness({ year, month, business_id: business ?? businessId() }));

export const getAttendanceSettings = () => API.get(`/v1/attendance/settings/${businessId()}`);
export const saveAttendanceSettings = (payload) =>
  API.post("/v1/attendance/settings", { ...payload, business_id: businessId() });
export const getAdvanceSettings = () => API.get(`/v1/businesses/${businessId()}/advance-settings`);
export const saveAdvanceSettings = (payload) =>
  API.put(`/v1/businesses/${businessId()}/advance-settings`, payload);
export const getCouponSettings = () => API.get("/v1/coupon-settings", forBusiness());
export const saveCouponSettings = (payload) => API.put("/v1/coupon-settings", payload, forBusiness());

export const getTaxStaff = () => API.get(`/v1/staff/${businessId()}`);
export const getTaxProfile = (staffMemberId) => API.get(`/v1/staff/${staffMemberId}/tax-profile`);
export const saveTaxProfile = (staffMemberId, payload) =>
  API.post(`/v1/staff/${staffMemberId}/tax-profile`, payload);
