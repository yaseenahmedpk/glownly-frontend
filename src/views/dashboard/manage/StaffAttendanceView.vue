<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import FormDialog from '../../../components/manage/FormDialog.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { closeAttendance, getStaffAttendanceDay, updateStaffAttendance } from '../../../services/managementService'
import { getMyBranches } from '../../../services/staffSelfService'
import { hasPermission } from '../../../helpers/authHelper'
import { handleApiError } from '../../../helpers/handleApiError'
import { useToast } from '../../../helpers/useToast'
import { formatClock, formatDay, toIsoDay } from '../../../helpers/staffSelf'

const STATUSES = ['present', 'late', 'half_day', 'absent', 'leave']

const { t, locale } = useI18n()
const { toast } = useToast()
const today = toIsoDay(new Date())
const date = ref(today)
const filters = reactive({ branch_id: '', status: '' })
const editing = ref(null)

const { data: branches } = useLoader(getMyBranches, [])
const { data: records, loading, error, load } = useLoader(
    async () => (await getStaffAttendanceDay(date.value, filters)).data.data.records ?? [], [])
watch([date, filters], () => { if (date.value) load() })

const canEdit = hasPermission('can_edit_staff_attendance')
const headers = computed(() => [
    { text: t('staff'), value: 'staff_full_name' },
    { text: t('branch'), value: 'branch_name' },
    { text: t('sf_shift'), value: 'shift' },
    { text: t('check_in'), value: 'check_in_time' },
    { text: t('check_out'), value: 'check_out_time' },
    { text: t('status'), value: 'status' },
    ...(canEdit ? [{ text: '', value: 'actions' }] : []),
])

const editFields = computed(() => [
    { key: 'check_in_time', label: t('check_in'), type: 'time' },
    { key: 'check_out_time', label: t('check_out'), type: 'time' },
    {
        key: 'status', label: t('status'), type: 'select',
        options: STATUSES.map((value) => ({ value, label: t(`attendance_status_${value}`) })),
    },
])
const editValues = computed(() => ({
    check_in_time: editing.value?.check_in_time?.slice(0, 5),
    check_out_time: editing.value?.check_out_time?.slice(0, 5),
    status: editing.value?.status,
}))
const saveEdit = (payload) => updateStaffAttendance(editing.value.staff_member_id, {
    ...payload, attendance_date: editing.value.attendance_date,
})
const onEdited = () => {
    editing.value = null
    toast(t('mg_attendance_saved'))
    load()
}

const closeDay = async () => {
    const closing = branches.value.filter((branch) => !filters.branch_id || branch.id === filters.branch_id)
    const { isConfirmed } = await Swal.fire({
        title: t('mg_close_attendance'),
        text: t('mg_close_attendance_confirm', { branches: closing.map((branch) => branch.name).join(', ') }),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: t('mg_close_attendance_yes'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return
    try {
        await closeAttendance(closing.map((branch) => branch.id))
        toast(t('mg_attendance_closed'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error', 5000)
    }
    load()
}
</script>

<template>
    <StaffPage :title="$t('mg_staff_attendance')" :subtitle="formatDay(date, locale, { dateStyle: 'full' })"
        :loading="loading && !records.length" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <div class="sf-field">
                    <label for="att-date">{{ $t('sf_date') }}</label>
                    <input id="att-date" v-model="date" type="date" :max="today" class="sf-control" />
                </div>
                <div v-if="branches.length > 1" class="sf-field">
                    <label for="att-branch">{{ $t('branch') }}</label>
                    <select id="att-branch" v-model="filters.branch_id" class="sf-control">
                        <option value="">{{ $t('all_branches') }}</option>
                        <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
                    </select>
                </div>
                <div class="sf-field">
                    <label for="att-status">{{ $t('status') }}</label>
                    <select id="att-status" v-model="filters.status" class="sf-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="status in STATUSES" :key="status" :value="status">{{ $t(`attendance_status_${status}`) }}</option>
                    </select>
                </div>
                <button v-if="date === today && branches.length && hasPermission('can_close_staff_attendance')"
                    type="button" class="btn btn-outline-primary is-end" @click="closeDay">
                    {{ $t('mg_close_attendance') }}
                </button>
            </div>
        </template>

        <StaffTable :headers="headers" :items="records" :empty-message="$t('mg_no_staff_attendance')">
            <template #item-staff_full_name="item">
                <span class="rm-cell-main">{{ item.staff_full_name || item.staff_display_name || '—' }}</span>
            </template>
            <template #item-branch_name="item">{{ item.branch_name || '—' }}</template>
            <template #item-shift="item">
                <template v-if="Number(item.schedule_is_off_day)">{{ $t('sf_off_day') }}</template>
                <template v-else-if="item.schedule_start_time">
                    {{ formatClock(item.schedule_start_time, locale) }} – {{ formatClock(item.schedule_end_time, locale) }}
                </template>
                <template v-else>—</template>
            </template>
            <template #item-check_in_time="item">{{ formatClock(item.check_in_time, locale) }}</template>
            <template #item-check_out_time="item">{{ formatClock(item.check_out_time, locale) }}</template>
            <template #item-status="item"><StaffPill :status="item.status" /></template>
            <template #item-actions="item">
                <button v-if="item.staff_full_name" type="button" class="btn btn-sm btn-outline-primary"
                    @click="editing = { ...item }">{{ $t('edit') }}</button>
            </template>
        </StaffTable>

        <FormDialog v-if="editing" :title="editing.staff_full_name" :fields="editFields" :values="editValues"
            :save="saveEdit" @close="editing = null" @saved="onEdited" />
    </StaffPage>
</template>
