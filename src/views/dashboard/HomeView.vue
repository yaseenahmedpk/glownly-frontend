<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../../stores/authStore'
import { initEcho, getEcho } from '../../services/echo'
import { useToast } from '../../helpers/useToast'
import { isListingNotification, useUserNotifications } from '../../helpers/userNotifications'
import { getBusinessDashboard } from '../../services/dashboardService'
import { getBranches } from '../../services/branchService'
import AppIcon from '../../components/common/AppIcon.vue'
import ListingNotices from '../../components/listing/ListingNotices.vue'
import JobCloseDialog from '../../components/staff/JobCloseDialog.vue'
import ScanActions from '../../components/staff/ScanActions.vue'
import ActiveJobs from '../../components/dashboard/ActiveJobs.vue'
import EarningsChart from '../../components/dashboard/EarningsChart.vue'
import AttendanceToday from '../../components/dashboard/AttendanceToday.vue'
import AnnualLeaveCalendar from '../../components/dashboard/AnnualLeaveCalendar.vue'
import LeaveDetailsModal from '../../components/dashboard/LeaveDetailsModal.vue'
import '../../assets/css/dashboard-overview.css'

const PERIODS = [7, 30, 90, 365]

const { t, locale } = useI18n()
const authStore = useAuthStore()
const { toast } = useToast()

const data = ref(null)
const loading = ref(true)
const failed = ref(false)
const branches = ref([])
const branchId = ref('')
const days = ref(7)
const selectedEvent = ref(null)
const openedJob = ref(null)

const businessId = computed(() => authStore.company?.id ?? null)
const dateLocale = computed(() => (locale.value === 'ms' ? 'ms-MY' : 'en-GB'))

// Only the answer to the latest question counts.
let requestId = 0
/** `quiet`: refreshes what is already on screen and keeps it when that fails. */
const load = async ({ quiet = false } = {}) => {
    const id = ++requestId
    if (!businessId.value) {
        loading.value = false
        return
    }
    quiet = quiet && !!data.value
    loading.value = !quiet
    failed.value = false
    try {
        const params = { days: days.value }
        if (branchId.value) params.branch_id = branchId.value
        const response = await getBusinessDashboard(businessId.value, params)
        if (id === requestId) data.value = response.data.data
    } catch {
        if (id === requestId && !quiet) failed.value = true
    } finally {
        if (id === requestId) loading.value = false
    }
}
watch([days, branchId], () => load())

const loadBranches = async () => {
    if (!businessId.value) return
    try {
        const response = await getBranches(businessId.value)
        branches.value = response.data?.branches ?? []
    } catch {
        // Without the list the dashboard still shows all branches together.
        branches.value = []
    }
}

useUserNotifications((notification) => {
    if (isListingNotification(notification)) loadBranches()
})

const money = (amount) => {
    const symbol = data.value?.currency || ''
    const number = new Intl.NumberFormat('en-MY', {
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
    }).format(amount)
    return symbol.length > 2 ? `${symbol} ${number}` : `${symbol}${number}`
}

const today = computed(() => new Date(`${data.value.date}T12:00:00`))
const todayLabel = computed(() => today.value.toLocaleDateString(dateLocale.value, {
    weekday: 'long', day: 'numeric', month: 'long',
}))
const weekday = computed(() => today.value.toLocaleDateString(dateLocale.value, { weekday: 'long' }))
const hasEarnings = computed(() => data.value.earnings.points.some((point) => point.amount))

const playNotificationSound = () => {
    try {
        const audio = new (window.AudioContext || window.webkitAudioContext)()
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(880, audio.currentTime)
        oscillator.frequency.setValueAtTime(1100, audio.currentTime + 0.1)
        gain.gain.setValueAtTime(0.3, audio.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, audio.currentTime + 0.3)
        oscillator.start(audio.currentTime)
        oscillator.stop(audio.currentTime + 0.3)
    } catch {
        // Sound is a bonus; browsers may refuse it.
    }
}

const handleAttendance = (payload) => {
    const staff = payload?.data?.staff_name ?? ''
    const branch = payload?.data?.branch_name ?? ''
    toast(locale.value === 'ms'
        ? `${staff} telah hadir di cawangan ${branch}`
        : `${staff} checked in at ${branch} branch`, 'success', 4000)
    playNotificationSound()
    if (payload?.type === 'attendance_alert') load()
}

