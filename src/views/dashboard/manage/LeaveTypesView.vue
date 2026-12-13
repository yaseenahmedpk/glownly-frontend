<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EntityList from '../../../components/manage/EntityList.vue'
import { deleteLeaveType, getLeaveTypes, saveLeaveType } from '../../../services/managementService'

const { t } = useI18n()
const headers = computed(() => [
    { text: t('sf_leave_type'), value: 'name' },
    { text: t('mg_days_per_year'), value: 'default_days' },
    { text: t('mg_paid_leave'), value: 'is_paid' },
    { text: t('mg_half_days'), value: 'allow_half_day' },
    { text: t('mg_carry_forward'), value: 'allow_carry_forward' },
])
const fields = () => [
    { key: 'name', label: t('name'), type: 'text', required: true },
    { key: 'description', label: t('description'), type: 'textarea' },
    { key: 'default_days', label: t('mg_days_per_year'), type: 'number', min: 0, required: true },
    { key: 'is_paid', label: t('mg_paid_leave'), type: 'switch', fallback: 1 },
    { key: 'allow_half_day', label: t('mg_allow_half_days'), type: 'switch' },
    { key: 'allow_carry_forward', label: t('mg_allow_carry_forward'), type: 'switch' },
    {
        key: 'max_carry_forward_days', label: t('mg_max_carry_forward'), type: 'number', min: 0, fallback: 0,
        required: true, show: (form) => form.allow_carry_forward,
    },
]
const save = (id, payload) => saveLeaveType(id, {
    ...payload, max_carry_forward_days: payload.allow_carry_forward ? payload.max_carry_forward_days : 0,
})
const fetchRows = async () => (await getLeaveTypes()).data.leave_types ?? []
const yesNo = (value) => t(Number(value) ? 'yes' : 'no')
</script>

<template>
    <EntityList :title="$t('mg_leave_types')" :subtitle="$t('mg_leave_types_subtitle')" :add-label="$t('mg_add_leave_type')"
        :empty-message="$t('mg_no_leave_types')" :delete-confirm="$t('mg_delete_leave_type_confirm')" :headers="headers"
        :fields="fields" :name-of="(row) => row.name" :fetch-rows="fetchRows" :save="save" :remove="deleteLeaveType">
        <template #item-name="item">
            <span class="rm-cell-main">{{ item.name }}</span>
            <span v-if="item.description" class="sf-sub sf-note">{{ item.description }}</span>
        </template>
        <template #item-is_paid="item">{{ yesNo(item.is_paid) }}</template>
        <template #item-allow_half_day="item">{{ yesNo(item.allow_half_day) }}</template>
        <template #item-allow_carry_forward="item">
            {{ Number(item.allow_carry_forward) ? $t('mg_up_to_days', { days: item.max_carry_forward_days }) : $t('no') }}
        </template>
    </EntityList>
</template>
