import API from "./api";
import { getBranches } from "./branchService";
import { useAuthStore } from "../stores/authStore";
import { currentBusinessId, ownStaffMember } from "../helpers/staffSelf";

// Every call is about the signed-in staff member, never about a colleague.
const withStaff = (request) => {
  const staff = ownStaffMember();
  return staff ? request(staff) : Promise.reject(new Error("Staff member not found"));
};

const clean = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value));

export const getStaffHome = () =>
  withStaff((staff) =>
    API.get("/v1/staff-dashboard-stats", { params: { business_id: staff.business_id } }),
  );

export const getTodayStatus = () =>
  withStaff((staff) => API.get(`/v1/staff-attendance/status/${staff.id}`));

export const getMyAttendance = (filters = {}) =>
  withStaff((staff) => API.get(`/v1/staff-attendance/${staff.id}`, { params: clean(filters) }));

export const getMySchedule = () =>
  withStaff((staff) => API.get(`/v1/staff/schedule/${staff.id}`));

export const getMyPayroll = (year, month) =>
  withStaff((staff) =>
    API.get(`/v1/payroll/staff/${staff.id}`, {
      params: { business_id: staff.business_id, year, month },
    }),
  );

export const getMyJobs = () => API.get("/v1/my-jobs", { params: { include_pending: 1 } });

export const getMyLeaves = () =>
  withStaff((staff) =>
    API.get("/v1/staff-leaves", {
      params: { business_id: staff.business_id, staff_member_id: staff.id },
    }),
  );

export const getLeaveTypes = () =>
  withStaff((staff) =>
    API.get("/v1/leave-types", { params: { business_id: staff.business_id } }),
  );

export const getLeaveBalance = (leaveTypeId, year) =>
  withStaff((staff) =>
    API.get("/v1/staff/leaves/balance", {
      params: { staff_member_id: staff.id, leave_type_id: leaveTypeId, year },
    }),
  );

export const applyLeave = (payload) =>
  withStaff((staff) =>
    API.post("/v1/staff-leaves", {
      ...payload,
      business_id: staff.business_id,
      staff_member_id: staff.id,
    }),
  );

export const deleteLeave = (id) => API.delete(`/v1/staff-leaves/${id}`);

export const getMyAdvances = () =>
  withStaff((staff) =>
    API.get("/v1/staff-advances", {
      params: { business_id: staff.business_id, staff_member_id: staff.id },
    }),
  );

export const getMyAdvanceSettings = () =>
  withStaff((staff) =>
    API.get(`/v1/businesses/${staff.business_id}/advance-settings/staff/${staff.id}`),
  );

export const requestAdvance = (payload) =>
  withStaff((staff) =>
    API.post("/v1/staff-advances", {
      ...payload,
      business_id: staff.business_id,
      staff_member_id: staff.id,
      requested_by: staff.user_id,
    }),
  );

export const deleteAdvance = (id) => API.delete(`/v1/staff-advances/${id}`);

/** Branches this person works at; the whole business when none are assigned, as for owners. */
export const getMyBranches = async () => {
  const businessId = currentBusinessId();
  const assigned = (useAuthStore().user.staff_branches ?? []).filter(
    (branch) => Number(branch.business_id) === Number(businessId),
  );
  return assigned.length ? assigned : (await getBranches(businessId)).data.branches;
};

/** Checks in, or checks out when already checked in: the API decides. */
export const markAttendance = (payload) =>
  withStaff((staff) =>
    API.post("/v1/staff-attendance", {
      ...payload,
      business_id: staff.business_id,
      staff_member_id: staff.id,
    }),
  );

export const getCustomer = (id) => API.get(`/v1/admin/customer/${id}`);

/** `services`: [{ service_id, quantity, price }] */
export const startJob = (customerId, branchId, services) =>
  API.post("/v1/customer-start-job", {
    customer_id: customerId,
    branch_id: branchId,
    business_id: currentBusinessId(),
    staff_id: useAuthStore().user.id, // this endpoint wants the user, not the staff record
    services,
  });

export const getJob = (visitId) => API.get(`/v1/admin/customer-job-view/${visitId}`);

/** Replaces all services of a running job. */
export const saveJobServices = (visitId, services) =>
  API.post("/v1/customer-job-services", { customer_visit_id: visitId, services });

/** Tells whether a phone number belongs to a registered customer. */
export const findCustomerByPhone = (payload) =>
  API.post("/v1/pending-customers/lookup", { ...payload, business_id: currentBusinessId() });

/** Saves a finished visit for a customer who has not registered. */
export const savePendingVisit = (payload) =>
  API.post("/v1/pending-customer-visits", { ...payload, business_id: currentBusinessId() });

export const completeJob = (payload) => API.post("/v1/customer-end-job", payload);

export const cancelJob = (visitId, reason) =>
  API.post("/v1/customer-cancel-job", { customer_visit_id: visitId, comments: reason });

/** Prices a coupon for this bill. It is only used up when the job is completed. */
export const checkCoupon = (payload) => API.post("/v1/coupons/scan", payload);
