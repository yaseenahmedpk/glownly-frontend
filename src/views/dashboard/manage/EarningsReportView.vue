<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getEarnings } from '../../../services/managementService'
import { getMyBranches } from '../../../services/staffSelfService'
import { formatDate, formatTime } from '../../../helpers/activityLog'
import { formatMoney, toIsoDay } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const now = new Date()
const filters = reactive({ from: toIsoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: toIsoDay(now), branch_id: '' })
const page = ref(1)

const { data: branches } = useLoader(getMyBranches, [])
const { data: report, loading, error, load } = useLoader(
    async () => (await getEarnings({ ...filters, page: page.value, per_page: 10 })).data, null)

const goTo = (number) => {
    page.value = number
    load()
}
watch(filters, () => goTo(1))

const money = (value) => formatMoney(value, locale.value)
const stats = computed(() => [
    { label: t('mg_total_earnings'), value: money(report.value.summary.total_earning) },
    { label: t('mg_discounts_given'), value: money(report.value.summary.total_discount) },
    { label: t('cr_visits'), value: report.value.summary.total_visits },
])
const headers = computed(() => [
    { text: t('sf_date'), value: 'completed_at' },
    { text: t('sf_customer'), value: 'customer' },
    { text: t('staff'), value: 'staff' },
    { text: t('branch'), value: 'branch' },
    { text: t('sf_discount'), value: 'discount_amount' },
    { text: t('sf_amount'), value: 'final_amount' },
])
</script>

<template>
    <StaffPage :title="$t('mg_earnings')" :subtitle="$t('mg_earnings_subtitle')" :loading="loading && !report"
        :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <div class="sf-field">
                    <label for="earn-from">{{ $t('from_date') }}</label>
                    <input id="earn-from" v-model="filters.from" type="date" :max="filters.to || undefined" class="sf-control" />
                </div>
                <div class="sf-field">
                    <label for="earn-to">{{ $t('to_date') }}</label>
                    <input id="earn-to" v-model="filters.to" type="date" :min="filters.from || undefined" class="sf-control" />
                </div>
                <div v-if="branches.length > 1" class="sf-field">
                    <label for="earn-branch">{{ $t('branch') }}</label>
                    <select id="earn-branch" v-model="filters.branch_id" class="sf-control">
                        <option value="">{{ $t('all_branches') }}</option>
                        <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
                    </select>
                </div>
            </div>
        </template>

        <StatRow :stats="stats" />
        <StaffTable :headers="headers" :items="report.data" :empty-message="$t('db_no_earnings')">
            <template #item-completed_at="item">
                {{ formatDate(item.completed_at, locale) }}
                <span class="sf-sub">{{ formatTime(item.completed_at, locale) }}</span>
            </template>
            <template #item-customer="item">
                <span class="rm-cell-main">{{ item.customer?.full_name?.trim() || item.customer?.mobile_number || '—' }}</span>
                <span v-if="item.is_pending_customer" class="sf-sub">{{ $t('sf_not_registered') }}</span>
            </template>
            <template #item-staff="item">{{ item.staff?.full_name || '—' }}</template>
            <template #item-branch="item">{{ item.branch?.name || '—' }}</template>
            <template #item-discount_amount="item">{{ money(item.discount_amount) }}</template>
            <template #item-final_amount="item">{{ money(item.final_amount) }}</template>
        </StaffTable>
        <nav v-if="report.pagination.last_page > 1" class="sf-pager" :aria-label="$t('mg_pages')">
            <button type="button" class="btn btn-sm btn-outline-primary" :disabled="loading || page <= 1"
                @click="goTo(page - 1)">{{ $t('mg_previous') }}</button>
            <span>{{ $t('mg_page_of', { page, last: report.pagination.last_page }) }}</span>
            <button type="button" class="btn btn-sm btn-outline-primary"
                :disabled="loading || page >= report.pagination.last_page" @click="goTo(page + 1)">{{ $t('mg_next') }}</button>
        </nav>
    </StaffPage>
</template>
