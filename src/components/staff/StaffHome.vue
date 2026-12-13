<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AppIcon from '../common/AppIcon.vue'
import StaffPage from './StaffPage.vue'
import StaffPill from './StaffPill.vue'
import AnnualLeaveCalendar from '../dashboard/AnnualLeaveCalendar.vue'
import LeaveDetailsModal from '../dashboard/LeaveDetailsModal.vue'
import { useLoader } from './useLoader'
import { useAuthStore } from '../../stores/authStore'
import { hasPermission } from '../../helpers/authHelper'
import { getStaffHome, getTodayStatus } from '../../services/staffSelfService'
import { formatClock, formatDay, toIsoDay } from '../../helpers/staffSelf'

const { t, locale } = useI18n()
const authStore = useAuthStore()
const selectedEvent = ref(null)

const { data, loading, error, load } = useLoader(async () => {
    const [status, home] = await Promise.all([
        getTodayStatus(),
        // The attendance status is worth showing even when this one fails.
        getStaffHome().catch(() => null),
    ])
    return {
        // The API leaves `data` out until the first check-in of the day.
        today: status.data.data ?? null,
        activeJobs: home?.data.active_jobs ?? null,
        profileComplete: home?.data.profile_status?.is_profile_complete ?? true,
        loadedAt: new Date(),
    }
}, null)

const now = computed(() => data.value?.loadedAt ?? new Date())
const greeting = computed(() => {
    const hour = now.value.getHours()
    const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
    return t(`sf_good_${part}`, { name: authStore.user?.full_name || '' })
})
const todayLabel = computed(() => formatDay(toIsoDay(now.value), locale.value, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
}))

const today = computed(() => data.value?.today)
const canOpenJobs = computed(() => hasPermission('can_access_my_jobs'))

// Check-in may happen on the phone, so look again when this tab is opened again.
const refresh = () => {
    if (document.visibilityState === 'visible') load()
}
onMounted(() => document.addEventListener('visibilitychange', refresh))
onUnmounted(() => document.removeEventListener('visibilitychange', refresh))
</script>

<template>
    <StaffPage :title="greeting" :subtitle="todayLabel" :loading="loading && !data">
        <div v-if="data && !data.profileComplete" class="sf-banner">
            <p>{{ $t('sf_profile_incomplete') }}</p>
            <RouterLink to="/edit-profile">{{ $t('sf_complete_profile') }}</RouterLink>
        </div>

        <div class="sf-actions">
            <RouterLink v-if="hasPermission('can_mark_attendance')" to="/scan-attendance" class="sf-action">
                <AppIcon name="scan" :size="32" />
                <div>
                    <strong>{{ $t('sf_mark_attendance') }}</strong>
                    <span>{{ $t('sf_mark_attendance_subtitle') }}</span>
                </div>
            </RouterLink>
            <RouterLink v-if="hasPermission('can_scan_customer_qr')" to="/scan-customer" class="sf-action">
                <AppIcon name="customers" :size="32" />
                <div>
                    <strong>{{ $t('sf_scan_customer') }}</strong>
                    <span>{{ $t('sf_scan_customer_subtitle') }}</span>
                </div>
            </RouterLink>
        </div>

        <div class="sf-home">
            <section class="db-card">
                <header class="db-card-head">
                    <h2>{{ $t('sf_todays_status') }}</h2>
                    <StaffPill v-if="today && !error" :status="today.attendance_status" />
                </header>
                <div v-if="error" class="sf-today" role="alert">
                    <span class="sf-today-text">{{ $t('sf_load_failed') }}</span>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="load">{{ $t('retry') }}</button>
                </div>
                <div v-else class="sf-today">
                    <span class="sf-today-icon"
                        :class="{ 'is-in': today?.status === 'checked_in', 'is-out': today?.status === 'checked_out' }">
                        <AppIcon :name="today ? 'check' : 'clock'" :size="28" />
                    </span>
                    <div class="sf-today-text">
                        <strong>{{ $t(today ? `sf_status_${today.status}` : 'sf_not_checked_in') }}</strong>
                        <span v-if="!today">{{ $t('sf_not_checked_in_hint') }}</span>
                    </div>
                    <dl v-if="today" class="sf-times">
                        <div>
                            <dt>{{ $t('check_in') }}</dt>
                            <dd>{{ formatClock(today.check_in_time, locale) }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('check_out') }}</dt>
                            <dd>{{ formatClock(today.check_out_time, locale) }}</dd>
                        </div>
                    </dl>
                </div>
            </section>

            <component :is="canOpenJobs ? RouterLink : 'section'" v-bind="canOpenJobs ? { to: '/my-jobs' } : {}"
                class="db-card sf-jobs">
                <span>{{ $t('sf_active_jobs') }}</span>
                <strong>{{ data?.activeJobs ?? '—' }}</strong>
                <span v-if="data?.activeJobs === 0">{{ $t('sf_no_active_jobs') }}</span>
                <span v-else-if="data?.activeJobs">{{ $t('sf_active_jobs_hint') }}</span>
            </component>
        </div>

        <AnnualLeaveCalendar @event-click="selectedEvent = $event" />
        <LeaveDetailsModal :event="selectedEvent" />
    </StaffPage>
</template>