// Several changes at once are loaded together.
let refreshTimer = null
const startedJobs = new Set()
const refreshJobs = () => {
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(async () => {
        const started = [...startedJobs]
        startedJobs.clear()
        await load({ quiet: true })
        const job = data.value?.active_jobs?.items.find(({ id }) => started.includes(id))
        if (!job) return
        toast(t('db_job_started', { staff: job.staff, customer: job.customer || t('db_guest'), branch: job.branch }), 'success', 5000)
        playNotificationSound()
    }, 400)
}
const JOB_EVENTS = {
    '.customer.job.started': ({ payload }) => {
        startedJobs.add(Number(payload.visit_id))
        refreshJobs()
    },
    '.customer.job.completed': refreshJobs,
    '.customer.job.cancelled': refreshJobs,
}
const jobClosed = (message) => {
    openedJob.value = null
    toast(message)
    load({ quiet: true })
}
const onVisible = () => {
    if (document.visibilityState === 'visible') load({ quiet: true })
}

let channel = null
let jobsChannel = null
onMounted(() => {
    document.addEventListener('visibilitychange', onVisible)
    load()
    loadBranches()
    if (authStore.token && businessId.value) {
        channel = `attendance.${businessId.value}`
        initEcho(authStore.token)?.private(channel).listen('.attendance.notification', handleAttendance)
        // Only people who see the figures of the business may listen to its jobs.
        jobsChannel = `business-jobs.${businessId.value}`
        const jobs = getEcho()?.private(jobsChannel)
        Object.entries(JOB_EVENTS).forEach(([event, handler]) => jobs?.listen(event, handler))
    }
})
onUnmounted(() => {
    document.removeEventListener('visibilitychange', onVisible)
    clearTimeout(refreshTimer)
    if (channel) getEcho()?.leave(channel)
    if (jobsChannel) getEcho()?.leave(jobsChannel)
})
</script>

