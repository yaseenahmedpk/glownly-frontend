<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../../../components/common/AppIcon.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getMyPayroll } from '../../../services/staffSelfService'
import { formatDay, formatMoney, toIsoDay } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const thisMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
const month = ref(thisMonth)

const { data: payslip, loading, error, load } = useLoader(async () => {
    try {
        const response = await getMyPayroll(month.value.getFullYear(), month.value.getMonth() + 1)
        return response.data.data
    } catch (err) {
        // Not generated yet: an answer, not a failure.
        if (err.response?.data?.message === 'staff_payroll_not_found_for_this_period') return null
        throw err
    }
}, null)
watch(month, load)

const monthLabel = computed(() => formatDay(toIsoDay(month.value), locale.value, { month: 'long', year: 'numeric' }))
const isLatest = computed(() => month.value >= thisMonth)
const move = (step) => {
    month.value = new Date(month.value.getFullYear(), month.value.getMonth() + step, 1)
}

const money = (value) => formatMoney(value, locale.value, payslip.value.meta?.currency?.currency_symbol || undefined)
const earnings = computed(() => [
    ['sf_basic_salary', 'basic_salary'],
    ['sf_bonus', 'bonus'],
    ['sf_allowance', 'allowance'],
    ['sf_commission', 'commission_amount'],
].map(([label, key]) => ({ label: t(label), value: money(payslip.value[key]) })))
const days = computed(() => [
    ['sf_working_days', 'working_days'],
    ['sf_present_days', 'present_days'],
    ['sf_absent_days', 'absent_days'],
    ['sf_missing_days', 'missing_days'],
    ['sf_late_days', 'late_days'],
    ['sf_paid_leave_days', 'paid_leave_days'],
    ['sf_unpaid_leave_days', 'unpaid_leave_days'],
    ['sf_overtime_hours', 'overtime_hours'],
].map(([label, key]) => ({ label: t(label), value: Number(payslip.value[key] || 0) })))
</script>

<template>
    <StaffPage :title="$t('sf_my_payroll')" :loading="loading" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <div class="sf-month">
                    <button type="button" class="rm-icon-button is-back" :aria-label="$t('sf_previous_month')"
                        @click="move(-1)">
                        <AppIcon name="chevron" />
                    </button>
                    <strong aria-live="polite">{{ monthLabel }}</strong>
                    <button type="button" class="rm-icon-button" :aria-label="$t('sf_next_month')" :disabled="isLatest"
                        @click="move(1)">
                        <AppIcon name="chevron" />
                    </button>
                </div>
            </div>
        </template>

        <div v-if="!payslip" class="db-card db-empty"><p>{{ $t('sf_no_payroll', { month: monthLabel }) }}</p></div>
        <div v-else class="sf-pay">
            <section class="db-card sf-net">
                <div>
                    <h2 class="sf-heading mb-0">{{ $t('sf_net_pay') }}</h2>
                    <span class="sf-sub">{{ $t('sf_gross_after_unpaid', { amount: money(payslip.gross_salary) }) }}</span>
                </div>
                <strong>{{ money(payslip.net_salary) }}</strong>
            </section>

            <section class="db-card">
                <h2 class="sf-heading">{{ $t('sf_salary') }}</h2>
                <dl class="sf-rows">
                    <div v-for="row in earnings" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
                    <div v-for="item in payslip.deductions" :key="item.type">
                        <dt>{{ item.name }}</dt><dd>− {{ money(item.amount) }}</dd>
                    </div>
                    <div class="is-total">
                        <dt>{{ $t('sf_total_deductions') }}</dt><dd>− {{ money(payslip.deduction) }}</dd>
                    </div>
                    <div class="is-total"><dt>{{ $t('sf_net_pay') }}</dt><dd>{{ money(payslip.net_salary) }}</dd></div>
                </dl>
            </section>

            <section class="db-card">
                <h2 class="sf-heading">{{ $t('sf_attendance_summary') }}</h2>
                <dl class="sf-rows">
                    <div v-for="row in days" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
                </dl>
            </section>
        </div>
    </StaffPage>
</template>
