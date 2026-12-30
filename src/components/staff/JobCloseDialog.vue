<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BillServices from './BillServices.vue'
import QrScanner from './QrScanner.vue'
import StaffDialog from './StaffDialog.vue'
import { useBillAmount, useServiceCart } from './useServiceCart'
import { cancelJob, checkCoupon, completeJob, getJob, saveJobServices } from '../../services/staffSelfService'
import { hasPermission } from '../../helpers/authHelper'
import { handleApiError } from '../../helpers/handleApiError'
import { currentBusinessId, formatMoney, ownStaffMember } from '../../helpers/staffSelf'
import { readScanCode } from '../../helpers/scanCode'

const props = defineProps({
    /** { id, branch_id, customer_id, customerName } */
    job: { type: Object, required: true },
    /** The cart filled while the job was running; without it the services saved on the job are loaded. */
    cart: { type: Object, default: null },
})
const emit = defineEmits(['close', 'done'])
const { t, locale } = useI18n()

// The backend stores these keys with the job and the mobile apps translate them.
const CANCEL_REASONS = ['customer_request', 'staff_unavailable', 'business_closed', 'technical_issue', 'customer_late', 'other']
    .map((reason) => `staff_cancelled_the_job_because_${reason}`)
const TITLES = { bill: 'sf_complete_job', coupon: 'sf_scan_coupon', cancel: 'sf_cancel_job' }

// The coupon check on the API is only open to people with a staff record, so not to owners.
const canScanCoupon = hasPermission('can_scan_coupon_qr') && !!ownStaffMember()

const step = ref('bill') // bill | coupon | cancel
const coupon = ref(null)
const couponRemoved = ref(false)
const picking = ref(false)
const reason = ref('')
const busy = ref(false)
const formError = ref('')

const services = props.cart ?? useServiceCart()
const { amount, adjustment } = useBillAmount(services)
if (!props.cart) {
    services.startSaving((items) => saveJobServices(props.job.id, items))
    services.load({
        businessId: props.job.business_id ?? currentBusinessId(),
        branchId: props.job.branch_id,
        loadSaved: async () => (await getJob(props.job.id)).data.data.services ?? [],
    }).then(() => {
        // Choosing the services is the first thing to do here.
        if (step.value === 'bill' && !amount.value && !busy.value && services.options.length && services.needsService) picking.value = true
    })
}

const bill = computed(() => Number(amount.value) || 0)
const total = computed(() => coupon.value?.total ?? bill.value)

watch([amount, reason, step], () => { formError.value = '' })
// The discount was worked out for one bill amount.
watch(amount, () => {
    if (!coupon.value) return
    coupon.value = null
    couponRemoved.value = true
})

const scanCoupon = () => {
    if (!(bill.value > 0)) {
        formError.value = t('sf_bill_first')
        return
    }
    step.value = 'coupon'
}

const applyCoupon = async (raw) => {
    if (busy.value) return
    busy.value = true
    formError.value = ''
    try {
        const token = readScanCode(raw, ['token', 'coupon_token', 'qr_token', 'code'])
        const { data } = (await checkCoupon({ token, branch_id: props.job.branch_id, original_amount: bill.value })).data
        // The scan was left while the coupon was being checked.
        if (step.value !== 'coupon') return
        // The API prices any valid coupon, also one that belongs to somebody else.
        if (Number(data.customer?.id) !== Number(props.job.customer_id)) {
            formError.value = t('coupon_does_not_belong_to_the_customer')
            return
        }
        coupon.value = {
            id: data.coupon.id,
            title: data.coupon.title,
            discount: Number(data.discount),
            total: Number(data.final_amount),
        }
        couponRemoved.value = false
        step.value = 'bill'
    } catch (err) {
        // 422: the code is not one of our coupons.
        formError.value = err.response?.status === 422 ? t('coupon_not_found') : handleApiError(err, t).join(' ')
    } finally {
        busy.value = false
    }
}

const send = async (request, message) => {
    if (busy.value) return
    busy.value = true
    formError.value = ''
    try {
        await services.pause()
        await request()
        services.stopSaving()
        emit('done', message)
    } catch (err) {
        services.flush()
        formError.value = handleApiError(err, t).join(' ')
    } finally {
        busy.value = false
    }
}

