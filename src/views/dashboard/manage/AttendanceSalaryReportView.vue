<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BusinessPicker from '../../../components/admin/BusinessPicker.vue'
import { useBusinessReport } from '../../../components/admin/useBusinessReport'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getAttendanceSalary } from '../../../services/managementService'
import { useAuthStore } from '../../../stores/authStore'
import { formatDay, formatMoney, toIsoDay } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const thisMonth = toIsoDay(new Date()).slice(0, 7)
const month = ref(thisMonth)

const { isSuperAdmin } = useAuthStore()
const fetchReport = async (business) =>
    (await getAttendanceSalary(...month.value.split('-').map(Number), business)).data
const { businesses, businessId, changeBusiness, data: report, loading, error, load } = isSuperAdmin
    ? useBusinessReport(fetchReport)
    : useLoader(() => fetchReport(), null)
watch(month, (value) => { if (value) load() })

const money = (value) => formatMoney(value, locale.value, report.value.meta.currency_symbol || undefined)
const stats = computed(() => [
    { label: t('sf_present_days'), value: report.value.meta.total_present_days },
    { label: t('sf_total_deductions'), value: money(report.value.meta.total_deduction) },
    { label: t('mg_payable_salary'), value: money(report.value.meta.total_payable_salary) },
])
const headers = computed(() => [
    { text: t('staff'), value: 'full_name' },
    { text: t('sf_present_days'), value: 'present_days' },
    { text: t('sf_absent_days'), value: 'absent_days' },
    { text: t('sf_missing_days'), value: 'missing_days' },
    { text: t('sf_late_days'), value: 'late_days' },
    { text: t('mg_leave_days'), value: 'leave_days' },
    { text: t('mg_salary_to_date'), value: 'salary_to_date' },
    { text: t('sf_total_deductions'), value: 'deduction' },
    { text: t('mg_payable_salary'), value: 'payable_salary' },
])
</script>

<template>
    <StaffPage :title="$t('mg_attendance_salary')" :subtitle="$t('mg_attendance_salary_subtitle')"
        :loading="loading && !report" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <BusinessPicker v-if="isSuperAdmin" :model-value="businessId" :businesses="businesses"
                    @update:model-value="changeBusiness" />
                <div class="sf-field">
                    <label for="sal-month">{{ $t('month') }}</label>
                    <input id="sal-month" v-model="month" type="month" :max="thisMonth" class="sf-control" />
                </div>
                <span v-if="report?.meta.is_current_month" class="sf-sub">
                    {{ $t('mg_counted_until', { date: formatDay(report.meta.to, locale) }) }}
                </span>
            </div>
        </template>

        <div v-if="!report" class="db-card db-empty"><p>{{ $t('sa_no_businesses') }}</p></div>
        <StatRow v-if="report" :stats="stats" />
        <StaffTable v-if="report" :headers="headers" :items="report.data" :empty-message="$t('no_data_found')">
            <template #item-full_name="item">
                <span class="rm-cell-main">{{ item.full_name }}</span>
                <span class="sf-sub">{{ item.employee_code }}</span>
            </template>
            <template #item-leave_days="item">{{ item.paid_leave_days + item.unpaid_leave_days }}</template>
            <template #item-salary_to_date="item">
                {{ money(item.salary_to_date) }}
                <span v-if="item.salary_to_date !== item.monthly_salary" class="sf-sub">
                    {{ $t('mg_of_monthly', { amount: money(item.monthly_salary) }) }}
                </span>
            </template>
            <template #item-deduction="item">{{ money(item.deduction) }}</template>
            <template #item-payable_salary="item"><strong>{{ money(item.payable_salary) }}</strong></template>
        </StaffTable>
    </StaffPage>
</template>
