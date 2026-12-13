import { useAuthStore } from "../stores/authStore";
import { hasPermission } from "./authHelper";

/** The signed-in user's own staff record, or null for owners and admins. */
export const ownStaffMember = () => {
  const { user, isSuperAdmin } = useAuthStore();
  return (!isSuperAdmin && user?.staff_member) || null;
};

/** Same rule as the mobile app: staff without the owner dashboard get their own home. */
export const usesStaffDashboard = () =>
  !!ownStaffMember() && !hasPermission("can_access_owner_dashboard");

/** Self-service screens, for the sidebar. Their routes are in router/index.js. */
export const STAFF_PAGES = [
  { to: "/scan-attendance", name: "ScanAttendance", label: "sf_mark_attendance", icon: "scan", needs: ["can_mark_attendance"] },
  { to: "/scan-customer", name: "ScanCustomer", label: "sf_scan_customer", icon: "customers", needs: ["can_scan_customer_qr"] },
  { to: "/my-attendance", name: "MyAttendance", label: "sf_my_attendance", icon: "clock", needs: [] },
  { to: "/my-leaves", name: "MyLeaves", label: "sf_my_leaves", icon: "leave", needs: ["can_access_my_leaves"] },
  { to: "/leave-calendar", name: "LeaveCalendar", label: "sf_leave_calendar", icon: "calendar", needs: [] },
  { to: "/my-payroll", name: "MyPayroll", label: "sf_my_payroll", icon: "payroll", needs: ["can_access_my_payroll"] },
  { to: "/my-schedule", name: "MySchedule", label: "sf_my_schedule", icon: "schedule", needs: [] },
  { to: "/my-advances", name: "MyAdvances", label: "sf_advance_pay", icon: "card", needs: ["can_request_advance_payment"] },
  { to: "/my-jobs", name: "MyJobs", label: "sf_my_jobs", icon: "briefcase", needs: ["can_access_my_jobs"] },
];

export const dateLocale = (locale) => (locale === "ms" ? "ms-MY" : "en-MY");

/** Calendar dates ("2026-12-13" or "2026-12-13T00:00:00Z"): never shifted by a timezone. */
export const formatDay = (value, locale, options = { dateStyle: "medium" }) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString(dateLocale(locale), options)
    : "—";

/** "09:30" or "09:30:00", already in the shop's timezone. */
export const formatClock = (value, locale) =>
  value
    ? new Date(`2024-01-01T${String(value).slice(0, 5)}:00`).toLocaleTimeString(dateLocale(locale), {
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

export const formatMoney = (value, locale, symbol = "RM") =>
  `${symbol} ${Number(value || 0).toLocaleString(dateLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const toIsoDay = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

const TONES = {
  present: "is-success",
  checked_in: "is-success",
  approved: "is-success",
  completed: "is-success",
  late: "is-warning",
  half_day: "is-warning",
  pending: "is-warning",
  in_progress: "is-warning",
  absent: "is-danger",
  rejected: "is-danger",
  cancelled: "is-danger",
};

export const staffTone = (status) => TONES[status] || "";
