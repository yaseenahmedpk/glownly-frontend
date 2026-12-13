<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import JobCloseDialog from '../../../components/staff/JobCloseDialog.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getMyJobs } from '../../../services/staffSelfService'
import { formatMoney } from '../../../helpers/staffSelf'
import { formatDate, formatTime } from '../../../helpers/activityLog'

const { t, locale } = useI18n()
const filter = ref('')
const closing = ref(null)

const { data: jobs, loading, error, load } = useLoader(
    async () => (await getMyJobs()).data.jobs ?? [], [])

const tabs = computed(() => ['', 'in_progress', 'completed', 'cancelled'].map((status) => ({
    status,
    label: status ? t(`sf_status_${status}`) : t('activity_all'),
    count: jobs.value.filter((job) => !status || job.status === status).length,
})))
const visible = computed(() => jobs.value.filter((job) => !filter.value || job.status === filter.value))

// A customer who has not registered yet has only a phone number.
const customerName = (job) => job.customer?.full_name?.trim() || job.customer?.mobile_number || '—'

const closed = (message) => {
    closing.value = null
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: message, showConfirmButton: false, timer: 3000 })
    load()
}

const headers = computed(() => [
    { text: t('sf_customer'), value: 'customer' },
    { text: t('sf_started'), value: 'started_at' },
    { text: t('sf_completed_at'), value: 'completed_at' },
    { text: t('sf_amount'), value: 'final_amount' },
    { text: t('sf_points'), value: 'points_earned' },
    { text: t('status'), value: 'status' },
])
</script>

<template>
    <StaffPage :title="$t('sf_my_jobs')" :subtitle="$t('sf_my_jobs_subtitle')" :loading="loading" :failed="!!error"
        @retry="load">
        <div class="sf-toolbar">
            <div class="sf-tabs" role="group" :aria-label="$t('status')">
                <button v-for="tab in tabs" :key="tab.status" type="button" :aria-pressed="filter === tab.status"
                    @click="filter = tab.status">{{ tab.label }} ({{ tab.count }})</button>
            </div>
        </div>

        <StaffTable :key="filter" :headers="headers" :items="visible"
            :empty-message="$t(jobs.length ? 'sf_no_jobs_filtered' : 'sf_no_jobs')">
            <template #item-customer="item">
                <span class="rm-cell-main">{{ customerName(item) }}</span>
                <span v-if="item.is_pending_customer" class="sf-sub">{{ $t('sf_not_registered') }}</span>
                <span v-if="item.coupon" class="sf-sub">{{ item.coupon.title }}</span>
            </template>
            <template #item-started_at="item">
                {{ formatDate(item.started_at, locale) }}
                <span class="sf-sub">{{ formatTime(item.started_at, locale) }}</span>
            </template>
            <template #item-completed_at="item">
                <template v-if="item.completed_at">
                    {{ formatDate(item.completed_at, locale) }}
                    <span class="sf-sub">{{ formatTime(item.completed_at, locale) }}</span>
                </template>
                <template v-else>—</template>
            </template>
            <template #item-final_amount="item">
                {{ item.status === 'completed' ? formatMoney(item.final_amount, locale) : '—' }}
            </template>
            <template #item-points_earned="item">{{ item.status === 'completed' ? item.points_earned ?? 0 : '—' }}</template>
            <template #item-status="item">
                <StaffPill :status="item.status" />
                <button v-if="item.status === 'in_progress' && !item.is_pending_customer" type="button"
                    class="btn btn-sm btn-outline-primary ml-2"
                    @click="closing = { ...item, customerName: customerName(item) }">{{ $t('sf_finish') }}</button>
            </template>
        </StaffTable>

        <JobCloseDialog v-if="closing" :job="closing" @close="closing = null" @done="closed" />
    </StaffPage>
</template>
