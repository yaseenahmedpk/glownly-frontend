<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsSection from '../../../components/manage/SettingsSection.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { getAttendanceSettings, saveAttendanceSettings } from '../../../services/managementService'

const { t } = useI18n()
const number = (key, extra = {}) => ({
    key, label: t(`mg_${key}`), hint: t(`mg_${key}_hint`), type: 'number', min: 0, required: true, ...extra,
})
const fields = computed(() => [
    number('check_in_allowed_before_minutes'),
    number('check_in_grace_minutes'),
    number('checkout_early_allowed_minutes'),
    number('half_day_after_hours', { step: 0.5 }),
    number('late_days_to_mark_absent'),
    number('location_radius_meters'),
    { key: 'auto_checkout_enabled', label: t('mg_auto_checkout_enabled'), hint: t('mg_auto_checkout_enabled_hint'), type: 'switch' },
])
const fetchValues = async () => (await getAttendanceSettings()).data.data
</script>

<template>
    <StaffPage :title="$t('mg_attendance_settings')">
        <SettingsSection :fields="fields" :fetch-values="fetchValues" :save="saveAttendanceSettings" />
    </StaffPage>
</template>
