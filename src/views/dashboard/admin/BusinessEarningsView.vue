<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BusinessPicker from '../../../components/admin/BusinessPicker.vue'
import { useBusinessReport } from '../../../components/admin/useBusinessReport'
import EarningsChart from '../../../components/dashboard/EarningsChart.vue'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { getBranches } from '../../../services/branchService'
import { getBusinessDashboard } from '../../../services/dashboardService'
import { formatMoney } from '../../../helpers/staffSelf'

const PERIODS = [7, 30, 90, 365]
const { t, locale } = useI18n()
const days = ref(30)
const branchId = ref('')
const branches = ref([])
let branchesOf = null

const { businesses, businessId, changeBusiness, data: report, loading, error, load } = useBusinessReport(async (id) => {
    if (branchesOf !== id) {
        // The super admin gets the branches of every business.
        const all = (await getBranches(id)).data.branches ?? []
        branches.value = all.filter((branch) => Number(branch.business_id) === id)
        branchesOf = id
    }
    return (await getBusinessDashboard(id, {
        days: days.value, ...(branchId.value && { branch_id: branchId.value }),
    })).data.data
})
const onBusiness = (id) => {
    branchId.value = ''
    branches.value = []
    changeBusiness(id)
}
const setDays = (value) => {
    days.value = value
    load()
}

const money = (value) => formatMoney(value, locale.value, report.value.currency || undefined)
const hasEarnings = computed(() => report.value.earnings.points.some((point) => point.amount))
const stats = computed(() => [
    { label: t(`db_period_${report.value.earnings.days}`), value: money(report.value.earnings.total) },
    { label: t('db_earnings_today'), value: money(report.value.today.earnings) },
    { label: t('db_visits_today'), value: report.value.visits.total },
    { label: t('db_staff_present'), value: `${report.value.attendance.present} / ${report.value.attendance.total}` },
])
</script>

<template>
    <StaffPage :title="$t('mg_earnings')" :subtitle="$t('mg_earnings_subtitle')" :loading="loading && !report"
        :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <BusinessPicker :model-value="businessId" :businesses="businesses" @update:model-value="onBusiness" />
                <div v-if="branches.length > 1" class="sf-field">
                    <label for="sa-branch">{{ $t('branch') }}</label>
                    <select id="sa-branch" v-model="branchId" class="sf-control" @change="load">
                        <option value="">{{ $t('all_branches') }}</option>
                        <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
                    </select>
                </div>
                <div class="sf-tabs" role="group" :aria-label="$t('sa_period')">
                    <button v-for="period in PERIODS" :key="period" type="button" :aria-pressed="days === period"
                        @click="setDays(period)">{{ $t(`db_period_${period}`) }}</button>
                </div>
            </div>
        </template>

        <div v-if="!report" class="db-card db-empty"><p>{{ $t('sa_no_businesses') }}</p></div>
        <div v-else class="db" :class="{ 'is-refreshing': loading }" :aria-busy="loading">
            <StatRow :stats="stats" />
            <div class="sf-columns">
                <section class="db-card">
                    <div class="db-card-head"><h2>{{ $t('db_earnings') }}</h2></div>
                    <EarningsChart v-if="hasEarnings" :points="report.earnings.points" :unit="report.earnings.unit"
                        :locale="locale === 'ms' ? 'ms-MY' : 'en-GB'" :format-money="money" :caption="$t('db_earnings')" />
                    <div v-else class="db-empty"><p>{{ $t('db_no_earnings') }}</p></div>
                </section>
                <section class="db-card">
                    <div class="db-card-head"><h2>{{ $t('db_top_staff') }}</h2><small>{{ $t('db_share') }}</small></div>
                    <ul v-if="report.top_staff.length" class="db-bars">
                        <li v-for="staff in report.top_staff" :key="staff.id">
                            <div>
                                <span>{{ staff.name }}</span>
                                <small>{{ $t('db_visit_count', { count: staff.visits }) }}</small>
                                <strong>{{ staff.share }}%</strong>
                            </div>
                            <i aria-hidden="true"><b :style="{ width: `${staff.share}%` }"></b></i>
                        </li>
                    </ul>
                    <div v-else class="db-empty"><p>{{ $t('db_no_earnings') }}</p></div>
                </section>
            </div>
        </div>
    </StaffPage>
</template>
