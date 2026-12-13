<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import LeaveRequestForm from '../../../components/staff/LeaveRequestForm.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { deleteLeave, getMyLeaves } from '../../../services/staffSelfService'
import { formatDay } from '../../../helpers/staffSelf'
import { hasPermission } from '../../../helpers/authHelper'
import { handleApiError } from '../../../helpers/handleApiError'
import { useToast } from '../../../helpers/useToast'

const { t, locale } = useI18n()
const { toast } = useToast()
const applying = ref(false)

const { data: leaves, loading, error, load } = useLoader(
    async () => (await getMyLeaves()).data.data ?? [], [])

const headers = computed(() => [
    { text: t('sf_leave_type'), value: 'leave_type' },
    { text: t('sf_dates'), value: 'start_date' },
    { text: t('days'), value: 'total_days' },
    { text: t('sf_reason'), value: 'reason' },
    { text: t('status'), value: 'status' },
    { text: '', value: 'actions' },
])

const onApplied = () => {
    applying.value = false
    toast(t('sf_leave_applied'))
    load()
}

const remove = async (leave) => {
    const { isConfirmed } = await Swal.fire({
        title: t('sf_delete_leave'),
        text: t('sf_delete_leave_confirm'),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: t('delete'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return
    try {
        await deleteLeave(leave.id)
        toast(t('sf_leave_deleted'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error')
    }
    load()
}
</script>

<template>
    <StaffPage :title="$t('sf_my_leaves')" :loading="loading" :failed="!!error" @retry="load">
        <template #toolbar>
            <div v-if="hasPermission('can_apply_leave')" class="sf-toolbar">
                <button type="button" class="btn btn-primary is-end" @click="applying = true">{{ $t('sf_apply_leave') }}</button>
            </div>
            <LeaveRequestForm v-if="applying" @close="applying = false" @applied="onApplied" />
        </template>

        <StaffTable :headers="headers" :items="leaves" :empty-message="$t('sf_no_leaves')">
            <template #item-leave_type="item">
                <span class="rm-cell-main">{{ item.leave_type?.name || '—' }}</span>
                <span v-if="item.duration_type" class="sf-sub">{{ $t(`sf_duration_${item.duration_type}`) }}</span>
            </template>
            <template #item-start_date="item">
                {{ formatDay(item.start_date, locale) }}
                <template v-if="item.end_date !== item.start_date"> – {{ formatDay(item.end_date, locale) }}</template>
            </template>
            <template #item-total_days="item">{{ Number(item.total_days) }}</template>
            <template #item-reason="item"><div class="sf-note">{{ item.reason || '—' }}</div></template>
            <template #item-status="item">
                <StaffPill :status="item.status" />
                <div v-if="item.rejection_reason" class="sf-sub sf-note">{{ item.rejection_reason }}</div>
            </template>
            <template #item-actions="item">
                <button v-if="item.status === 'pending'" type="button" class="sf-link-danger" @click="remove(item)">
                    {{ $t('delete') }}
                </button>
            </template>
        </StaffTable>
    </StaffPage>
</template>
