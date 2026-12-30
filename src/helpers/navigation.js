import { useAuthStore } from "../stores/authStore";
import { hasPermission } from "./authHelper";
import { STAFF_PAGES, ownStaffMember, usesStaffDashboard } from "./staffSelf";

// `needs`: every permission listed is required, as on the API.
// `routes`: route names that highlight the item.
const DASHBOARD = { to: "/dashboard", label: "dashboard", icon: "dashboard", needs: ["can_access_owner_dashboard"], routes: ["DashboardHome"] };
const BRANCHES = { to: "/branches", label: "branches", icon: "branches", needs: ["can_access_owner_dashboard"], routes: ["Branches", "BranchListing"] };
const STAFF = { to: "/staff", label: "staff", icon: "staff", needs: ["can_access_employees"], routes: ["Staff"] };
const ATTENDANCE_REPORT = { to: "/attendance-report", label: "attendance", icon: "clock", needs: ["can_access_reports", "can_access_attendance_report"], routes: ["AttendanceReport"] };
const PAYROLL_REPORT = { to: "/payroll-report", label: "payroll", icon: "payroll", needs: ["can_access_reports", "can_access_staff_payroll_report"], routes: ["PayrollReport"] };
const COUPONS = { to: "/coupons", label: "coupons", icon: "coupon", needs: ["can_access_coupons"], routes: ["Coupons", "CouponCreate", "CouponDetails", "CouponEdit"] };
const SUPPORT_CHAT = { to: "/support-chat", label: "chat", icon: "chat", needs: ["can_access_support_chat", "can_give_support"], routes: ["SupportChat"] };
// What users did (records created, changed, sign-ins).
const ACTIVITY_LOGS = { to: "/activity/logs", label: "activity_logs", icon: "activity", needs: ["can_see_activities", "can_see_system_logs"], routes: ["ActivityLogs"] };
// The backend's Laravel log (exceptions): super admins only.
const SYSTEM_LOGS = { to: "/system-logs", label: "sl_system_logs", needs: [], routes: ["SystemLogs"] };
const ADVERTISEMENTS = { to: "/advertisements", label: "advertisements", icon: "megaphone", needs: ["can_access_advertisement"], routes: ["Advertisements"] };
// WhatsApp messages to pending customers: super admins only.
const WHATSAPP_CAMPAIGNS = { to: "/whatsapp-campaigns", label: "wc_whatsapp_campaigns", needs: [], routes: ["WhatsAppCampaigns", "WhatsAppCampaignCreate", "WhatsAppCampaignDetails"] };
const REST = [
  ADVERTISEMENTS,
  SUPPORT_CHAT,
  { to: "/web-cms/blogs", label: "blogs", icon: "blog", needs: ["can_access_web_cms_navigation", "can_access_blog"], routes: ["Blogs"] },
  ACTIVITY_LOGS,
];

// Super admin.
const ALL_BUSINESSES = [
  { to: "/businesses", label: "businesses", needs: ["can_access_business"], routes: ["Businesses", "BusinessDetails"] },
  BRANCHES,
  STAFF,
  { to: "/listings", label: "lr_title", needs: [], routes: ["ListingReviews", "ListingReviewDetails"] },
  { to: "/packages", label: "pk_packages", needs: [], routes: ["Packages"] },
  { to: "/package-features", label: "pk_features", needs: [], routes: ["PackageFeatures"] },
];
const ALL_REPORTS = [
  { to: "/business-earnings", label: "mg_earnings", needs: [], routes: ["BusinessEarnings"] },
  { ...ATTENDANCE_REPORT, label: "attendance_report" },
  { ...PAYROLL_REPORT, label: "payroll_report" },
  { to: "/business-attendance-salary", label: "mg_attendance_salary", needs: [], routes: ["BusinessAttendanceSalary"] },
  { to: "/rewards", label: "sa_rewards", needs: [], routes: ["Rewards"] },
];
const ALL_CUSTOMERS = [
  { to: "/customers", label: "customers", needs: [], routes: ["Customers", "CustomerDetails"] },
  { to: "/customer-visits", label: "cr_customer_visits", needs: [], routes: ["CustomerVisits"] },
  { to: "/pending-customers", label: "cr_pending_customers", needs: [], routes: ["PendingCustomers"] },
  { to: "/pending-customer-visits", label: "cr_pending_customer_visits", needs: [], routes: ["PendingCustomerVisits"] },
  { to: "/customer-tiers", label: "sa_customer_tiers", needs: [], routes: ["CustomerTiers"] },
];
const SETTINGS = [
  { to: "/services", label: "services", needs: ["can_access_service"], routes: ["Services"] },
  { to: "/service-categories", label: "service_categories", needs: ["can_access_service_category"], routes: ["ServiceCategories"] },
  { to: "/notifications", label: "notifications", needs: ["can_access_notification"], routes: ["Notifications"] },
  { to: "/system-notifications", label: "system_notifications", needs: ["can_access_system_notification"], routes: ["SystemNotifications"] },
  { to: "/roles", label: "roles", needs: ["can_access_role_navigation"], routes: ["Roles", "RolePermissions"] },
  { to: "/permissions", label: "permissions", needs: ["can_access_permissions_navigation"], routes: ["Permissions"] },
];
const APP_UPDATES = { to: "/app-updates", label: "sa_app_updates", needs: [], routes: ["AppUpdates"] };
// Support chat and the WhatsApp inbox (super admins only, see the API routes).
const COMMUNICATION = [
  SUPPORT_CHAT,
  { to: "/whatsapp-inbox", label: "wa_whatsapp", needs: [], routes: ["WhatsAppInbox"] },
  { to: "/contact-messages", label: "cm_contact_messages", needs: [], routes: ["ContactMessages"] },
];

