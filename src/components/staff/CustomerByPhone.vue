<script setup>
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BillServices from './BillServices.vue'
import { useBillAmount } from './useServiceCart'
import { findCustomerByPhone, savePendingVisit } from '../../services/staffSelfService'
import { handleApiError } from '../../helpers/handleApiError'
import { formatMoney } from '../../helpers/staffSelf'

/** Customers without a QR code: registered ones go on as if scanned, others get their visit saved to the number. */
const props = defineProps({
    branchId: { type: Number, default: null },
    /** The services of the visit (useServiceCart), already loaded for the branch. */
    cart: { type: Object, required: true },
})
const emit = defineEmits(['registered', 'saved'])
const { t, locale } = useI18n()

const countryCode = ref('+60')
const mobile = ref('')
const found = ref(null)
const { amount, adjustment } = useBillAmount(props.cart)
const picking = ref(false)
const busy = ref(false)
const formError = ref('')
// Sent with the visit, so that a repeated request is not saved twice.
let reference = ''

// Another number is another customer.
watch([countryCode, mobile], () => {
    found.value = null
    props.cart.clear()
    amount.value = ''
})
watch([countryCode, mobile, amount], () => { formError.value = '' })

const number = () => ({ country_code: countryCode.value.trim(), mobile_number: mobile.value.trim() })

const run = async (request) => {
    if (busy.value) return
    busy.value = true
    formError.value = ''
    try {
        await request()
    } catch (err) {
        const id = err.response?.data?.customer_id
        // Registered while the form was open.
        if (id) emit('registered', id)
        else formError.value = handleApiError(err, t).join(' ')
    } finally {
        busy.value = false
    }
}

const find = () => {
    if (!/^\+?\d{1,4}$/.test(countryCode.value.trim()) || mobile.value.replace(/\D/g, '').length < 6) {
        formError.value = t('mobile_number_invalid')
        return
    }
    run(async () => {
        const { data } = (await findCustomerByPhone(number())).data
        if (data.status === 'registered') {
            emit('registered', data.customer_id)
            return
        }
        found.value = data
        reference = crypto.randomUUID()
        await nextTick()
        picking.value = props.cart.options.length > 0 && props.cart.needsService
    })
}

const save = () => {
    if (props.cart.needsService) {
        formError.value = t('sv_required')
        picking.value = props.cart.options.length > 0
        return
    }
    if (!(Number(amount.value) > 0)) {
        formError.value = t('sf_amount_invalid')
        return
    }
    run(async () => {
        const { data } = (await savePendingVisit({
            ...number(), branch_id: props.branchId, amount: Number(amount.value), client_reference: reference,
            services: props.cart.payload,
        })).data
        emit('saved', t('mg_visit_saved', {
            amount: formatMoney(data.visit.final_amount, locale.value), points: data.visit.points_earned ?? 0,
        }))
    })
}
</script>

<template>
    <form class="sf-form" novalidate @submit.prevent="found ? save() : find()">
        <div class="sf-phone">
            <div class="sf-field">
                <label for="sf-code">{{ $t('mg_country_code') }}</label>
                <input id="sf-code" v-model="countryCode" type="tel" maxlength="5" class="sf-control" :disabled="busy" />
            </div>
            <div class="sf-field">
                <label for="sf-mobile">{{ $t('mobile_number') }}</label>
                <input id="sf-mobile" v-model="mobile" type="tel" maxlength="20" autocomplete="off" class="sf-control"
                    :disabled="busy" />
            </div>
        </div>
        <template v-if="found">
            <p class="sf-hint">
                {{ $t(found.status === 'pending' ? 'mg_phone_pending' : 'mg_phone_new') }}
            </p>
            <BillServices v-model:picking="picking" :cart="cart" :disabled="busy" />
            <div class="sf-field">
                <label for="sf-visit-amount">{{ $t('sf_bill_amount') }} (RM)</label>
                <input id="sf-visit-amount" v-model="amount" type="number" inputmode="decimal" min="0.01" step="0.01"
                    class="sf-control" />
                <span v-if="cart.total" class="sf-sub">{{ $t('sv_amount_filled') }}</span>
                <span v-if="adjustment" class="sf-sub">
                    {{ $t('sv_adjustment') }}: {{ adjustment < 0 ? '−' : '+' }} {{ formatMoney(Math.abs(adjustment), locale) }}
                </span>
            </div>
        </template>
        <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
        <div class="sf-form-actions">
            <button type="submit" class="btn btn-primary" :disabled="busy || (!!found && cart.status === 'loading')">
                {{ $t(found ? 'mg_save_visit' : 'mg_find_customer') }}
            </button>
        </div>
    </form>
</template>
