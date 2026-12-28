// The API returns permissions as one flat list, so the modules are worked out
// from the names. A permission that matches nothing is listed under "other".
// The first match wins, so the specific patterns come before the general ones.
const MATCHERS = [
  ["my_work", /access_my_|mark_attendance|apply_leave|request_advance/],
  ["reports", /report/],
  ["system_notifications", /system_notification/],
  ["notifications", /notification|announcement/],
  ["logs", /activities|system_logs/],
  ["roles", /role|permission/],
  ["services", /service/],
  ["coupons", /coupon/],
  ["customers", /customer/],
  ["attendance", /attendance/],
  ["leaves", /leave/],
  ["payroll", /payroll|advance|tax_/],
  ["staff", /staff|employe|_hr_|manager/],
  ["branches", /branch/],
  ["businesses", /business|compan/],
  ["advertisements", /advertisement/],
  ["web_cms", /blog|web_cms/],
  ["support", /support/],
  ["general", /dashboard|settings_nav|more_options|activate_user/],
];

// In the order they are shown.
const MODULES = [
  { key: "general", icon: "dashboard" },
  { key: "businesses", icon: "building" },
  { key: "branches", icon: "branches" },
  { key: "staff", icon: "staff" },
  { key: "attendance", icon: "clock" },
  { key: "leaves", icon: "leave" },
  { key: "payroll", icon: "payroll" },
  { key: "my_work", icon: "briefcase" },
  { key: "customers", icon: "customers" },
  { key: "services", icon: "schedule" },
  { key: "coupons", icon: "coupon" },
  { key: "reports", icon: "card" },
  { key: "notifications", icon: "bell" },
  { key: "system_notifications", icon: "bell" },
  { key: "advertisements", icon: "megaphone" },
  { key: "support", icon: "chat" },
  { key: "web_cms", icon: "blog" },
  { key: "roles", icon: "settings" },
  { key: "logs", icon: "activity" },
  { key: "other", icon: "menu" },
];

const moduleOf = (name) => MATCHERS.find(([, pattern]) => pattern.test(name))?.[0] ?? "other";

/** "can_scan_customer_qr" -> "Scan customer QR" */
export const permissionLabel = (name) => {
  const text = name
    .replace(/^can_/, "")
    .replace(/_/g, " ")
    .replace(/\bemploye\b/, "employee")
    .replace(/\b(qr|hr|cms)\b/g, (word) => word.toUpperCase());
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** The modules that have permissions, each with its own `permissions`. */
export const groupByModule = (permissions) => {
  const groups = new Map(MODULES.map((module) => [module.key, { ...module, permissions: [] }]));
  permissions.forEach((permission) => {
    groups.get(moduleOf(permission.name)).permissions.push({
      ...permission,
      label: permissionLabel(permission.name),
    });
  });
  return [...groups.values()].filter((group) => group.permissions.length);
};
