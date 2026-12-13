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
             path: "/pending-customer-visits",
             name: "PendingCustomerVisits",
             component: () => import("../views/dashboard/PendingCustomerVisitsView.vue"),
             meta: { requiresAuth: true, superAdmin: true },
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