const complete = () => {
    if (services.needsService) {
        formError.value = t('sv_required')
        picking.value = services.options.length > 0
        return
    }
    if (!(bill.value > 0)) {
        formError.value = t('sf_amount_invalid')
        return
    }
    send(() => completeJob({
        customer_visit_id: props.job.id,
        subtotal: bill.value,
        discount_amount: coupon.value?.discount ?? 0,
        final_amount: total.value,
        coupon_id: coupon.value?.id ?? null,
        services: services.payload,
    }), t('sf_job_completed'))
}

const cancel = () => {
    if (!reason.value) {
        formError.value = t('sf_cancel_reason_required')
        return
    }
    send(() => cancelJob(props.job.id, reason.value), t('sf_job_cancelled'))
}
</script>

<template>
    <StaffDialog :title="$t(TITLES[step])" @close="emit('close')">
        <p class="sf-dialog-who">{{ job.customerName }} · {{ $t('sf_job_number', { id: job.id }) }}</p>

        <div v-if="step === 'coupon'" class="sf-form">
            <QrScanner :hint="$t('sf_scan_coupon_hint')" @scan="applyCoupon" />
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="btn btn-light" @click="step = 'bill'">{{ $t('sf_back') }}</button>
            </div>
        </div>

        <form v-else-if="step === 'cancel'" class="sf-form" novalidate @submit.prevent="cancel">
            <p class="sf-hint">{{ $t('sf_cancel_job_hint') }}</p>
            <div class="sf-field">
                <label for="sf-cancel-reason">{{ $t('sf_reason') }}</label>
                <select id="sf-cancel-reason" v-model="reason" class="sf-control">
                    <option value="" disabled>{{ $t('sf_choose_reason') }}</option>
                    <option v-for="key in CANCEL_REASONS" :key="key" :value="key">{{ $t(key) }}</option>
                </select>
            </div>
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="btn btn-light" @click="step = 'bill'">{{ $t('sf_back') }}</button>
                <button type="submit" class="btn btn-danger" :disabled="busy">{{ $t('sf_cancel_job') }}</button>
            </div>
        </form>

        <form v-else class="sf-form" novalidate @submit.prevent="complete">
            <BillServices v-model:picking="picking" :cart="services" :disabled="busy" />
            <div class="sf-field">
                <label for="sf-bill">{{ $t('sf_bill_amount') }} (RM)</label>
                <!-- The discount was worked out for this bill: remove the coupon to change it. -->
                <input id="sf-bill" v-model="amount" type="number" inputmode="decimal" min="0.01" step="0.01"
                    class="sf-control" :disabled="!!coupon" />
                <span v-if="services.total && !coupon" class="sf-sub">{{ $t('sv_amount_filled') }}</span>
            </div>
            <p v-if="couponRemoved" class="sf-error" role="alert">{{ $t('sv_coupon_removed') }}</p>
            <template v-if="canScanCoupon">
                <div v-if="coupon" class="sf-hint sf-coupon">
                    <span>{{ $t('sf_coupon_applied', { title: coupon.title }) }}</span>
                    <button type="button" class="sf-link-danger" @click="coupon = null">{{ $t('sf_remove_coupon') }}</button>
                </div>
                <button v-else type="button" class="btn btn-outline-primary" @click="scanCoupon">
                    {{ $t('sf_scan_coupon') }}
                </button>
            </template>
            <dl class="sf-rows">
                <div v-if="adjustment">
                    <dt>{{ $t('sv_adjustment') }}</dt>
                    <dd>{{ adjustment < 0 ? '−' : '+' }} {{ formatMoney(Math.abs(adjustment), locale) }}</dd>
                </div>
                <div v-if="coupon">
                    <dt>{{ $t('sf_discount') }}</dt>
                    <dd>− {{ formatMoney(coupon.discount, locale) }}</dd>
                </div>
                <div class="is-total">
                    <dt>{{ $t('sf_total_to_pay') }}</dt>
                    <dd>{{ formatMoney(total, locale) }}</dd>
                </div>
            </dl>
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="sf-link-danger mr-auto" :disabled="busy" @click="step = 'cancel'">
                    {{ $t('sf_cancel_job') }}
                </button>
                <button type="submit" class="btn btn-primary" :disabled="busy || services.status === 'loading'">{{ $t('sf_complete_job') }}</button>
            </div>
        </form>
    </StaffDialog>
</template>
