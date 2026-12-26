<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PhoneStep from '../components/signup/PhoneStep.vue'
import CodeStep from '../components/signup/CodeStep.vue'
import NewPasswordStep from '../components/auth/NewPasswordStep.vue'
import '../components/signup/signup.css'
import { login, sendPasswordOtp, verifyPasswordOtp, changePasswordByNumber } from '../services/authService'
import { handleApiError } from '../helpers/handleApiError'
import { useAuthStore } from '../stores/authStore'
import { useLanguageStore } from '../stores/languageStore'
import logo from '../assets/images/remaken_logo.png'
import shopImage from '../assets/images/login-bg.png'

const STEPS = ['phone', 'code', 'password']
const STORAGE_KEY = 'passwordReset'
const REDIRECT_DELAY = 2000 // time to read the success message
const RESEND_SECONDS = 30 // OtpGuard::RESEND_COOLDOWN_SECONDS on the API

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const languageStore = useLanguageStore()

/**
 * Kept for this tab only: phones often reload the page when the user comes
 * back from WhatsApp with the code.
 */
const emptyProgress = () => ({ mobileNumber: '', displayNumber: '', resendAt: 0 })
const readProgress = () => {
    try {
        return { ...emptyProgress(), ...JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}') }
    } catch {
        return emptyProgress()
    }
}
const progress = reactive(readProgress())
// Sync, so the last change is saved even when the page is left right after it.
watch(progress, (value) => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value)), { flush: 'sync' })

// The API asks for the verified code again with the new password. It can change
// the password on its own, so it is never stored.
const verifiedCode = ref('')

const loading = ref(false)
const resending = ref(false)
const error = ref('')
const done = ref(false)
const redirecting = ref(false)
let redirectTimer = null
onUnmounted(() => clearTimeout(redirectTimer))

// The step lives in the URL, so the phone's back button moves one screen back.
const step = computed(() => {
    const wanted = route.query.step
    if (wanted === 'password' && verifiedCode.value) return 'password'
    if (wanted === 'code' && progress.mobileNumber) return 'code'
    return 'phone'
})
const stepNumber = computed(() => STEPS.indexOf(step.value) + 1)

const go = (name, replace = false) =>
    router[replace ? 'replace' : 'push']({ path: '/forget-password', query: { step: name } })

const clearError = () => (error.value = '')
watch(step, clearError)

const readError = (err) => {
    const { status, data } = err.response || {}
    // Laravel's own throttle answers in English, without a translation key.
    if (status === 429 && data?.message === 'Too Many Attempts.') return t('forgot_too_many_attempts')
    return handleApiError(err, t)[0]
}

/** Returns whether the code was sent; if not, the error is on the screen. */
const requestCode = async () => {
    clearError()
    try {
        const { data } = await sendPasswordOtp(progress.mobileNumber)
        // The API answers 200 even when WhatsApp could not deliver the code.
        if (!data.otp_sent) {
            error.value = t('otp_send_failed')
            return false
        }
        progress.resendAt = Date.now() + RESEND_SECONDS * 1000
        return true
    } catch (err) {
        error.value = readError(err)
        return false
    }
}

const submitPhone = async ({ mobileNumber, displayNumber }) => {
    // The code just sent to this number still works: do not send another.
    if (mobileNumber === progress.mobileNumber && progress.resendAt > Date.now()) return go('code')

    verifiedCode.value = ''
    Object.assign(progress, { mobileNumber, displayNumber, resendAt: 0 })
    loading.value = true
    if (await requestCode()) await go('code')
    loading.value = false
}

const resendCode = async () => {
    resending.value = true
    await requestCode()
    resending.value = false
}

const verifyCode = async (code) => {
    clearError()
    loading.value = true
    try {
        await verifyPasswordOtp(progress.mobileNumber, code)
        verifiedCode.value = code
        progress.resendAt = 0 // a code can be verified only once
        await go('password', true)
    } catch (err) {
        error.value = readError(err)
    } finally {
        loading.value = false
    }
}

/**
 * Signs in with the new password and opens the dashboard. If that fails, the
 * success message stays with a button to the login screen.
 */
