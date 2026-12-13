<script setup>
import { computed, reactive, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './common/AppIcon.vue'
import SidebarAccount from './SidebarAccount.vue'
import { useUiStore } from '../stores/ui'
import { useAuthStore } from '../stores/authStore'
import { hasPermission } from '../helpers/authHelper'
import { STAFF_PAGES, ownStaffMember, usesStaffDashboard } from '../helpers/staffSelf'
import logo from '../assets/images/remaken_logo.png'
import logoMark from '../assets/images/remaken_admin.png'

const ui = useUiStore()
const authStore = useAuthStore()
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
const CUSTOMERS = [
    { to: '/customers', label: 'customers', needs: [], routes: ['Customers'] },
    { to: '/customer-visits', label: 'cr_customer_visits', needs: [], routes: ['CustomerVisits'] },
    { to: '/pending-customers', label: 'cr_pending_customers', needs: [], routes: ['PendingCustomers'] },
    { to: '/pending-customer-visits', label: 'cr_pending_customer_visits', needs: [], routes: ['PendingCustomerVisits'] },
]
const SETTINGS = [
    { to: '/services', label: 'services', needs: ['can_access_service'], routes: ['Services'] },
    { to: '/service-categories', label: 'service_categories', needs: ['can_access_service_category'], routes: ['ServiceCategories'] },
    { to: '/notifications', label: 'notifications', needs: ['can_access_notification'], routes: ['Notifications'] },
    { to: '/system-notifications', label: 'system_notifications', needs: ['can_access_system_notification'], routes: ['SystemNotifications'] },
    { to: '/roles', label: 'roles', needs: ['can_access_role_navigation'], routes: ['Roles', 'RolePermissions'] },
    { to: '/permissions', label: 'permissions', needs: ['can_access_permissions_navigation'], routes: ['Permissions'] },
]

const MY_WORK = STAFF_PAGES.map((page) => ({ ...page, routes: [page.name] }))

const allowed = (item) => item.needs.every((permission) => hasPermission(permission))
const isActive = (item) => item.routes.includes(route.name)

// Top to bottom: entries with `items` are collapsible groups, the rest are links.
const entries = computed(() => {
    const [dashboard, ...rest] = MAIN
    const isStaff = usesStaffDashboard()
    return [
        isStaff ? { ...dashboard, needs: [] } : dashboard,
        // Staff work from these links; managers who are also staff find them in a group.
        ...(isStaff ? MY_WORK : [{ key: 'sf_my_work', icon: 'briefcase', items: ownStaffMember() ? MY_WORK.filter(allowed) : [] }]),
        { key: 'customers', icon: 'customers', items: authStore.isSuperAdmin ? CUSTOMERS : [] },
        ...rest,
        { key: 'settings', icon: 'settings', items: hasPermission('can_access_settings_nav') ? SETTINGS.filter(allowed) : [] },
    ].filter((entry) => (entry.items ? entry.items.length : allowed(entry)))
})
const groups = computed(() => entries.value.filter((entry) => entry.items))
const inGroup = (group) => group.items.some(isActive)
const openGroups = reactive({})

const openActiveGroup = () => groups.value.filter(inGroup).forEach((group) => { openGroups[group.key] = true })
openActiveGroup()

const toggleGroup = (key) => {
    // Collapsed to icons on a desktop: make room for the labels first.
    if (ui.sidebarOpen && !ui.isSmallScreen()) {
        ui.closeSidebar()
        openGroups[key] = true
        return
    }
    openGroups[key] = !openGroups[key]
}

watch(() => route.name, () => {
    openActiveGroup()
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
            <template v-for="entry in entries" :key="entry.key || entry.to">
                <RouterLink v-if="!entry.items" :to="entry.to" class="rm-nav-item"
                    :class="{ 'is-active': isActive(entry) }" :title="$t(entry.label)"
                    :aria-current="isActive(entry) ? 'page' : undefined">
                    <AppIcon :name="entry.icon" />
                    <span>{{ $t(entry.label) }}</span>
                </RouterLink>
                <template v-else>
                    <button type="button" class="rm-nav-item" :class="{ 'is-active': inGroup(entry) && !openGroups[entry.key] }"
                        :title="$t(entry.key)" :aria-expanded="!!openGroups[entry.key]" @click="toggleGroup(entry.key)">
                        <AppIcon :name="entry.icon" />
                        <span>{{ $t(entry.key) }}</span>
                        <AppIcon name="chevron" :size="16" class="rm-nav-chevron" />
                    </button>
                    <div v-show="openGroups[entry.key]" class="rm-subnav">
                        <RouterLink v-for="item in entry.items" :key="item.to" :to="item.to" class="rm-nav-item"
                            :class="{ 'is-active': isActive(item) }" :title="$t(item.label)" :aria-current="isActive(item) ? 'page' : undefined">
                            <span>{{ $t(item.label) }}</span>
                        </RouterLink>
                    </div>
                </template>
            </template>
        </nav>

        <SidebarAccount />
    </aside>
</template>
