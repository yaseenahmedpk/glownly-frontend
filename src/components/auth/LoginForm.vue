<script setup>
import { computed, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import IntlTelInput from 'intl-tel-input/vue'
import 'intl-tel-input/styles'

const { t } = useI18n()

defineProps({
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['login', 'change'])

const form = reactive({ mobileNumber: '', password: '' })
const phoneRef = ref(null)
const passwordRef = ref(null)
const showPassword = ref(false)
const errors = reactive({ phone: '', password: '' })

const phoneInputProps = computed(() => ({
    id: 'login-phone',
    class: 'su-input',
    autocomplete: 'username',
    'aria-invalid': Boolean(errors.phone),
    'aria-describedby': 'login-phone-error',
}))

// Most shops are in Malaysia, so that is the fallback when the lookup is
// blocked or slow.
const geoIpLookup = (success) => {
    fetch('https://ipapi.co/json', { signal: AbortSignal.timeout(3000) })
        .then((res) => res.json())
        .then((data) => success(data.country_code || 'my'))
        .catch(() => success('my'))
}

const toE164 = () => {
    const raw = phoneRef.value?.input?.value || ''
    const digits = raw.replace(/\D/g, '')
    if (!digits) return ''
    if (raw.trim().startsWith('+')) return `+${digits}`

    const dialCode = phoneRef.value?.instance?.getSelectedCountryData()?.dialCode
    const national = digits.replace(/^0/, '')
    return dialCode && national ? `+${dialCode}${national}` : ''
}

const onChange = (field) => {
    errors[field] = ''
    emit('change')
}

const submit = () => {
    const mobileNumber = toE164()
    errors.phone = mobileNumber ? '' : t('login_phone_invalid')
    errors.password = form.password ? '' : t('login_password_required')

    if (errors.phone) {
        phoneRef.value?.input?.focus()
        return
    }
    if (errors.password) {
        passwordRef.value?.focus()
        return
    }
    emit('login', { ...form, mobileNumber })
}
</script>

<template>
    <form novalidate @submit.prevent="submit">
        <p v-if="serverError" class="su-alert" role="alert">{{ serverError }}</p>

        <div class="su-field">
            <label class="su-label" for="login-phone">{{ $t('mobile_number') }}</label>
            <IntlTelInput ref="phoneRef" v-model="form.mobileNumber" :input-props="phoneInputProps"
                initial-country="auto" :geo-ip-lookup="geoIpLookup"
                :country-order="['my', 'sg', 'id', 'bn']" :separate-dial-code="true"
                :load-utils="() => import('intl-tel-input/utils')" @input="onChange('phone')" />
            <p v-if="errors.phone" id="login-phone-error" class="su-help is-error">{{ errors.phone }}</p>
        </div>

        <div class="su-field">
            <div class="su-label-row">
                <label class="su-label" for="login-password">{{ $t('password') }}</label>
                <RouterLink to="/forget-password" class="su-link">{{ $t('forgot_password') }}</RouterLink>
            </div>
            <div class="su-password">
                <input id="login-password" ref="passwordRef" v-model="form.password" class="su-input"
                    :type="showPassword ? 'text' : 'password'" autocomplete="current-password"
                    :placeholder="$t('enter_password')" :aria-invalid="Boolean(errors.password)"
                    aria-describedby="login-password-error" @input="onChange('password')" />
                <button type="button" class="su-password-toggle" :aria-pressed="showPassword"
                    :aria-label="`${showPassword ? $t('signup_hide') : $t('signup_show')} ${$t('password')}`"
                    @click="showPassword = !showPassword">
                    {{ showPassword ? $t('signup_hide') : $t('signup_show') }}
                </button>
            </div>
            <p v-if="errors.password" id="login-password-error" class="su-help is-error">{{ errors.password }}</p>
        </div>

        <button type="submit" class="su-button" :disabled="loading">
            <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
            {{ loading ? $t('login_signing_in') : $t('sign_in') }}
        </button>
    </form>
</template>
