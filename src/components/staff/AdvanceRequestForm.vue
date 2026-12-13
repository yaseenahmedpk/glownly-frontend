<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import StaffDialog from './StaffDialog.vue'
import { useLoader } from './useLoader'
import { getMyAdvanceSettings, requestAdvance } from '../../services/staffSelfService'
import { handleApiError } from '../../helpers/handleApiError'
import { formatMoney } from '../../helpers/staffSelf'

const emit = defineEmits(['close', 'requested'])
const { t, locale } = useI18n()

const amount = ref('')
const reason = ref('')
const saving = ref(false)
const formError = ref('')

const { data, loading, error } = useLoader(async () => (await getMyAdvanceSettings()).data.data, null)
const settings = computed(() => data.value?.advance_settings ?? {})
// A shop that never opened its advance settings has no value here: allowed, as in the mobile app.
const enabled = computed(() => settings.value.is_enabled == null || Boolean(Number(settings.value.is_enabled)))

const limit = computed(() => {
    const { maximum_limit_type: type, maximum_amount: fixed, maximum_percentage: percentage } = settings.value
    if (type === 'percentage') {
        return percentage == null ? null : (Number(data.value.staff.salary_amount || 0) * Number(percentage)) / 100
    }
    return fixed == null ? null : Number(fixed)
})

const repayment = computed(() => settings.value.default_repayment_type || 'full')
const installment = computed(() => Number(settings.value.default_installment_amount) || null)
const repaymentText = computed(() => {
    const percentage = Number(settings.value.default_deduction_percentage)
    if (repayment.value === 'full') return t('sf_repay_full_hint')
    if (repayment.value === 'installment' && installment.value) {
        return t('sf_repay_installment_hint', { amount: formatMoney(installment.value, locale.value) })
    }
    if (repayment.value === 'percentage' && percentage) return t('sf_repay_percentage_hint', { percentage })
    return t('sf_repay_not_set')
})

watch([amount, reason], () => { formError.value = '' })

const submit = async () => {
    const value = Number(amount.value)
    if (!(value > 0)) {
        formError.value = t('sf_amount_invalid')
        return
    }
    if (limit.value !== null && value > limit.value) {
        formError.value = t('sf_amount_over_limit', { amount: formatMoney(limit.value, locale.value) })
        return
    }
    saving.value = true
    try {
        await requestAdvance({
            advance_amount: value,
            repayment_type: repayment.value,
            // An instalment can never be larger than the advance itself.
            installment_amount: repayment.value === 'installment' && installment.value
                ? Math.min(installment.value, value) : null,
            reason: reason.value.trim() || null,
        })
        emit('requested')
    } catch (err) {
        formError.value = handleApiError(err, t).join(' ')
    } finally {
        saving.value = false
    }
}
</script>

<template>
    <StaffDialog :title="$t('sf_request_advance')" @close="emit('close')">
        <p v-if="loading">{{ $t('loading') }}</p>
        <!-- The API answers with the reason, such as too few days employed. -->
        <p v-else-if="error" class="sf-error" role="alert">{{ handleApiError(error, t).join(' ') }}</p>
        <p v-else-if="!enabled" class="sf-hint">{{ $t('sf_advance_disabled') }}</p>
        <form v-else class="sf-form" novalidate @submit.prevent="submit">
            <div class="sf-field">
                <label for="sf-advance-amount">{{ $t('sf_amount') }} (RM)</label>
                <input id="sf-advance-amount" v-model="amount" type="number" inputmode="decimal" min="0.01" step="0.01"
                    class="sf-control" aria-describedby="sf-advance-limit" />
                <span v-if="limit !== null" id="sf-advance-limit" class="sf-sub mt-1">
                    {{ $t('sf_amount_limit', { amount: formatMoney(limit, locale) }) }}
                </span>
            </div>
            <div class="sf-field">
                <label for="sf-advance-reason">{{ $t('sf_reason_optional') }}</label>
                <textarea id="sf-advance-reason" v-model="reason" class="sf-control" rows="3" maxlength="1000"></textarea>
            </div>
            <p class="sf-hint"><strong>{{ $t('sf_repayment') }}:</strong> {{ repaymentText }}</p>
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="btn btn-light" @click="emit('close')">{{ $t('cancel') }}</button>
                <button type="submit" class="btn btn-primary" :disabled="saving">{{ $t('submit') }}</button>
            </div>
        </form>
    </StaffDialog>
</template>