// The QR scans: first in the menu and the large buttons on the dashboards.
export const SCAN_PAGES = [
  // Only someone with a staff record has attendance of their own.
  { to: "/scan-attendance", label: "sf_mark_attendance", icon: "scan", needs: ["can_mark_attendance"], routes: ["ScanAttendance"], when: () => !!ownStaffMember() },
  { to: "/scan-customer", label: "sf_scan_customer", icon: "customers", needs: ["can_scan_customer_qr"], routes: ["ScanCustomer"], when: () => !useAuthStore().isSuperAdmin },
];

const MY_WORK = STAFF_PAGES.map((page) => ({ ...page, routes: [page.name] }));

// Owners and branch managers.
const TEAM = [
  STAFF,
  { to: "/staff-attendance", label: "mg_staff_attendance", needs: ["can_access_staff_attendance"], routes: ["StaffAttendance"] },
  { to: "/leave-requests", label: "mg_leave_requests", needs: ["can_access_hr_navigation", "can_access_hr_leaves"], routes: ["LeaveRequests"] },
  { to: "/leave-calendar", label: "sf_leave_calendar", needs: ["can_access_hr_navigation", "can_access_hr_leaves"], routes: ["LeaveCalendar"] },
  { to: "/advance-requests", label: "mg_advance_requests", needs: ["can_view_advance_requests"], routes: ["AdvanceRequests"] },
  { to: "/leave-types", label: "mg_leave_types", needs: ["can_access_hr_navigation", "can_access_hr_leaves_type"], routes: ["LeaveTypes"] },
  { to: "/leave-policies", label: "mg_leave_policies", needs: ["can_access_hr_navigation", "can_access_hr_leaves_policies"], routes: ["LeavePolicies"] },
];
const REPORTS = [
  { to: "/earnings-report", label: "mg_earnings", needs: ["can_access_reports", "can_access_earning_report"], routes: ["EarningsReport"] },
  { to: "/customer-report", label: "mg_customer_report", needs: ["can_access_customer_report"], routes: ["CustomerReport", "CustomerReportDetails"] },
  { ...ATTENDANCE_REPORT, label: "attendance_report" },
  { ...PAYROLL_REPORT, label: "payroll_report" },
  { to: "/attendance-salary-report", label: "mg_attendance_salary", needs: ["can_access_reports", "can_access_staff_payroll_report"], routes: ["AttendanceSalaryReport"] },
];
const BUSINESS_SETTINGS = [
  { to: "/attendance-settings", label: "mg_attendance_settings", needs: ["can_access_attendance_settings"], routes: ["AttendanceSettings"] },
  { to: "/advance-settings", label: "mg_advance_settings", needs: ["can_access_advance_settings"], routes: ["AdvanceSettings"] },
  { to: "/coupon-settings", label: "mg_coupon_settings", needs: ["can_access_coupons", "can_edit_coupon"], routes: ["CouponSettings"] },
  { to: "/tax-settings", label: "mg_tax_settings", needs: ["can_access_tax_settings"], routes: ["TaxSettings"] },
];

// A choice of the user's own browser, so in every settings menu.
const DESKTOP_NOTIFICATIONS = { to: "/desktop-notifications", label: "dn_desktop_notifications", needs: [], routes: ["DesktopNotifications"] };

const allowed = (item) => item.needs.every((permission) => hasPermission(permission)) && (item.when?.() ?? true);
const settings = (items) => ({
  key: "settings",
  icon: "settings",
  items: [...(hasPermission("can_access_settings_nav") ? items : []), DESKTOP_NOTIFICATIONS],
});

const entriesFor = () => {
  if (useAuthStore().isSuperAdmin) {
    return [
      DASHBOARD,
      { key: "businesses", icon: "building", items: ALL_BUSINESSES },
      { key: "customers", icon: "customers", items: ALL_CUSTOMERS },
      { key: "reports", icon: "payroll", items: ALL_REPORTS },
      COUPONS,
      { key: "communication", icon: "chat", items: COMMUNICATION },
      { key: "advertisements", icon: "megaphone", items: [ADVERTISEMENTS, WHATSAPP_CAMPAIGNS] },
      ...REST.filter((item) => item !== SUPPORT_CHAT && item !== ACTIVITY_LOGS && item !== ADVERTISEMENTS),
      { key: "logs", icon: "activity", items: [ACTIVITY_LOGS, SYSTEM_LOGS] },
      settings([APP_UPDATES, ...SETTINGS]),
    ];
  }
  if (usesStaffDashboard()) {
    return [{ ...DASHBOARD, needs: [] }, ...SCAN_PAGES, ...MY_WORK, COUPONS, ...REST, settings(SETTINGS)];
  }
  const team = TEAM.filter(allowed);
  return [
    DASHBOARD,
    ...SCAN_PAGES,
    {
      key: "sf_my_work",
      icon: "briefcase",
      // The team group may already have the same calendar.
      items: ownStaffMember() ? MY_WORK.filter((page) => !team.some((item) => item.to === page.to)) : [],
    },
    BRANCHES,
    { key: "mg_team", icon: "staff", items: team },
    COUPONS,
    { key: "reports", icon: "activity", items: REPORTS },
    ...REST,
    settings([...BUSINESS_SETTINGS, ...SETTINGS]),
  ];
};

/** Top to bottom: entries with `items` are collapsible groups, the rest are links. */
export const menuEntries = () =>
  entriesFor()
    .map((entry) => (entry.items ? { ...entry, items: entry.items.filter(allowed) } : entry))
    .filter((entry) => (entry.items ? entry.items.length : allowed(entry)));
