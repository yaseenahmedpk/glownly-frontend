<script setup>
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getMyAttendance } from '../../../services/staffSelfService'
import { formatClock, formatDay } from '../../../helpers/staffSelf'

const STATUSES = ['present', 'late', 'half_day', 'absent', 'leave']

const { t, locale } = useI18n()
const filters = reactive({ status: '', from: '', to: '' })
const hasFilters = computed(() => Object.values(filters).some(Boolean))

const { data: records, loading, error, load } = useLoader(
    async () => (await getMyAttendance(filters)).data.data ?? [], [])
watch(filters, load)

const clear = () => Object.assign(filters, { status: '', from: '', to: '' })

const headers = computed(() => [
    { text: t('sf_date'), value: 'attendance_date' },
    { text: t('check_in'), value: 'check_in_time' },
    { text: t('check_out'), value: 'check_out_time' },
    { text: t('sf_shift'), value: 'shift' },
    { text: t('status'), value: 'status' },
])
const DATE = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
</script>

<template>
    <StaffPage :title="$t('sf_my_attendance')" :loading="loading" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <div class="sf-field">
                    <label for="sf-status">{{ $t('status') }}</label>
                    <select id="sf-status" v-model="filters.status" class="sf-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="status in STATUSES" :key="status" :value="status">
                            {{ $t(`sf_status_${status}`) }}
                        </option>
                    </select>
                </div>
                <div class="sf-field">
                    <label for="sf-from">{{ $t('from_date') }}</label>
                    <input id="sf-from" v-model="filters.from" type="date" class="sf-control" :max="filters.to || null" />
                </div>
                <div class="sf-field">
                    <label for="sf-to">{{ $t('to_date') }}</label>
                    <input id="sf-to" v-model="filters.to" type="date" class="sf-control" :min="filters.from || null" />
                </div>
                <button v-if="hasFilters" type="button" class="btn btn-link" @click="clear">{{ $t('clear_filters') }}</button>
            </div>
        </template>

        <StaffTable :headers="headers" :items="records"
            :empty-message="$t(hasFilters ? 'sf_no_attendance_filtered' : 'sf_no_attendance')">
            <template #item-attendance_date="item">{{ formatDay(item.attendance_date, locale, DATE) }}</template>
            <template #item-check_in_time="item">
                {{ formatClock(item.check_in_time, locale) }}
                <span v-if="item.check_in_branch_name" class="sf-sub">{{ item.check_in_branch_name }}</span>
            </template>
            <template #item-check_out_time="item">
                {{ formatClock(item.check_out_time, locale) }}
                <span v-if="item.check_out_branch_name" class="sf-sub">{{ item.check_out_branch_name }}</span>
            </template>
            <template #item-shift="item">
                <template v-if="item.schedule_is_off_day">{{ $t('sf_off_day') }}</template>
                <template v-else-if="item.schedule_start_time">
                    {{ formatClock(item.schedule_start_time, locale) }} – {{ formatClock(item.schedule_end_time, locale) }}
                </template>
                <template v-else>—</template>
            </template>
            <template #item-status="item"><StaffPill :status="item.status" /></template>
        </StaffTable>
    </StaffPage>
</template>
