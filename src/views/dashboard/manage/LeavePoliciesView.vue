<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import EntityList from '../../../components/manage/EntityList.vue'
import {
    deleteLeavePolicy, getLeavePolicies, getLeavePolicyOptions, saveLeavePolicy,
} from '../../../services/managementService'

const { t } = useI18n()
const types = ref([])
const roles = ref([])

const fetchRows = async () => {
    const [policies, options] = await Promise.all([getLeavePolicies(), getLeavePolicyOptions()])
    types.value = options.data.leaveTypes ?? []
    roles.value = options.data.roles ?? []
    return policies.data.leave_policies ?? []
}

const headers = computed(() => [
    { text: t('sf_leave_type'), value: 'leave_type' },
    { text: t('mg_applies_to'), value: 'role' },
    { text: t('year'), value: 'year' },
    { text: t('mg_days_allowed'), value: 'allocated_days' },
    { text: t('mg_carry_forward'), value: 'allow_carry_forward' },
])
const year = new Date().getFullYear()
const fields = (row) => [
    // The type of an existing policy cannot be changed.
    ...(row ? [] : [{
        key: 'leave_type_id', label: t('sf_leave_type'), type: 'select', required: true,
        options: types.value.map((type) => ({ value: type.id, label: type.name })),
    }]),
    {
        key: 'role_id', label: t('mg_applies_to'), type: 'select',
        options: [{ value: null, label: t('mg_all_staff') }, ...roles.value.map((role) => ({ value: role.id, label: role.name }))],
    },
    { key: 'year', label: t('year'), type: 'number', min: 2000, max: 2099, fallback: year, required: true },
    { key: 'allocated_days', label: t('mg_days_allowed'), type: 'number', min: 0, required: true },
    { key: 'allow_carry_forward', label: t('mg_allow_carry_forward'), type: 'switch' },
    {
        key: 'max_carry_forward_days', label: t('mg_max_carry_forward'), type: 'number', min: 0, fallback: 0,
        required: true, show: (form) => form.allow_carry_forward,
    },
]
const save = (id, payload) => saveLeavePolicy(id, {
    ...payload, max_carry_forward_days: payload.allow_carry_forward ? payload.max_carry_forward_days : 0,
})
const nameOf = (row) => `${row.leave_type?.name ?? ''} ${row.year}`
</script>

<template>
    <EntityList :title="$t('mg_leave_policies')" :subtitle="$t('mg_leave_policies_subtitle')"
        :add-label="$t('mg_add_leave_policy')" :empty-message="$t('mg_no_leave_policies')"
        :delete-confirm="$t('mg_delete_leave_policy_confirm')" :headers="headers" :fields="fields" :name-of="nameOf"
        :fetch-rows="fetchRows" :save="save" :remove="deleteLeavePolicy">
        <template #item-leave_type="item"><span class="rm-cell-main">{{ item.leave_type?.name || '—' }}</span></template>
        <template #item-role="item">{{ item.role?.name || $t('mg_all_staff') }}</template>
        <template #item-allow_carry_forward="item">
            {{ Number(item.allow_carry_forward) ? $t('mg_up_to_days', { days: item.max_carry_forward_days }) : $t('no') }}
        </template>
    </EntityList>
</template>
