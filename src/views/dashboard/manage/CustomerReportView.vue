<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getCustomerReport } from '../../../services/managementService'
import { formatDate } from '../../../helpers/activityLog'
import { formatMoney } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const search = ref('')
const { data: report, loading, error, load } = useLoader(async () => (await getCustomerReport()).data.data, null)

// Someone who has not registered yet has only a phone number.
const nameOf = (row) => row.full_name || row.mobile_number || '—'
const linkOf = (row) => ({
    name: 'CustomerReportDetails',
    params: { kind: row.is_pending_customer ? 'pending' : 'registered', id: row.pending_customer_id ?? row.customer_id },
})
const visible = computed(() => {
    const query = search.value.trim().toLowerCase()
    return report.value.customers.filter((row) => !query || nameOf(row).toLowerCase().includes(query))
})
const money = (value) => formatMoney(value, locale.value)
const stats = computed(() => [
    { label: t('customers'), value: report.value.summary.total_customers },
    { label: t('cr_visits'), value: report.value.summary.total_visits },
    { label: t('mg_total_spent'), value: money(report.value.summary.total_spent) },
])
const headers = computed(() => [
    { text: t('sf_customer'), value: 'full_name' },
    { text: t('mg_tier'), value: 'tier' },
    { text: t('sf_points'), value: 'total_available_points' },
    { text: t('cr_visits'), value: 'total_visits' },
    { text: t('mg_total_spent'), value: 'total_spent' },
    { text: t('mg_last_visit'), value: 'last_visit_date' },
])
</script>

<template>
    <StaffPage :title="$t('mg_customer_report')" :subtitle="$t('mg_customer_report_subtitle')"
        :loading="loading && !report" :failed="!!error" @retry="load">
        <StatRow :stats="stats" />
        <div class="sf-toolbar">
            <div class="sf-field">
                <label for="customer-search">{{ $t('search') }}</label>
                <input id="customer-search" v-model="search" type="search" class="sf-control" />
            </div>
        </div>
        <StaffTable :key="search" :headers="headers" :items="visible" :empty-message="$t('no_data_found')">
            <template #item-full_name="item">
                <RouterLink :to="linkOf(item)" class="rm-cell-main">{{ nameOf(item) }}</RouterLink>
                <span v-if="item.is_pending_customer" class="sf-sub">{{ $t('sf_not_registered') }}</span>
            </template>
            <template #item-tier="item">{{ item.tier || '—' }}</template>
            <template #item-total_spent="item">{{ money(item.total_spent) }}</template>
            <template #item-last_visit_date="item">{{ item.last_visit_date ? formatDate(item.last_visit_date, locale) : '—' }}</template>
        </StaffTable>
    </StaffPage>
</template>
