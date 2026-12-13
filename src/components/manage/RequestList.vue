<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import FormDialog from './FormDialog.vue'
import StaffPage from '../staff/StaffPage.vue'
import StaffPill from '../staff/StaffPill.vue'
import StaffTable from '../staff/StaffTable.vue'
import { useLoader } from '../staff/useLoader'
import { hasPermission } from '../../helpers/authHelper'
import { handleApiError } from '../../helpers/handleApiError'
import { useToast } from '../../helpers/useToast'

/** Requests from staff that a manager approves or rejects. Opens on the ones still waiting. */
const props = defineProps({
    title: { type: String, required: true },
    headers: { type: Array, required: true },
    fetchRows: { type: Function, required: true },
    approve: { type: Function, required: true },
    reject: { type: Function, required: true },
    /** One line about the request, shown when deciding. */
    describe: { type: Function, required: true },
    actionPermission: { type: String, required: true },
})
const { t } = useI18n()
const { toast } = useToast()
const filter = ref('pending')
const rejecting = ref(null)
const busyId = ref(null)

const { data: rows, loading, error, load } = useLoader(props.fetchRows, [])

const tabs = computed(() => ['pending', 'approved', 'rejected', ''].map((status) => ({
    status,
    label: status ? t(`sf_status_${status}`) : t('activity_all'),
    count: rows.value.filter((row) => !status || row.status === status).length,
})))
const visible = computed(() => rows.value.filter((row) => !filter.value || row.status === filter.value))
const canDecide = computed(() => hasPermission(props.actionPermission))
const allHeaders = computed(() => [
    { text: t('staff'), value: 'staff' },
    ...props.headers,
    { text: t('sf_reason'), value: 'reason' },
    { text: t('status'), value: 'status' },
    ...(canDecide.value ? [{ text: '', value: 'actions' }] : []),
])
const staffName = (row) => row.staff_member?.user?.full_name || t('mg_former_staff')

const approveRow = async (row) => {
    const { isConfirmed } = await Swal.fire({
        title: t('mg_approve_title', { name: staffName(row) }),
        text: props.describe(row),
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: t('mg_approve'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return
    busyId.value = row.id
    try {
        await props.approve(row.id)
        toast(t('mg_approved'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error', 5000)
    } finally {
        busyId.value = null
    }
    load()
}

const reasonField = computed(() => [{ key: 'reason', label: t('sf_reason'), type: 'textarea', required: true }])
const onRejected = () => {
    rejecting.value = null
    toast(t('mg_rejected'))
    load()
}
</script>

<template>
    <StaffPage :title="title" :loading="loading && !rows.length" :failed="!!error" @retry="load">
        <div class="sf-toolbar">
            <div class="sf-tabs" role="group" :aria-label="$t('status')">
                <button v-for="tab in tabs" :key="tab.status" type="button" :aria-pressed="filter === tab.status"
                    @click="filter = tab.status">{{ tab.label }} ({{ tab.count }})</button>
            </div>
        </div>

        <StaffTable :key="filter" :headers="allHeaders" :items="visible"
            :empty-message="$t(filter === 'pending' ? 'mg_nothing_waiting' : 'no_data_found')">
            <template v-for="(_, name) in $slots" :key="name" #[name]="item"><slot :name="name" v-bind="item" /></template>
            <template #item-staff="item">
                <span class="rm-cell-main">{{ staffName(item) }}</span>
                <span v-if="item.staff_member?.branches?.length" class="sf-sub sf-note">
                    {{ item.staff_member.branches.map((branch) => branch.name).join(', ') }}
                </span>
            </template>
            <template #item-reason="item"><div class="sf-note">{{ item.reason || '—' }}</div></template>
            <template #item-status="item">
                <StaffPill :status="item.status" />
                <div v-if="item.rejection_reason" class="sf-sub sf-note">{{ item.rejection_reason }}</div>
                <div v-else-if="item.status === 'approved' && item.approved_by?.full_name" class="sf-sub">{{ item.approved_by.full_name }}</div>
            </template>
            <template #item-actions="item">
                <div v-if="item.status === 'pending'" class="sf-row-actions">
                    <button type="button" class="btn btn-sm btn-primary" :disabled="busyId === item.id"
                        @click="approveRow(item)">{{ $t('mg_approve') }}</button>
                    <button type="button" class="sf-link-danger" :disabled="busyId === item.id"
                        @click="rejecting = { ...item }">{{ $t('mg_reject') }}</button>
                </div>
            </template>
        </StaffTable>

        <FormDialog v-if="rejecting" :title="$t('mg_reject_title', { name: staffName(rejecting) })" :fields="reasonField"
            :save="({ reason }) => reject(rejecting.id, reason)" :submit-label="$t('mg_reject')" danger
            @close="rejecting = null" @saved="onRejected">
            <p class="sf-hint">{{ describe(rejecting) }}</p>
        </FormDialog>
    </StaffPage>
</template>