<template>
    <Teleport defer to="#topbar-slot">
        <div class="db-heading">
            <div>
                <h1>{{ $t('dashboard') }}</h1>
                <p v-if="data">{{ $t('db_subtitle', { date: todayLabel }) }}</p>
            </div>
            <select v-if="branches.length > 1" v-model="branchId" class="db-branch" :aria-label="$t('db_branch')">
                <option value="">{{ $t('all_branches') }}</option>
                <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
            </select>
        </div>
    </Teleport>

    <ListingNotices :branches="branches" />
    <ScanActions />

    <div v-if="failed" class="db-card db-empty mb-3" role="alert">
        <p>{{ $t('db_load_failed') }}</p>
        <button type="button" class="btn btn-sm btn-outline-primary" @click="load()">{{ $t('retry') }}</button>
    </div>
    <div v-else-if="!data && loading" class="db-loading">
        <div class="spinner-border" role="status"><span class="sr-only">{{ $t('loading') }}</span></div>
    </div>

    <div v-if="data && !failed" class="db" :class="{ 'is-refreshing': loading }" :aria-busy="loading">
        <ActiveJobs v-if="data.active_jobs" :jobs="data.active_jobs" :today="data.date" :show-branch="branches.length > 1"
            @open="openedJob = { ...$event, business_id: businessId, customerName: $event.customer || $t('db_guest') }" />
        <div v-if="data.today" class="db-stats">
            <section class="db-card db-stat">
                <h2>{{ $t('db_earnings_today') }}</h2>
                <span class="db-stat-icon"><AppIcon name="card" /></span>
                <strong>{{ money(data.today.earnings) }}</strong>
                <p>{{ $t('db_from_visits', { count: data.today.completed_visits }) }}</p>
            </section>
            <section class="db-card db-stat">
                <h2>{{ $t('db_visits_today') }}</h2>
                <span class="db-stat-icon"><AppIcon name="calendar" /></span>
                <strong>{{ data.visits.total }}</strong>
                <p>{{ $t('db_visits_split', {
                    completed: data.today.completed_visits, progress: data.today.in_progress_visits,
                }) }}</p>
            </section>
            <section class="db-card db-stat">
                <h2>{{ $t('db_new_customers') }}</h2>
                <span class="db-stat-icon"><AppIcon name="customers" /></span>
                <strong>{{ data.today.new_customers }}</strong>
                <p v-if="data.today.new_customers_change">
                    <span :class="data.today.new_customers_change > 0 ? 'is-up' : 'is-down'">{{
                        data.today.new_customers_change > 0 ? '+' : '−'
                    }}{{ Math.abs(data.today.new_customers_change) }}</span>
                    {{ $t('db_compared', { day: weekday }) }}
                </p>
                <p v-else>{{ $t('db_same_as', { day: weekday }) }}</p>
            </section>
            <section class="db-card db-stat">
                <h2>{{ $t('db_staff_present') }}</h2>
                <span class="db-stat-icon"><AppIcon name="clock" /></span>
                <strong>{{ data.attendance.present }} / {{ data.attendance.total }}</strong>
                <p>{{ $t('db_staff_on_leave', { count: data.attendance.on_leave }) }}</p>
            </section>
        </div>

        <div class="db-grid" :class="{ 'is-limited': !data.today }">
            <section v-if="data.earnings" class="db-card db-earnings">
                <header class="db-card-head">
                    <h2>{{ $t('db_earnings') }}</h2>
                    <div class="db-periods" role="group" :aria-label="$t('db_earnings')">
                        <button v-for="period in PERIODS" :key="period" type="button" :aria-pressed="days === period"
                            :aria-label="$t(`db_period_${period}`)" @click="days = period">
                            {{ $t(`db_short_${period}`) }}
                        </button>
                    </div>
                </header>
                <p class="db-total">
                    <strong>{{ money(data.earnings.total) }}</strong> {{ $t(`db_period_${data.earnings.days}`) }}
                </p>
                <EarningsChart v-if="hasEarnings" :points="data.earnings.points" :unit="data.earnings.unit"
                    :locale="dateLocale" :format-money="money"
                    :caption="`${$t('db_earnings')}: ${$t(`db_period_${data.earnings.days}`)}`" />
                <div v-else class="db-empty"><p>{{ $t('db_no_earnings') }}</p></div>
            </section>

            <section v-if="data.visits" class="db-card db-visits">
                <header class="db-card-head">
                    <h2>{{ $t('db_todays_visits') }}</h2>
                    <small>{{ $t('db_total', { count: data.visits.total }) }}</small>
                </header>
                <ul v-if="data.visits.items.length" class="db-visit-list">
                    <li v-for="visit in data.visits.items" :key="visit.id">
                        <div class="db-visit-time">
                            <strong>{{ visit.time }}</strong>
                            <small>{{ visit.amount === null ? '–' : money(visit.amount) }}</small>
                        </div>
                        <div class="db-visit-who">
                            <strong>{{ visit.customer || $t('db_guest') }}</strong>
                            <small>{{ visit.staff }}</small>
                        </div>
                        <span class="db-pill" :class="{ 'is-progress': visit.status === 'in_progress' }">
                            {{ $t(visit.status === 'in_progress' ? 'db_in_progress' : 'db_completed') }}
                        </span>
                    </li>
                </ul>
                <div v-else class="db-empty"><p>{{ $t('db_no_visits') }}</p></div>
                <p v-if="data.visits.total > data.visits.items.length" class="db-note">
                    {{ $t('db_latest', { count: data.visits.items.length }) }}
                </p>
            </section>

            <section v-if="data.top_staff" class="db-card">
                <header class="db-card-head">
                    <h2>{{ $t('db_top_staff') }}</h2>
                    <small>{{ $t('db_share') }} · {{ $t(`db_period_${data.earnings.days}`) }}</small>
                </header>
                <ul v-if="data.top_staff.length" class="db-bars">
                    <li v-for="staff in data.top_staff" :key="staff.id">
                        <div>
                            <span>{{ staff.name }}</span>
                            <small>{{ $t('db_visit_count', { count: staff.visits }) }}</small>
                            <strong>{{ staff.share }}%</strong>
                        </div>
                        <i aria-hidden="true"><b :style="{ width: `${staff.share}%` }"></b></i>
                    </li>
                </ul>
                <div v-else class="db-empty"><p>{{ $t('db_no_top_staff') }}</p></div>
            </section>

            <AttendanceToday :attendance="data.attendance" />
        </div>
    </div>

    <JobCloseDialog v-if="openedJob" :job="openedJob" @close="openedJob = null; load({ quiet: true })" @done="jobClosed" />
    <AnnualLeaveCalendar @event-click="selectedEvent = $event" />
    <LeaveDetailsModal :event="selectedEvent" />
</template>
