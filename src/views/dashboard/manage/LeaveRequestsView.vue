<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RequestList from '../../../components/manage/RequestList.vue'
import { approveLeave, getLeaveRequests, rejectLeave } from '../../../services/managementService'
import { formatDay } from '../../../helpers/staffSelf'

const { t, locale } = useI18n()
const headers = computed(() => [
    { text: t('sf_leave_type'), value: 'leave_type' },
    { text: t('sf_dates'), value: 'start_date' },
    { text: t('days'), value: 'total_days' },
])
const fetchRows = async () => (await getLeaveRequests()).data.data ?? []
const describe = (item) => `${item.leave_type?.name ?? ''} · ${formatDay(item.start_date, locale.value)} – ${formatDay(item.end_date, locale.value)}`
</script>

<template>
    <RequestList :title="$t('mg_leave_requests')" :headers="headers" :fetch-rows="fetchRows" :approve="approveLeave"
        :reject="rejectLeave" :describe="describe" action-permission="can_action_on_staff_leaves">
        <template #item-leave_type="item">
            {{ item.leave_type?.name || '—' }}
            <span v-if="item.duration_type && item.duration_type !== 'full_day'" class="sf-sub">
                {{ $t(`sf_duration_${item.duration_type}`) }}
            </span>
        </template>
        <template #item-start_date="item">
            {{ formatDay(item.start_date, locale) }}
            <template v-if="item.end_date !== item.start_date"> – {{ formatDay(item.end_date, locale) }}</template>
        </template>
        <template #item-total_days="item">{{ Number(item.total_days) }}</template>
    </RequestList>
</template>
