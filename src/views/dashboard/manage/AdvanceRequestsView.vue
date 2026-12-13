<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RequestList from '../../../components/manage/RequestList.vue'
import { approveAdvance, getAdvanceRequests, rejectAdvance } from '../../../services/managementService'
import { formatDay, formatMoney } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const headers = computed(() => [
    { text: t('sf_requested_on'), value: 'advance_date' },
    { text: t('sf_amount'), value: 'advance_amount' },
    { text: t('sf_repayment'), value: 'repayment_type' },
    { text: t('sf_outstanding'), value: 'outstanding_amount' },
])
const fetchRows = async () => (await getAdvanceRequests()).data.data ?? []
const describe = (item) => formatMoney(item.advance_amount, locale.value)
</script>

<template>
    <RequestList :title="$t('mg_advance_requests')" :headers="headers" :fetch-rows="fetchRows" :approve="approveAdvance"
        :reject="rejectAdvance" :describe="describe" action-permission="can_manage_advance_requests">
        <template #item-advance_date="item">{{ formatDay(item.advance_date, locale) }}</template>
        <template #item-advance_amount="item">{{ formatMoney(item.advance_amount, locale) }}</template>
        <template #item-repayment_type="item">
            {{ item.repayment_type ? $t(`sf_repay_${item.repayment_type}`) : '—' }}
            <span v-if="Number(item.installment_amount)" class="sf-sub">{{ formatMoney(item.installment_amount, locale) }}</span>
        </template>
        <template #item-outstanding_amount="item">
            {{ item.status === 'approved' ? formatMoney(item.outstanding_amount, locale) : '—' }}
        </template>
    </RequestList>
</template>
