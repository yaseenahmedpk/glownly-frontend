import { defineStore } from 'pinia'

export const useUiStore = defineStore('ui', {
  state: () => ({
    /** Small screens: the sidebar is shown. Desktop: it is narrowed to icons. */
    sidebarOpen: false,
    /** Shown on the menu button while the sidebar is hidden. */
    unreadNotifications: 0
  }),

  actions: {
    toggleSidebar() {
      this.sidebarOpen = !this.sidebarOpen
    },

    openSidebar() {
      this.sidebarOpen = true
    },

    closeSidebar() {
      this.sidebarOpen = false
    },

    /** Same breakpoint as shell.css: below it the sidebar slides in. */
    isSmallScreen() {
      return window.matchMedia('(max-width: 1199px)').matches
    }
  }
})
