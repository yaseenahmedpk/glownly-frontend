<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './common/AppIcon.vue'
import SidebarAccount from './SidebarAccount.vue'
import { useUiStore } from '../stores/ui'
import { hasPermission } from '../helpers/authHelper'
import logo from '../assets/images/remaken_logo.png'
import logoMark from '../assets/images/remaken_admin.png'

const ui = useUiStore()
const route = useRoute()

// `needs`: every permission listed is required, as on the API.
// `routes`: route names that highlight the item.
const MAIN = [
    { to: '/dashboard', label: 'dashboard', icon: 'dashboard', needs: ['can_access_owner_dashboard'], routes: ['DashboardHome'] },
    { to: '/branches', label: 'branches', icon: 'branches', needs: ['can_access_owner_dashboard'], routes: ['Branches'] },
    { to: '/staff', label: 'staff', icon: 'staff', needs: ['can_access_employees'], routes: ['Staff'] },
    { to: '/attendance-report', label: 'attendance', icon: 'clock', needs: ['can_access_reports', 'can_access_attendance_report'], routes: ['AttendanceReport'] },
    { to: '/payroll-report', label: 'payroll', icon: 'payroll', needs: ['can_access_reports', 'can_access_staff_payroll_report'], routes: ['PayrollReport'] },
    { to: '/coupons', label: 'coupons', icon: 'coupon', needs: ['can_access_coupons'], routes: ['Coupons', 'CouponCreate', 'CouponDetails', 'CouponEdit'] },
    { to: '/advertisements', label: 'advertisements', icon: 'megaphone', needs: ['can_access_advertisement'], routes: ['Advertisements'] },
    { to: '/support-chat', label: 'chat', icon: 'chat', needs: ['can_access_support_chat', 'can_give_support'], routes: ['SupportChat'] },
    { to: '/web-cms/blogs', label: 'blogs', icon: 'blog', needs: ['can_access_web_cms_navigation', 'can_access_blog'], routes: ['Blogs'] },
    { to: '/businesses', label: 'business_list', icon: 'building', needs: ['can_access_business'], routes: ['Businesses'] },
    { to: '/activity/logs', label: 'logs', icon: 'activity', needs: ['can_see_activities', 'can_see_system_logs'], routes: ['ActivityLogs'] },
]
const SETTINGS = [
    { to: '/services', label: 'services', needs: ['can_access_service'], routes: ['Services'] },
    { to: '/service-categories', label: 'service_categories', needs: ['can_access_service_category'], routes: ['ServiceCategories'] },
    { to: '/notifications', label: 'notifications', needs: ['can_access_notification'], routes: ['Notifications'] },
    { to: '/system-notifications', label: 'system_notifications', needs: ['can_access_system_notification'], routes: ['SystemNotifications'] },
    { to: '/roles', label: 'roles', needs: ['can_access_role_navigation'], routes: ['Roles', 'RolePermissions'] },
    { to: '/permissions', label: 'permissions', needs: ['can_access_permissions_navigation'], routes: ['Permissions'] },
]

const allowed = (item) => item.needs.every((permission) => hasPermission(permission))
const isActive = (item) => item.routes.includes(route.name)

const mainItems = computed(() => MAIN.filter(allowed))
const settingsItems = computed(() => (hasPermission('can_access_settings_nav') ? SETTINGS.filter(allowed) : []))
const inSettings = computed(() => SETTINGS.some(isActive))
const settingsOpen = ref(inSettings.value)

const toggleSettings = () => {
    // Collapsed to icons on a desktop: make room for the labels first.
    if (ui.sidebarOpen && !ui.isSmallScreen()) {
        ui.closeSidebar()
        settingsOpen.value = true
        return
    }
    settingsOpen.value = !settingsOpen.value
}

watch(() => route.name, () => {
    if (inSettings.value) settingsOpen.value = true
    if (ui.isSmallScreen()) ui.closeSidebar()
})
</script>

<template>
    <aside class="rm-sidebar">
        <div class="rm-sidebar-head">
            <RouterLink to="/dashboard" class="rm-logo" aria-label="Remaken">
                <img :src="logo" alt="" class="rm-logo-full" />
                <img :src="logoMark" alt="" class="rm-logo-mark" />
            </RouterLink>
            <button type="button" class="rm-icon-button rm-sidebar-close" :aria-label="$t('close')"
                @click="ui.closeSidebar()">
                <AppIcon name="close" />
            </button>
        </div>

        <nav class="rm-nav" :aria-label="$t('main_menu')">
            <RouterLink v-for="item in mainItems" :key="item.to" :to="item.to" class="rm-nav-item"
                :class="{ 'is-active': isActive(item) }" :title="$t(item.label)"
                :aria-current="isActive(item) ? 'page' : undefined">
                <AppIcon :name="item.icon" />
                <span>{{ $t(item.label) }}</span>
            </RouterLink>

            <template v-if="settingsItems.length">
                <button type="button" class="rm-nav-item" :class="{ 'is-active': inSettings && !settingsOpen }"
                    :title="$t('settings')" :aria-expanded="settingsOpen" @click="toggleSettings">
                    <AppIcon name="settings" />
                    <span>{{ $t('settings') }}</span>
                    <AppIcon name="chevron" :size="16" class="rm-nav-chevron" />
                </button>
                <div v-show="settingsOpen" class="rm-subnav">
                    <RouterLink v-for="item in settingsItems" :key="item.to" :to="item.to" class="rm-nav-item"
                        :class="{ 'is-active': isActive(item) }" :aria-current="isActive(item) ? 'page' : undefined">
                        <span>{{ $t(item.label) }}</span>
                    </RouterLink>
                </div>
            </template>
        </nav>

        <SidebarAccount />
    </aside>
</template>
