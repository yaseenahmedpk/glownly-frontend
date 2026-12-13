<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StaffDialog from './StaffDialog.vue'
import { useLoader } from './useLoader'
import { applyLeave, getLeaveBalance, getLeaveTypes } from '../../services/staffSelfService'
import { handleApiError } from '../../helpers/handleApiError'
import { toIsoDay } from '../../helpers/staffSelf'

const emit = defineEmits(['close', 'applied'])
const { t } = useI18n()

const today = toIsoDay(new Date())
const form = reactive({ leave_type_id: '', start_date: '', end_date: '', duration_type: 'full_day', reason: '' })
const balance = ref(null)
const saving = ref(false)
const formError = ref('')

const { data: types, loading, error } = useLoader(
    async () => ((await getLeaveTypes()).data.leave_types ?? []).filter((type) => Number(type.status)), [])

const type = computed(() => types.value.find((item) => item.id === form.leave_type_id))
const durations = computed(() => (Number(type.value?.allow_half_day)
    ? ['full_day', 'half_day_morning', 'half_day_evening'] : ['full_day']))

// Counted the way the API does: a half day takes half a day off the total.
const totalDays = computed(() => {
    if (!form.start_date || !form.end_date || form.end_date < form.start_date) return 0
    const days = Math.round((Date.parse(form.end_date) - Date.parse(form.start_date)) / 86400000) + 1
    return form.duration_type === 'full_day' ? days : days - 0.5
})

// The allowance belongs to the year the leave starts in.
const year = computed(() => Number((form.start_date || today).slice(0, 4)))
let balanceRequest = 0
watch([() => form.leave_type_id, year], async ([typeId]) => {
    const request = ++balanceRequest
    balance.value = null
    if (!typeId) return
    try {
        const { data } = await getLeaveBalance(typeId, year.value)
        if (request === balanceRequest) balance.value = data.data
    } catch {
        // Only a hint: the API checks the balance again on submit.
    }
})
watch(durations, (allowed) => {
    if (!allowed.includes(form.duration_type)) form.duration_type = 'full_day'
})
watch(() => form.start_date, (start) => {
    if (start && (!form.end_date || form.end_date < start)) form.end_date = start
})
watch(form, () => { formError.value = '' })

const submit = async () => {
    if (balance.value && totalDays.value > Number(balance.value.remaining_days)) {
        formError.value = Number(balance.value.allocated_days)
            ? t('sf_leave_over_balance', { days: totalDays.value, left: Number(balance.value.remaining_days) })
            : t('no_leave_policy_found')
        return
    }
    saving.value = true
    try {
        await applyLeave({ ...form, reason: form.reason.trim() || null })
        emit('applied')
    } catch (err) {
        formError.value = handleApiError(err, t).join(' ')
    } finally {
        saving.value = false
    }
}
</script>

<template>
    <StaffDialog :title="$t('sf_apply_leave')" @close="emit('close')">
        <p v-if="error" class="sf-error" role="alert">{{ $t('sf_load_failed') }}</p>
        <p v-else-if="!loading && !types.length" class="sf-hint">{{ $t('sf_no_leave_types') }}</p>
        <form v-else class="sf-form" @submit.prevent="submit">
            <div class="sf-field">
                <label for="sf-leave-type">{{ $t('sf_leave_type') }}</label>
                <select id="sf-leave-type" v-model="form.leave_type_id" class="sf-control" required :disabled="loading">
                    <option value="" disabled>{{ $t(loading ? 'loading' : 'sf_choose_leave_type') }}</option>
                    <option v-for="item in types" :key="item.id" :value="item.id">
                        {{ item.name }} ({{ $t(Number(item.is_paid) ? 'sf_paid' : 'sf_unpaid') }})
                    </option>
                </select>
            </div>
            <p v-if="balance" class="sf-hint">
                {{ Number(balance.allocated_days)
                    ? $t('sf_leave_balance', {
                        left: Number(balance.remaining_days), total: Number(balance.allocated_days), year,
                    })
                    : $t('no_leave_policy_found') }}
            </p>
            <div class="sf-form-row">
                <div class="sf-field">
                    <label for="sf-leave-start">{{ $t('start_date') }}</label>
                    <input id="sf-leave-start" v-model="form.start_date" type="date" class="sf-control" :min="today"
                        required />
                </div>
                <div class="sf-field">
                    <label for="sf-leave-end">{{ $t('end_date') }}</label>
                    <input id="sf-leave-end" v-model="form.end_date" type="date" class="sf-control"
                        :min="form.start_date || today" required />
                </div>
            </div>
            <div v-if="durations.length > 1" class="sf-field">
                <label for="sf-leave-duration">{{ $t('sf_duration') }}</label>
                <select id="sf-leave-duration" v-model="form.duration_type" class="sf-control">
                    <option v-for="duration in durations" :key="duration" :value="duration">
                        {{ $t(`sf_duration_${duration}`) }}
                    </option>
                </select>
            </div>
            <div class="sf-field">
                <label for="sf-leave-reason">{{ $t('sf_reason_optional') }}</label>
                <textarea id="sf-leave-reason" v-model="form.reason" class="sf-control" rows="3" maxlength="1000"></textarea>
            </div>
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="btn btn-light" @click="emit('close')">{{ $t('cancel') }}</button>
                <button type="submit" class="btn btn-primary" :disabled="saving">
                    {{ totalDays ? $t('sf_apply_days', { days: totalDays }) : $t('sf_apply_leave') }}
                </button>
            </div>
        </form>
    </StaffDialog>
</template>
