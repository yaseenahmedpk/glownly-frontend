<script setup>
import { computed, nextTick, ref } from 'vue'
import IntlTelInput from 'intl-tel-input/vue'
import 'intl-tel-input/styles'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
    /** Defaults to the signup texts. */
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    hideTerms: Boolean,
    initialNumber: { type: String, default: '' },
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit', 'change'])

const phoneRef = ref(null)
const dialogRef = ref(null)
const number = ref(props.initialNumber)
const invalid = ref(false)
const displayNumber = ref('')
const countryIso2 = ref('')

const error = computed(() => (invalid.value ? t('signup_phone_invalid') : props.serverError))

const inputProps = computed(() => ({
    id: 'signup-phone',
    class: 'su-input',
    autocomplete: 'tel',
    'aria-invalid': Boolean(error.value),
    'aria-describedby': 'signup-phone-help',
}))

// Most shops are in Malaysia, so that is the fallback when the lookup is
// blocked or slow.
const geoIpLookup = (success) => {
    fetch('https://ipapi.co/json', { signal: AbortSignal.timeout(3000) })
        .then((res) => res.json())
        .then((data) => success(data.country_code || 'my'))
        .catch(() => success('my'))
}

const onInput = () => {
    invalid.value = false
    emit('change')
}

const askConfirmation = async () => {
    const iti = phoneRef.value?.instance
    const e164 = iti?.getNumber() || ''

    if (!iti?.isValidNumber() || !/^\+[1-9]\d{7,14}$/.test(e164)) {
        invalid.value = true
        phoneRef.value?.input?.focus()
        return
    }

    invalid.value = false
    number.value = e164
    countryIso2.value = iti.getSelectedCountryData()?.iso2 || ''
    displayNumber.value = iti.getNumber(1) || e164 // 1 = INTERNATIONAL
    await nextTick()
    dialogRef.value.showModal()
}

const edit = () => {
    dialogRef.value.close()
    phoneRef.value?.input?.focus()
}

const confirm = () => {
    dialogRef.value.close()
    emit('submit', { mobileNumber: number.value, displayNumber: displayNumber.value, countryIso2: countryIso2.value })
}
</script>

<template>
    <section>
        <h1 class="su-title">{{ title || $t('signup_phone_title') }}</h1>
        <p class="su-subtitle">{{ subtitle || $t('signup_phone_subtitle') }}</p>

        <form novalidate @submit.prevent="askConfirmation">
            <label class="su-label" for="signup-phone">{{ $t('signup_phone_label') }}</label>
            <IntlTelInput ref="phoneRef" v-model="number" :input-props="inputProps" :disabled="loading"
                initial-country="auto" :geo-ip-lookup="geoIpLookup" :country-order="['my', 'sg', 'id', 'bn']"
                :separate-dial-code="true" :strict-mode="true" :load-utils="() => import('intl-tel-input/utils')"
                @input="onInput" />

            <p id="signup-phone-help" class="su-help" :class="{ 'is-error': error }" :role="error ? 'alert' : null">
                {{ error || $t('signup_phone_help') }}
            </p>

            <button type="submit" class="su-button" :disabled="loading">
                <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                {{ loading ? $t('signup_sending_code') : $t('continue') }}
            </button>
        </form>

        <p v-if="!hideTerms" class="su-fineprint">{{ $t('signup_terms') }}</p>

        <dialog ref="dialogRef" class="su-dialog" aria-labelledby="signup-confirm-title">
            <h2 id="signup-confirm-title">{{ $t('signup_confirm_title') }}</h2>
            <p class="su-dialog-number">{{ displayNumber }}</p>
            <p>{{ $t('signup_confirm_text') }}</p>
            <div class="su-dialog-actions">
                <button type="button" class="su-button is-secondary" @click="edit">{{ $t('signup_edit') }}</button>
                <button type="button" class="su-button" autofocus @click="confirm">{{ $t('signup_send_code') }}</button>
            </div>
        </dialog>
    </section>
</template>
