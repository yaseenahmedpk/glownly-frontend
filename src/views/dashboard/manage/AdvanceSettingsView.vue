<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsSection from '../../../components/manage/SettingsSection.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { getAdvanceSettings, saveAdvanceSettings } from '../../../services/managementService'

const { t } = useI18n()
const option = (value, label) => ({ value, label: t(label) })
const isOn = (form) => form.is_enabled
const toggle = (key) => ({ key, label: t(`mg_${key}`), type: 'switch', show: isOn })

const fields = computed(() => [
    { key: 'is_enabled', label: t('mg_advances_enabled'), type: 'switch', fallback: 1 },
    { key: 'minimum_employment_days', label: t('mg_minimum_employment_days'), type: 'number', min: 0, fallback: 0, required: true, show: isOn },
    {
        key: 'maximum_limit_type', label: t('mg_maximum_limit_type'), type: 'select', fallback: 'fixed', show: isOn,
        options: [option('fixed', 'mg_limit_fixed'), option('percentage', 'mg_limit_percentage')],
    },
    {
        key: 'maximum_amount', label: t('mg_maximum_amount'), hint: t('mg_no_limit_hint'), type: 'number', min: 0, step: 0.01,
        show: (form) => isOn(form) && form.maximum_limit_type === 'fixed',
    },
    {
        key: 'maximum_percentage', label: t('mg_maximum_percentage'), hint: t('mg_no_limit_hint'), type: 'number', min: 0, max: 100,
        show: (form) => isOn(form) && form.maximum_limit_type === 'percentage',
    },
    {
        key: 'default_repayment_type', label: t('sf_repayment'), type: 'select', fallback: 'full', show: isOn,
        options: [option('full', 'sf_repay_full'), option('installment', 'sf_repay_installment'), option('percentage', 'sf_repay_percentage')],
    },
    {
        key: 'default_installment_amount', label: t('mg_default_installment_amount'), type: 'number', min: 0.01, step: 0.01, required: true,
        show: (form) => isOn(form) && form.default_repayment_type === 'installment',
    },
    {
        key: 'default_deduction_percentage', label: t('mg_default_deduction_percentage'), type: 'number', min: 1, max: 100, required: true,
        show: (form) => isOn(form) && form.default_repayment_type === 'percentage',
    },
    {
        key: 'maximum_deduction_percentage', label: t('mg_maximum_deduction_percentage'), type: 'number', min: 0, max: 100,
        fallback: 50, required: true, show: isOn,
    },
    toggle('allow_multiple_advances'),
    toggle('require_approval'),
    toggle('recover_on_final_settlement'),
    toggle('notify_on_approval'),
    toggle('notify_on_rejection'),
    toggle('notify_on_payroll_recovery'),
])
const fetchValues = async () => (await getAdvanceSettings()).data.data
</script>

<template>
    <StaffPage :title="$t('mg_advance_settings')" :subtitle="$t('mg_advance_settings_subtitle')">
        <SettingsSection :fields="fields" :fetch-values="fetchValues" :save="saveAdvanceSettings" />
    </StaffPage>
</template>
