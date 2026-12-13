<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FormDialog from '../../../components/manage/FormDialog.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getTaxProfile, getTaxStaff, saveTaxProfile } from '../../../services/managementService'
import { hasPermission } from '../../../helpers/authHelper'
import { handleApiError } from '../../../helpers/handleApiError'
import { useToast } from '../../../helpers/useToast'

const { t } = useI18n()
const { toast } = useToast()
const editing = ref(null)
const openingId = ref(null)

const { data: staff, loading, error, load } = useLoader(async () => (await getTaxStaff()).data.staff ?? [], [])
const canEdit = hasPermission('can_update_tax_settings')
const headers = computed(() => [
    { text: t('staff'), value: 'user' },
    { text: t('mg_tax_profile'), value: 'is_tax_profile_exists' },
    ...(canEdit ? [{ text: '', value: 'actions' }] : []),
])

const option = (value) => ({ value, label: t(`mg_${value}`) })
const isMarried = (form) => form.marital_status === 'married'
const fields = computed(() => [
    { key: 'tax_residency', label: t('mg_tax_residency'), type: 'select', fallback: 'resident', options: [option('resident'), option('non_resident')] },
    { key: 'tax_identification_number', label: t('mg_tax_number'), type: 'text', required: true },
    { key: 'tax_category', label: t('mg_tax_category'), hint: t('mg_tax_category_hint'), type: 'text' },
    { key: 'marital_status', label: t('mg_marital_status'), type: 'select', fallback: 'single', options: [option('single'), option('married')] },
    { key: 'spouse_working', label: t('mg_spouse_working'), type: 'switch', show: isMarried },
    { key: 'children_count', label: t('mg_children_count'), type: 'number', min: 0, show: isMarried },
    { key: 'disabled', label: t('mg_disabled'), type: 'switch' },
])

const open = async (person) => {
    openingId.value = person.id
    try {
        const { data } = person.is_tax_profile_exists ? (await getTaxProfile(person.id)).data : { data: {} }
        editing.value = { id: person.id, name: person.user?.full_name ?? '', values: data }
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error', 5000)
    } finally {
        openingId.value = null
    }
}
const save = (payload) => saveTaxProfile(editing.value.id, payload)
const onSaved = () => {
    editing.value = null
    toast(t('mg_saved'))
    load()
}
</script>

<template>
    <StaffPage :title="$t('mg_tax_settings')" :subtitle="$t('mg_tax_settings_subtitle')"
        :loading="loading && !staff.length" :failed="!!error" @retry="load">
        <StaffTable :headers="headers" :items="staff" :empty-message="$t('db_no_staff')">
            <template #item-user="item">
                <span class="rm-cell-main">{{ item.user?.full_name }}</span>
                <span class="sf-sub">{{ item.employee_code }}</span>
            </template>
            <template #item-is_tax_profile_exists="item">
                <span class="rm-pill" :class="item.is_tax_profile_exists ? 'is-success' : 'is-warning'">
                    {{ $t(item.is_tax_profile_exists ? 'mg_tax_set' : 'mg_tax_not_set') }}
                </span>
            </template>
            <template #item-actions="item">
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="openingId === item.id" @click="open(item)">
                    {{ $t(item.is_tax_profile_exists ? 'edit' : 'mg_set_up') }}
                </button>
            </template>
        </StaffTable>
        <FormDialog v-if="editing" :title="editing.name" :fields="fields" :values="editing.values" :save="save"
            @close="editing = null" @saved="onSaved" />
    </StaffPage>
</template>
