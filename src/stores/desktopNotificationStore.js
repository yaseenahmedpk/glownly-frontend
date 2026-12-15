import { defineStore } from "pinia";
import router from "../router";
import { useAuthStore } from "./authStore";
import { hasPermission } from "../helpers/authHelper";

/**
 * Desktop (browser) notifications: a choice of this browser, so it is kept in
 * localStorage per signed-in user, next to the browser's own permission.
 */
export const DESKTOP_CATEGORIES = ["chat", "whatsapp", "contact", "system"];

/** Only support agents have the chat page on the web. */
export const canUseSupportChat = () => hasPermission("can_access_support_chat") && hasPermission("can_give_support");

/** The categories the signed-in user can receive (the inboxes they can open). */
export const availableCategories = () =>
  DESKTOP_CATEGORIES.filter((category) => {
    if (category === "chat") return canUseSupportChat();
    if (category === "whatsapp" || category === "contact") return useAuthStore().isSuperAdmin;
    return true;
  });

const supported = () => typeof window !== "undefined" && "Notification" in window && window.isSecureContext;

const currentPermission = () => (supported() ? Notification.permission : "unsupported");

const storageKey = () => `desktop_notifications:${useAuthStore().user?.id ?? "guest"}`;

const defaults = () => ({
  enabled: false,
  categories: Object.fromEntries(DESKTOP_CATEGORIES.map((category) => [category, true])),
});

const readPreferences = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) || "null");
    if (!saved) return defaults();
    return { enabled: saved.enabled === true, categories: { ...defaults().categories, ...saved.categories } };
  } catch {
    return defaults();
  }
};

// The page the user is reading already shows what the notification is about.
const isLookingAt = (to) =>
  document.visibilityState === "visible" && document.hasFocus() && router.currentRoute.value.path === router.resolve(to).path;

export const useDesktopNotificationStore = defineStore("desktopNotifications", {
  state: () => ({
    permission: currentPermission(),
    ...readPreferences(),
  }),

  getters: {
    supported: (state) => state.permission !== "unsupported",
    active: (state) => state.enabled && state.permission === "granted",
  },

  actions: {
    /** Reloads the choices of the signed-in user (another user may sign in on this browser). */
    load() {
      this.permission = currentPermission();
      Object.assign(this, readPreferences());
    },

    save() {
      localStorage.setItem(storageKey(), JSON.stringify({ enabled: this.enabled, categories: this.categories }));
    },

    /** Asks the browser; a granted permission switches notifications on. */
    async requestPermission() {
      if (!supported()) return this.permission;
      this.permission = await Notification.requestPermission();
      if (this.permission === "granted") this.setEnabled(true);
      return this.permission;
    },

    /** The user may change the permission in the browser's site settings at any time. */
    async watchPermission() {
      this.permission = currentPermission();
      if (!supported() || !navigator.permissions?.query) return;
      try {
        const status = await navigator.permissions.query({ name: "notifications" });
        status.onchange = () => {
          this.permission = currentPermission();
        };
      } catch {
        // Not every browser can query this permission: the value read above stays.
      }
    },

    setEnabled(value) {
      this.enabled = value;
      this.save();
    },

    setCategory(category, value) {
      this.categories = { ...this.categories, [category]: value };
      this.save();
    },

    /**
     * Shows a notification of a category the user switched on. `to` is the page
     * a click opens; nothing is shown while the user is reading that page.
     * `tag` replaces an older notification about the same thing.
     */
    notify(category, { title, body = "", tag, to, force = false }) {
      if (!this.active || (!force && !this.categories[category])) return null;
      if (!force && to && isLookingAt(to)) return null;

      try {
        const notification = new Notification(title, {
          body: body.length > 180 ? `${body.slice(0, 177)}…` : body,
          tag: tag || undefined,
          icon: "/favicon.png",
        });
        notification.onclick = () => {
          window.focus();
          if (to) router.push(to);
          notification.close();
        };
        return notification;
      } catch {
        // Some browsers (Android Chrome) only show notifications from a service worker.
        return null;
      }
    },
  },
});