const signIn = async (mobileNumber, password) => {
    // The API ended every session of this account. One still saved here would
    // also make the login screen redirect to the dashboard.
    authStore.clearSession()
    redirecting.value = true
    try {
        const { data } = await login({ mobileNumber, password })
        authStore.startSession(data.data)
        const severalBusinesses = authStore.businesses.length > 1
        if (severalBusinesses) authStore.setCompany(null)
        redirectTimer = setTimeout(
            () => router.replace(severalBusinesses ? '/business-selection' : '/dashboard'), REDIRECT_DELAY)
    } catch {
        redirecting.value = false
    }
}

const submitPassword = async ({ password, confirmation }) => {
    clearError()
    loading.value = true
    const { mobileNumber } = progress
    try {
        await changePasswordByNumber({
            mobile_number: mobileNumber,
            code: verifiedCode.value,
            new_password: password,
            new_password_confirmation: confirmation,
        })
        done.value = true
        verifiedCode.value = ''
        Object.assign(progress, emptyProgress())
        sessionStorage.removeItem(STORAGE_KEY)
        signIn(mobileNumber, password)
    } catch (err) {
        // The verified code ran out: the number has to be verified again.
        if (err.response?.data?.message === 'invalid_security_code') {
            verifiedCode.value = ''
            await go('phone', true)
            error.value = t('forgot_code_expired')
        } else {
            error.value = readError(err)
        }
    } finally {
        loading.value = false
    }
}
</script>

<template>
    <div class="su-page">
        <main class="su-main">
            <header class="su-header">
                <img :src="logo" alt="Remaken" class="su-logo" />
                <div class="su-switch" role="group" :aria-label="$t('language')">
                    <button v-for="code in ['ms', 'en', 'zh']" :key="code" type="button"
                        :aria-pressed="languageStore.locale === code" @click="languageStore.setLanguage(code)">
                        {{ { ms: 'BM', en: 'EN', zh: '中文' }[code] }}
                    </button>
                </div>
            </header>

            <div class="su-content">
                <section v-if="done">
                    <h1 class="su-title" role="status">{{ $t('forgot_done_title') }}</h1>
                    <p v-if="redirecting" class="su-subtitle" role="status">
                        <span class="su-spinner d-inline-block align-middle me-2" aria-hidden="true"></span>
                        {{ $t('forgot_redirecting') }}
                    </p>
                    <p v-else class="su-subtitle">{{ $t('forgot_done_text') }}</p>
                    <RouterLink v-if="!redirecting" to="/login" replace class="su-button">{{ $t('sign_in') }}</RouterLink>
                </section>

                <template v-else>
                    <div class="su-progress" role="progressbar" aria-valuemin="1" :aria-valuemax="STEPS.length"
                        :aria-valuenow="stepNumber"
                        :aria-valuetext="$t('signup_step', { current: stepNumber, total: STEPS.length })">
                        <span v-for="n in STEPS.length" :key="n" :class="{ 'is-done': n <= stepNumber }"></span>
                    </div>

                    <PhoneStep v-if="step === 'phone'" :title="$t('forgot_password')"
                        :subtitle="$t('forgot_phone_subtitle')" hide-terms :initial-number="progress.mobileNumber"
                        :loading="loading" :server-error="error" @submit="submitPhone" @change="clearError" />

                    <CodeStep v-else-if="step === 'code'" :display-number="progress.displayNumber"
                        :resend-at="progress.resendAt" :loading="loading" :resending="resending" :error="error"
                        @verify="verifyCode" @resend="resendCode" @change-number="go('phone', true)"
                        @edit="clearError" />

                    <NewPasswordStep v-else :loading="loading" :server-error="error" @submit="submitPassword"
                        @change="clearError" />
                </template>
            </div>

            <footer v-if="!done" class="su-footer">
                {{ $t('forgot_remembered') }}
                <RouterLink to="/login" class="su-link">{{ $t('sign_in') }}</RouterLink>
            </footer>
        </main>

        <aside class="su-aside" :style="{ backgroundImage: `url(${shopImage})` }">
            <div class="su-aside-text">
                <p class="su-aside-title">{{ $t('login_aside_title') }}</p>
                <p>{{ $t('login_aside_text') }}</p>
            </div>
        </aside>
    </div>
</template>
