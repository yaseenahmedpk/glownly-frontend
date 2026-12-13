<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getMySchedule } from '../../../services/staffSelfService'
import { formatClock, formatDay } from '../../../helpers/staffSelf'

const { locale } = useI18n()
const { data: shifts, loading, error, load } = useLoader(
    async () => (await getMySchedule()).data.staff ?? [], [])

// The API counts 1 = Monday to 7 = Sunday. 1 January 2024 was a Monday.
const week = computed(() => [1, 2, 3, 4, 5, 6, 7].map((day) => ({
    day,
    name: formatDay(`2024-01-0${day}`, locale.value, { weekday: 'long' }),
    isToday: day === (new Date().getDay() || 7),
    shifts: shifts.value
        .filter((shift) => Number(shift.day_of_week) === day && !shift.is_off_day && shift.start_time)
        .sort((a, b) => (a.shift_no ?? 0) - (b.shift_no ?? 0)),
})))
</script>

<template>
    <StaffPage :title="$t('sf_my_schedule')" :loading="loading" :failed="!!error" @retry="load">
        <div v-if="!shifts.length" class="db-card db-empty"><p>{{ $t('sf_no_schedule') }}</p></div>
        <ul v-else class="sf-week">
            <li v-for="day in week" :key="day.day" :class="{ 'is-today': day.isToday }">
                <strong>{{ day.name }}<small v-if="day.isToday">{{ $t('sf_today') }}</small></strong>
                <div v-if="day.shifts.length">
                    <time v-for="shift in day.shifts" :key="shift.id">
                        {{ formatClock(shift.start_time, locale) }} – {{ formatClock(shift.end_time, locale) }}
                    </time>
                </div>
                <span v-else class="is-off">{{ $t('sf_off_day') }}</span>
            </li>
        </ul>
    </StaffPage>
</template>
