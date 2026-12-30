import { createRouter, createWebHistory } from "vue-router";
import LoginView from "../views/LoginView.vue";
import SignupView from "../views/SignupView.vue";
import NumberVerificationView from "../views/NumberVerificationView.vue";
import ForgetPasswordView from "../views/ForgetPasswordView.vue";
import ResetPasswordView from "../views/ResetPasswordView.vue";
import BusinessDetailsView from "../views/onboarding/BusinessDetailsView.vue";
import EmailVerificationView from "../views/EmailVerificationView.vue";
import AccountVerificationChecker from "../views/AccountVerificationChecker.vue";
import DashboardLayout from "../layouts/DashboardLayout.vue";
import StaffInvitationView from "../views/StaffInvitationView.vue";
import CustomerReferralView from "../views/CustomerReferralView.vue";
import { useAuthStore } from "../stores/authStore";
import { useOnboardingStore } from "../stores/onboardingStore";
import { hasPermission } from "../helpers/authHelper";
import { currentBusinessId, ownStaffMember } from "../helpers/staffSelf";

const routes = [
  { path: "/", component: LoginView },
  { path: "/login", component: LoginView },
  { path: "/signup", component: SignupView },
  { path: "/number-verification", component: NumberVerificationView },
  { path: "/forget-password", component: ForgetPasswordView },
  { path: "/reset-password", component: ResetPasswordView },
  { path: "/company-details", component: BusinessDetailsView },
  { path: "/verify-email", component: EmailVerificationView },
  { path: "/account-verification", component: AccountVerificationChecker },
  { path: "/i/:token", component: StaffInvitationView, name: "StaffInvitation" },
  { path: "/r/:token", component: CustomerReferralView, name: "CustomerReferral" },
  {
    path: "/business-selection",
    name: "BusinessSelection",
    component: () => import("../views/BusinessSelectionView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/onboarding",
    name: "Onboarding",
    component: () => import("../views/onboarding/OnboardingView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/dashboard",
    meta: { requiresAuth: true },
    component: DashboardLayout,
    children: [
      {
        path: "/dashboard",
        name: "DashboardHome",
        component: () => import("../views/dashboard/DashboardEntryView.vue"),
      },
      {
        path: "/permissions",
        name: "Permissions",
        component: () => import("../views/dashboard/PermissionsView.vue"),
      },
      {
        path: "/roles",
        name: "Roles",
        component: () => import("../views/dashboard/RolesView.vue"),
      },
      {
        path: "/roles-permissions/:id",
        name: "RolePermissions",
        component: () => import("../views/dashboard/RolePermissionsView.vue"),
      },
      {
        path: "/profile",
        name: "Profile",
        component: () => import("../views/dashboard/ProfileView.vue"),
      },
      {
        path: "/edit-profile",
        name: "EditProfile",
        component: () => import("../views/dashboard/ProfileEditView.vue"),
      },
       {
          path: "/branches",
          name: "Branches",
          component: () => import("../views/dashboard/BranchesView.vue"),
        },
        {
          // The API checks who may manage the branch.
          path: "/branches/:id(\\d+)/marketplace",
          name: "BranchListing",
          component: () => import("../views/dashboard/BranchListingView.vue"),
          meta: { requiresAuth: true },
        },
       {
          path: "/staff",
          name: "Staff",
          component: () => import("../views/dashboard/StaffView.vue"),
        },
        {
          path: "/notifications",
          name: "Notifications",
          component: () => import("../views/dashboard/NotificationsView.vue"),
        },
{
          path: "/system-notifications",
          name: "SystemNotifications",
          component: () => import("../views/dashboard/SystemNotificationsView.vue"),
        },
        {
          // Everyone: a choice of the user's own browser.
          path: "/desktop-notifications",
          name: "DesktopNotifications",
          component: () => import("../views/dashboard/DesktopNotificationSettingsView.vue"),
          meta: { requiresAuth: true },
        },
{
          path: "/service-categories",
          name: "ServiceCategories",
          component: () => import("../views/dashboard/ServiceCategoriesView.vue"),
        },
          {
             path: "/services",
             name: "Services",
             component: () => import("../views/dashboard/ServicesView.vue"),
          },
        {
           path: "/coupons",
           name: "Coupons",
           component: () => import("../views/dashboard/CouponsView.vue"),
        },
        {
           path: "/coupons/create",
           name: "CouponCreate",
           component: () => import("../views/dashboard/CouponCreateView.vue"),
        },
        {
           path: "/coupons/:id",
           name: "CouponDetails",
           component: () => import("../views/dashboard/CouponDetailsView.vue"),
        },
        {
           path: "/coupons/:id/edit",
           name: "CouponEdit",
           component: () => import("../views/dashboard/CouponCreateView.vue"),
        },
        {
           path: "/advertisements",
           name: "Advertisements",
           component: () => import("../views/dashboard/AdvertisementsView.vue"),
        },
        // WhatsApp campaigns to pending customers: super admins only, as on the API.
        {
           path: "/whatsapp-campaigns",
           name: "WhatsAppCampaigns",
           component: () => import("../views/dashboard/WhatsAppCampaignsView.vue"),
           meta: { requiresAuth: true, superAdmin: true },
        },
        {
           path: "/whatsapp-campaigns/new",
           name: "WhatsAppCampaignCreate",
           component: () => import("../views/dashboard/WhatsAppCampaignCreateView.vue"),
           meta: { requiresAuth: true, superAdmin: true },
        },
        {
           path: "/whatsapp-campaigns/:id(\\d+)",
           name: "WhatsAppCampaignDetails",
           component: () => import("../views/dashboard/WhatsAppCampaignDetailsView.vue"),
           meta: { requiresAuth: true, superAdmin: true },
        },
         {
            path: "/support-chat",
            name: "SupportChat",
            component: () => import("../views/dashboard/SupportChatView.vue"),
            // The agent inbox requires both support-chat permissions (see
            // ConversationService::canAccessSupportInbox on the API).
            meta: {
              requiresAuth: true,
              permissions: ["can_access_support_chat", "can_give_support"],
            },
         },
           {
              path: "/businesses",
              name: "Businesses",
              component: () => import("../views/dashboard/BusinessListView.vue"),
           },
          {
             path: "/attendance-report",
             name: "AttendanceReport",
             component: () => import("../views/dashboard/AttendanceReportView.vue"),
             meta: { requiresAuth: true, permission: "can_access_attendance_report" },
          },
          {
             path: "/payroll-report",
             name: "PayrollReport",
             component: () => import("../views/dashboard/PayrollReportView.vue"),
             meta: { requiresAuth: true, permission: "can_access_staff_payroll_report" },
          },
          {
             path: "/web-cms/blogs",
             name: "Blogs",
             component: () => import("../views/dashboard/BlogsView.vue"),
             meta: { requiresAuth: true, permission: "can_access_blog" },
          },
          {
             path: "/activity/logs",
             name: "ActivityLogs",
             component: () => import("../views/dashboard/ActivityLogsView.vue"),
             meta: { requiresAuth: true, permissions: ["can_see_activities", "can_see_system_logs"] },
          },
          {
             // The backend's Laravel log (exceptions): super admins only, as on the API.
             path: "/system-logs",
             name: "SystemLogs",
             component: () => import("../views/dashboard/SystemLogsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/customers",
             name: "Customers",
             component: () => import("../views/dashboard/CustomersView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/customer-visits",
             name: "CustomerVisits",
             component: () => import("../views/dashboard/CustomerVisitsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/pending-customers",
             name: "PendingCustomers",
             component: () => import("../views/dashboard/PendingCustomersView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/contact-messages",
             name: "ContactMessages",
             component: () => import("../views/dashboard/ContactMessagesView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/whatsapp-inbox",
             name: "WhatsAppInbox",
             component: () => import("../views/dashboard/WhatsAppInboxView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/pending-customer-visits",
             name: "PendingCustomerVisits",
             component: () => import("../views/dashboard/PendingCustomerVisitsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/businesses/:id(\\d+)",
             name: "BusinessDetails",
             component: () => import("../views/dashboard/admin/BusinessDetailsView.vue"),
             props: true,
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/listings",
             name: "ListingReviews",
             component: () => import("../views/dashboard/admin/ListingReviewsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/listings/:id(\\d+)",
             name: "ListingReviewDetails",
             component: () => import("../views/dashboard/admin/ListingReviewDetailsView.vue"),
             props: true,
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/packages",
             name: "Packages",
             component: () => import("../views/dashboard/admin/PackagesView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/package-features",
             name: "PackageFeatures",
             component: () => import("../views/dashboard/admin/PackageFeaturesView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/customers/:id(\\d+)",
             name: "CustomerDetails",
             component: () => import("../views/dashboard/admin/CustomerDetailsView.vue"),
             props: true,
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/customer-tiers",
             name: "CustomerTiers",
             component: () => import("../views/dashboard/admin/CustomerTiersView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/business-earnings",
             name: "BusinessEarnings",
             component: () => import("../views/dashboard/admin/BusinessEarningsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/business-attendance-salary",
             name: "BusinessAttendanceSalary",
             component: () => import("../views/dashboard/manage/AttendanceSalaryReportView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/rewards",
             name: "Rewards",
             component: () => import("../views/dashboard/admin/RewardsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          {
             path: "/app-updates",
             name: "AppUpdates",
             component: () => import("../views/dashboard/admin/AppUpdatesView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
          },
          // Owners and branch managers: the selected business.
          {
             path: "/staff-attendance",
             name: "StaffAttendance",
             component: () => import("../views/dashboard/manage/StaffAttendanceView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_staff_attendance"] },
          },
          {
             path: "/leave-requests",
             name: "LeaveRequests",
             component: () => import("../views/dashboard/manage/LeaveRequestsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_hr_navigation", "can_access_hr_leaves"] },
          },
          {
             path: "/leave-types",
             name: "LeaveTypes",
             component: () => import("../views/dashboard/manage/LeaveTypesView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_hr_navigation", "can_access_hr_leaves_type"] },
          },
          {
             path: "/leave-policies",
             name: "LeavePolicies",
             component: () => import("../views/dashboard/manage/LeavePoliciesView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_hr_navigation", "can_access_hr_leaves_policies"] },
          },
          {
             path: "/advance-requests",
             name: "AdvanceRequests",
             component: () => import("../views/dashboard/manage/AdvanceRequestsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_view_advance_requests"] },
          },
          {
             path: "/earnings-report",
             name: "EarningsReport",
             component: () => import("../views/dashboard/manage/EarningsReportView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_reports", "can_access_earning_report"] },
          },
          {
             path: "/attendance-salary-report",
             name: "AttendanceSalaryReport",
             component: () => import("../views/dashboard/manage/AttendanceSalaryReportView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_reports", "can_access_staff_payroll_report"] },
          },
          {
             path: "/customer-report",
             name: "CustomerReport",
             component: () => import("../views/dashboard/manage/CustomerReportView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_customer_report"] },
          },
          {
             path: "/customer-report/:kind(registered|pending)/:id(\\d+)",
             name: "CustomerReportDetails",
             component: () => import("../views/dashboard/manage/CustomerReportDetailsView.vue"),
             props: true,
             meta: { requiresAuth: true, business: true, permissions: ["can_access_customer_report"] },
          },
          {
             path: "/attendance-settings",
             name: "AttendanceSettings",
             component: () => import("../views/dashboard/manage/AttendanceSettingsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_attendance_settings"] },
          },
          {
             path: "/advance-settings",
             name: "AdvanceSettings",
             component: () => import("../views/dashboard/manage/AdvanceSettingsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_advance_settings"] },
          },
          {
             path: "/coupon-settings",
             name: "CouponSettings",
             component: () => import("../views/dashboard/manage/CouponSettingsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_coupons", "can_edit_coupon"] },
          },
          {
             path: "/tax-settings",
             name: "TaxSettings",
             component: () => import("../views/dashboard/manage/TaxSettingsView.vue"),
             meta: { requiresAuth: true, business: true, permissions: ["can_access_tax_settings"] },
          },
          // Staff self-service: the signed-in staff member's own records.
          {
             path: "/scan-attendance",
             name: "ScanAttendance",
             component: () => import("../views/dashboard/staff/ScanAttendanceView.vue"),
             meta: { requiresAuth: true, staffSelf: true, permission: "can_mark_attendance" },
          },
          {
             path: "/scan-customer",
             name: "ScanCustomer",
             component: () => import("../views/dashboard/staff/ScanCustomerView.vue"),
             meta: { requiresAuth: true, business: true, permission: "can_scan_customer_qr" },
          },
          {
             path: "/my-attendance",
             name: "MyAttendance",
             component: () => import("../views/dashboard/staff/MyAttendanceView.vue"),
             meta: { requiresAuth: true, staffSelf: true },
          },
          {
             path: "/my-leaves",
             name: "MyLeaves",
             component: () => import("../views/dashboard/staff/MyLeavesView.vue"),
             meta: { requiresAuth: true, staffSelf: true, permission: "can_access_my_leaves" },
          },
          {
             path: "/leave-calendar",
             name: "LeaveCalendar",
             component: () => import("../views/dashboard/staff/LeaveCalendarView.vue"),
             meta: { requiresAuth: true, business: true },
          },
          {
             path: "/my-payroll",
             name: "MyPayroll",
             component: () => import("../views/dashboard/staff/MyPayrollView.vue"),
             meta: { requiresAuth: true, staffSelf: true, permission: "can_access_my_payroll" },
          },
          {
             path: "/my-schedule",
             name: "MySchedule",
             component: () => import("../views/dashboard/staff/MyScheduleView.vue"),
             meta: { requiresAuth: true, staffSelf: true },
          },
          {
             path: "/my-advances",
             name: "MyAdvances",
             component: () => import("../views/dashboard/staff/MyAdvancesView.vue"),
             meta: { requiresAuth: true, staffSelf: true, permission: "can_request_advance_payment" },
          },
          {
             path: "/my-jobs",
             name: "MyJobs",
             component: () => import("../views/dashboard/staff/MyJobsView.vue"),
             meta: { requiresAuth: true, staffSelf: true, permission: "can_access_my_jobs" },
          },
       ],
  },
];
const router = createRouter({
  history: createWebHistory(),
  routes,
});
router.beforeEach((to, from) => {
  const authStore = useAuthStore();
  const isAuthenticated = !!authStore.token;
  const hasSelectedCompany = !!authStore.company;

  if (to.meta.requiresAuth && !isAuthenticated) {
    return "/login";
  }

  if (to.path === "/login" && isAuthenticated) {
    return "/dashboard";
  }

  if (to.meta.superAdmin && !authStore.isSuperAdmin) {
    return "/dashboard";
  }

  if (to.meta.business && (authStore.isSuperAdmin || !currentBusinessId())) {
    return "/dashboard";
  }

  if (to.meta.staffSelf && !ownStaffMember()) {
    return "/dashboard";
  }

  if (to.meta.permission && !hasPermission(to.meta.permission)) {
    return "/dashboard";
  }

  // Routes that require more than one permission (all must be granted).
  const requiredPermissions = Array.isArray(to.meta.permissions)
    ? to.meta.permissions
    : [];

  if (
    requiredPermissions.length > 0 &&
    !requiredPermissions.every((permission) => hasPermission(permission))
  ) {
    return "/dashboard";
  }

  return true;
});

// Owners who came through the new signup finish their setup first. The API
// decides who that is; everyone else passes straight through.
router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth) return true;

  const locked = await useOnboardingStore().isLocked();
  const isOnboarding = to.name === "Onboarding";

  if (locked && !isOnboarding) return "/onboarding";
  if (!locked && isOnboarding) return "/dashboard";

  return true;
});

export default router;
