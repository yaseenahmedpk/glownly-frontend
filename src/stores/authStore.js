import { defineStore } from "pinia";
import router from "../router";
import { logout as logoutApi } from "../services/authService";

export const useAuthStore = defineStore("auth", {
  state: () => ({
    token: localStorage.getItem("token") || null,
    user: null,
    allPermissions: null,
    company: null,
    businesses: [],
    isSuperAdmin: localStorage.getItem("isSuperAdmin") === "true",
  }),

  actions: {
    setToken(token) {
      this.token = token;
      localStorage.setItem("token", token);
    },

    setUser(user) {
      this.user = user;
      localStorage.setItem("user", JSON.stringify(user));
    },
    setPermissions(permissions) {
      this.allPermissions = permissions;
      localStorage.setItem("allPermissions", JSON.stringify(permissions));
    },
    setCompany(company) {
      this.company = company;
      localStorage.setItem("company", JSON.stringify(company));
    },
    setIsSuperAdmin(value) {
      this.isSuperAdmin = value === true;
      localStorage.setItem("isSuperAdmin", String(this.isSuperAdmin));
    },
    setBusinesses(businesses) {
      this.businesses = businesses;
      localStorage.setItem("businesses", JSON.stringify(businesses));
    },

    /** Signs in with the LoginResource payload returned by the signup. */
    startSession(payload) {
      const businesses = payload.businesses || [];
      this.setToken(payload.token);
      this.setUser(payload.user);
      this.setIsSuperAdmin(payload.is_super_admin === true);
      this.setPermissions(payload.allPermissions || []);
      this.setBusinesses(businesses);
      this.setCompany(businesses[0] || null);
    },

    /** Forgets the session in this browser, without calling the API. */
    clearSession() {
      this.token = null;
      this.user = null;
      this.company = null;
      this.allPermissions = null;
      this.businesses = [];
      this.isSuperAdmin = false;
      localStorage.removeItem("isSuperAdmin");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("company");
      localStorage.removeItem("allPermissions");
      localStorage.removeItem("businesses");
    },

    async logout() {
      try {
        await logoutApi();
      } catch (e) {
        console.log("error", e);
      }

      this.clearSession();
      router.push("/login");
    },
    loadFromStorage() {
      const user = localStorage.getItem("user");
      const token = localStorage.getItem("token");
      const company = localStorage.getItem("company");
      const allPermissions = localStorage.getItem("allPermissions");
      const businesses = localStorage.getItem("businesses");

      if (user && token) {
        this.user = JSON.parse(user);
        this.company = company ? JSON.parse(company) : null;
        this.token = token;
        this.allPermissions = allPermissions ? JSON.parse(allPermissions) : null;
        this.businesses = businesses ? JSON.parse(businesses) : [];
      }
    },
  },
});
