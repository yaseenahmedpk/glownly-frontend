<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import StatRow from '../../../components/manage/StatRow.vue'
import JobCloseDialog from '../../../components/staff/JobCloseDialog.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getCustomerDetails, getPendingCustomerDetails } from '../../../services/managementService'
import { useAuthStore } from '../../../stores/authStore'
import { hasPermission } from '../../../helpers/authHelper'
import { useToast } from '../../../helpers/useToast'
import { formatDate, formatTime } from '../../../helpers/activityLog'
import { formatMoney } from '../../../helpers/staffSelf'

const props = defineProps({ kind: { type: String, required: true }, id: { type: String, required: true } })
const { t, locale } = useI18n()
const { toast } = useToast()
const closing = ref(null)

const { data: customer, loading, error, load } = useLoader(async () => {
    if (props.kind === 'pending') {
        const { data } = (await getPendingCustomerDetails(props.id)).data
        return {
            name: data.pending_customer.mobile_number, points: data.pending_customer.total_points,
            visits: data.visit_history,
        }
    }
    const { data } = (await getCustomerDetails(props.id)).data
    return {
        name: data.basic_details.full_name, points: data.basic_details.total_available_points,
        summary: data.summary, visits: data.visit_history,
    }
}, null)

// An owner of several businesses gets the visits to all of them.
const businessId = useAuthStore().company?.id
const visits = computed(() => customer.value.visits.filter((visit) => Number(visit.business_id) === Number(businessId)))

const money = (value) => formatMoney(value, locale.value)
const spent = computed(() => visits.value
    .filter((visit) => visit.status === 'completed')
    .reduce((sum, visit) => sum + Number(visit.final_amount), 0))
const stats = computed(() => [
    { label: t('cr_visits'), value: visits.value.length },
    { label: t('mg_total_spent'), value: money(spent.value) },
    { label: t('sf_points'), value: customer.value.points },
])
const headers = computed(() => [
    { text: t('sf_started'), value: 'started_at' },
    { text: t('staff'), value: 'staff' },
    { text: t('branch'), value: 'branch' },
    { text: t('sf_discount'), value: 'discount_amount' },
    { text: t('sf_amount'), value: 'final_amount' },
    { text: t('sf_points'), value: 'points_earned' },
    { text: t('status'), value: 'status' },
])
const onClosed = (message) => {
    closing.value = null
    toast(message)
    load()
}
</script>

<template>
    <StaffPage :title="customer?.name || $t('sf_customer')" :loading="loading && !customer" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar"><RouterLink to="/customer-report">{{ $t('mg_all_customers') }}</RouterLink></div>
        </template>
        <StatRow :stats="stats" />
        <StaffTable :headers="headers" :items="visits" :empty-message="$t('no_data_found')">
            <template #item-started_at="item">
                {{ formatDate(item.started_at || item.completed_at, locale) }}
                <span class="sf-sub">{{ formatTime(item.started_at || item.completed_at, locale) }}</span>
            </template>
            <template #item-staff="item">{{ item.staff?.full_name || '—' }}</template>
            <template #item-branch="item">{{ item.branch?.name || '—' }}</template>
            <template #item-discount_amount="item">{{ item.status === 'completed' ? money(item.discount_amount) : '—' }}</template>
            <template #item-final_amount="item">
                {{ item.status === 'completed' ? money(item.final_amount) : '—' }}
                <span v-if="item.coupon" class="sf-sub">{{ item.coupon.title }}</span>
            </template>
            <template #item-points_earned="item">{{ item.status === 'completed' ? item.points_earned ?? 0 : '—' }}</template>
            <template #item-status="item">
                <StaffPill :status="item.status" />
                <button v-if="item.status === 'in_progress' && hasPermission('can_start_customer_job')" type="button"
                    class="btn btn-sm btn-outline-primary ml-2"
                    @click="closing = { ...item, customer_id: Number(id), customerName: customer.name }">{{ $t('sf_finish') }}</button>
            </template>
        </StaffTable>
        <JobCloseDialog v-if="closing" :job="closing" @close="closing = null" @done="onClosed" />
    </StaffPage>
</template>
