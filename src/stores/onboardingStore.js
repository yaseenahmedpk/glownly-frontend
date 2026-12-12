import { defineStore } from "pinia";
import { useAuthStore } from "./authStore";
import { getOnboarding } from "../services/businessOnboardingService";

// Outside the state: one shared request, however many callers are waiting.
let pending = null;

export const useOnboardingStore = defineStore("onboarding", {
  state: () => ({
    /** Session and shop the status below belongs to. */
    key: null,
    required: false,
    setup: null,
    checklist: null,
  }),

  actions: {
    currentKey() {
      const { token, company, isSuperAdmin } = useAuthStore();
      return token && company?.id && !isSuperAdmin
        ? `${company.id}:${token}`
        : null;
    },

    apply(data, key = this.currentKey()) {
      this.key = key;
      this.required = data.required === true;
      this.setup = data.setup;
      this.checklist = data.checklist;
    },

    async load() {
      const key = this.currentKey();
      if (!key) return;
      if (pending?.key !== key) {
        const promise = getOnboarding(useAuthStore().company.id)
          .then(({ data }) => {
            if (key === this.currentKey()) this.apply(data.data, key);
          })
          .finally(() => {
            if (pending?.key === key) pending = null;
          });
        pending = { key, promise };
      }
      await pending.promise;
    },

    /**
     * Must the signed-in owner finish the setup first? When the server cannot
     * say, the answer is no: existing shops must never be locked out. It is
     * asked again on the next screen.
     */
    async isLocked() {
      const key = this.currentKey();
      if (!key) return false;
      if (this.key !== key) {
        try {
          await this.load();
        } catch {
          return false;
        }
      }
      return this.key === this.currentKey() && this.required;
    },
  },
});
