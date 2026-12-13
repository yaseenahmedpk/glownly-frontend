<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BusinessPicker from '../../../components/admin/BusinessPicker.vue'
import { useBusinessReport } from '../../../components/admin/useBusinessReport'
import FormDialog from '../../../components/manage/FormDialog.vue'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { getRewardsProgress, updateRewardTarget } from '../../../services/superAdminService'
import { useToast } from '../../../helpers/useToast'
import { formatDay, toIsoDay } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const { toast } = useToast()
const thisMonth = toIsoDay(new Date()).slice(0, 7)
const month = ref(thisMonth)
const filter = ref('all')
const editing = ref(null)

const { businesses, businessId, changeBusiness, data: progress, loading, error, load } = useBusinessReport(async (id) => {
    try {
        return (await getRewardsProgress(id, month.value)).data.data
    } catch (err) {
        if (err.response?.data?.message === 'remaken_rewards_disabled') return { disabled: true }
        throw err
    }
})

const monthName = (value) => formatDay(`${value}-01`, locale.value, { month: 'long', year: 'numeric' })
const growth = (value) => (value == null ? '—' : `${value > 0 ? '+' : ''}${value.toLocaleString(locale.value)}%`)
const stats = computed(() => {
    const { totals, previous_month: previous } = progress.value
    return [
        { label: t('sa_new_customers_of_target'), value: `${totals.achieved} / ${totals.target}` },
        { label: monthName(previous), value: totals.previous_month_achieved },
        { label: t('sa_growth'), value: growth(totals.growth_percentage) },
        { label: t('sa_branches_reached'), value: `${totals.branches_target_achieved} / ${totals.branches_count}` },
    ]
})
const tabs = computed(() => [
    { key: 'all', label: t('activity_all'), rows: progress.value.branches },
    { key: 'reached', label: t('sa_target_reached'), rows: progress.value.branches.filter((branch) => branch.target_achieved) },
    { key: 'pending', label: t('sa_target_not_reached'), rows: progress.value.branches.filter((branch) => !branch.target_achieved) },
])
const rows = computed(() => tabs.value.find((tab) => tab.key === filter.value).rows)
const winners = computed(() => [...progress.value.winners.growth, ...progress.value.winners.zero_baseline])
const headers = computed(() => [
    { text: t('branch'), value: 'branch_name' },
    { text: t('sa_progress'), value: 'achieved' },
    { text: monthName(progress.value.previous_month), value: 'previous_month_achieved' },
    { text: t('sa_growth'), value: 'growth_percentage' },
    { text: t('staff'), value: 'staff' },
    { text: '', value: 'actions' },
])

const fields = computed(() => [{
    key: 'monthly_target', label: t('sa_monthly_target'), type: 'number', min: 1, max: 100000, required: true,
    hint: t('sa_target_hint', { month: monthName(progress.value.month) }),
}])
const save = (payload) => updateRewardTarget(editing.value.branch_id, { ...payload, month: progress.value.month })
const onSaved = () => {
    editing.value = null
    toast(t('mg_saved'))
    load()
}
</script>

<template>
    <StaffPage :title="$t('sa_rewards')" :subtitle="$t('sa_rewards_subtitle')" :loading="loading && !progress"
        :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <BusinessPicker :model-value="businessId" :businesses="businesses" @update:model-value="changeBusiness" />
                <div class="sf-field">
                    <label for="sa-month">{{ $t('month') }}</label>
                    <input id="sa-month" v-model="month" type="month" :max="thisMonth" class="sf-control"
                        @change="month && load()" />
                </div>
            </div>
        </template>

        <div v-if="!progress || progress.disabled" class="db-card db-empty">
            <p>{{ $t(progress ? 'sa_rewards_disabled' : 'sa_no_businesses') }}</p>
        </div>
        <template v-else>
            <StatRow :stats="stats" />
            <section v-if="winners.length" class="db-card mb-3">
                <div class="db-card-head"><h2>{{ $t('sa_winners', { month: monthName(progress.month) }) }}</h2></div>
                <p v-for="winner in winners" :key="winner.branch_id" class="mb-1">
                    <strong>{{ winner.branch_name }}</strong>:
                    {{ $t('sa_winner_count', { count: winner.achieved, target: winner.target }) }}
                </p>
            </section>
            <div class="sf-toolbar">
                <div class="sf-tabs" role="group" :aria-label="$t('status')">
                    <button v-for="tab in tabs" :key="tab.key" type="button" :aria-pressed="filter === tab.key"
                        @click="filter = tab.key">{{ tab.label }} ({{ tab.rows.length }})</button>
                </div>
            </div>
            <StaffTable :key="filter" :headers="headers" :items="rows" :empty-message="$t('no_data_found')">
                <template #item-branch_name="item">
                    <span class="rm-cell-main">{{ item.branch_name }}</span>
                    <span v-if="item.is_winner" class="rm-pill is-success ml-2">{{ $t('sa_winner') }}</span>
                </template>
                <template #item-achieved="item">
                    <div class="sf-progress">
                        <span>{{ item.achieved }} / {{ item.target }}</span>
                        <i aria-hidden="true"><b :style="{ width: `${item.progress_percentage}%` }"></b></i>
                    </div>
                </template>
                <template #item-growth_percentage="item">{{ growth(item.growth_percentage) }}</template>
                <template #item-staff="item">
                    <div v-for="person in item.staff" :key="person.user_id ?? 0">
                        {{ person.name || $t('mg_former_staff') }} ({{ person.unique_customers }})
                    </div>
                    <span v-if="!item.staff.length">—</span>
                </template>
                <template #item-actions="item">
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="editing = { ...item }">{{ $t('sa_change_target') }}</button>
                </template>
            </StaffTable>
        </template>
        <FormDialog v-if="editing" :title="editing.branch_name" :fields="fields"
            :values="{ monthly_target: editing.target }" :save="save" @close="editing = null" @saved="onSaved" />
    </StaffPage>
</template>
