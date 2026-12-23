<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import LanguageStep from '../components/signup/LanguageStep.vue'
import PhoneStep from '../components/signup/PhoneStep.vue'
import CodeStep from '../components/signup/CodeStep.vue'
import BusinessStep from '../components/signup/BusinessStep.vue'
import BlockedNotice from '../components/signup/BlockedNotice.vue'
import '../components/signup/signup.css'
import { sendSignupOtp, verifySignupOtp, completeSignup } from '../services/businessSignupService'
import { handleApiError } from '../helpers/handleApiError'
import { useAuthStore } from '../stores/authStore'
import { useLanguageStore } from '../stores/languageStore'
import logo from '../assets/images/remaken_logo.png'
import shopImage from '../assets/images/login-bg.png'

const STEPS = ['language', 'phone', 'code', 'business']
const STORAGE_KEY = 'businessSignup'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const languageStore = useLanguageStore()

/**
 * Kept for this tab only: phones often reload the page when the owner comes
 * back from WhatsApp with the code. Names and passwords are never stored.
 */
const emptyProgress = () => ({
    mobileNumber: '',
    displayNumber: '',
    countryIso2: '',
    resendAt: 0,
    token: '',
    tokenExpiresAt: 0,
    account: '',
})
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

const loading = ref(false)
const resending = ref(false)
const error = ref('')
const blocked = ref('')
const canSignIn = ref(false)

const hasToken = () => Boolean(progress.token) && progress.tokenExpiresAt > Date.now()

// The step lives in the URL, so the phone's back button moves one screen back
// instead of leaving the signup.
const step = computed(() => {
    const wanted = route.query.step
    if (wanted === 'business') return hasToken() ? 'business' : 'phone'
    if (wanted === 'code') return progress.mobileNumber ? 'code' : 'phone'
    return wanted === 'phone' ? 'phone' : 'language'
})
const stepNumber = computed(() => STEPS.indexOf(step.value) + 1)

const go = (name, replace = false) =>
    router[replace ? 'replace' : 'push']({ path: '/signup', query: { step: name } })

const clearMessages = () => {
    error.value = ''
    blocked.value = ''
    canSignIn.value = false
}
watch(step, clearMessages)

onMounted(() => {
    // Returning to /signup after the number was verified: continue there.
    if (!route.query.step && hasToken()) go('business', true)
})

// Highlight the browser's language until the visitor has chosen one.
const suggestedLanguage = computed(() => {
    if (localStorage.getItem('lang')) return languageStore.locale
    return navigator.language?.toLowerCase().startsWith('ms') ? 'ms' : languageStore.locale
})

const selectLanguage = (code) => {
    languageStore.setLanguage(code)
    go('phone')
}

const readError = (err) => {
    // Laravel's own throttle answers in English, without a translation key.
    if (err.response?.status === 429 && err.response.data?.message === 'Too Many Attempts.') {
        return t('too_many_otp_requests')
    }
    return handleApiError(err, t)[0]
}

/** 409: this number cannot open a new shop, so the screen says why. */
const showError = (err) => {
    if (err.response?.status === 409) {
        blocked.value = readError(err)
        canSignIn.value = err.response.data?.message === 'business_signup_already_registered'
    } else {
        error.value = readError(err)
    }
}

const requestCode = async () => {
    const { data } = await sendSignupOtp(progress.mobileNumber)
    progress.resendAt = Date.now() + data.resend_in * 1000
}

const submitPhone = async ({ mobileNumber, displayNumber, countryIso2 }) => {
    clearMessages()
    const sameNumber = mobileNumber === progress.mobileNumber

    if (sameNumber && hasToken()) return go('business')
    // The code just sent to this number still works: do not send another.
    if (sameNumber && progress.resendAt > Date.now()) return go('code')

    Object.assign(progress, emptyProgress(), { mobileNumber, displayNumber, countryIso2 })
    loading.value = true
    try {
        await requestCode()
        go('code')
    } catch (err) {
        showError(err)
    } finally {
        loading.value = false
    }
}

const resendCode = async () => {
    clearMessages()
    resending.value = true
    try {
        await requestCode()
    } catch (err) {
        showError(err)
    } finally {
        resending.value = false
    }
}

const verifyCode = async (code) => {
    clearMessages()
    loading.value = true
    try {
        const { data } = await verifySignupOtp(progress.mobileNumber, code)
        progress.token = data.signup_token
        progress.tokenExpiresAt = Date.now() + data.expires_in * 1000
        progress.account = data.account
        go('business', true)
    } catch (err) {
        showError(err)
    } finally {
        loading.value = false
    }
}

const changeNumber = () => {
    clearMessages()
    go('phone', true)
}

const useAnotherNumber = () => {
    Object.assign(progress, emptyProgress())
    changeNumber()
}

const submitBusiness = async (form) => {
    clearMessages()
    loading.value = true
    try {
        const { data } = await completeSignup({
            ...form,
            signup_token: progress.token,
            language_code: languageStore.locale,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            country_iso2: progress.countryIso2 || null,
        })
        authStore.startSession(data.data)
        await router.replace('/dashboard')
        sessionStorage.removeItem(STORAGE_KEY)
    } catch (err) {
        // The proof of the number ran out: it has to be verified again.
        if (err.response?.status === 410) {
            progress.token = ''
            await go('phone', true)
        }
        showError(err)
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
                <div v-if="step !== 'language'" class="su-switch" role="group" :aria-label="$t('language')">
                    <button v-for="code in ['ms', 'en', 'zh']" :key="code" type="button"
                        :aria-pressed="languageStore.locale === code" @click="languageStore.setLanguage(code)">
                        {{ { ms: 'BM', en: 'EN', zh: '中文' }[code] }}
                    </button>
                </div>
            </header>

            <div class="su-content">
                <div class="su-progress" role="progressbar" aria-valuemin="1" :aria-valuemax="STEPS.length"
                    :aria-valuenow="stepNumber"
                    :aria-valuetext="$t('signup_step', { current: stepNumber, total: STEPS.length })">
                    <span v-for="n in STEPS.length" :key="n" :class="{ 'is-done': n <= stepNumber }"></span>
                </div>

                <BlockedNotice v-if="blocked" :message="blocked" :can-sign-in="canSignIn"
                    @change-number="useAnotherNumber" />

                <LanguageStep v-else-if="step === 'language'" :current="suggestedLanguage" @select="selectLanguage" />

                <PhoneStep v-else-if="step === 'phone'" :initial-number="progress.mobileNumber" :loading="loading"
                    :server-error="error" @submit="submitPhone" @change="clearMessages" />

                <CodeStep v-else-if="step === 'code'" :display-number="progress.displayNumber"
                    :resend-at="progress.resendAt" :loading="loading" :resending="resending" :error="error"
                    @verify="verifyCode" @resend="resendCode" @change-number="changeNumber" @edit="clearMessages" />

                <BusinessStep v-else :existing-account="progress.account === 'existing'" :loading="loading"
                    :server-error="error" @submit="submitBusiness" />
            </div>

            <footer class="su-footer">
                {{ $t('already_have_an_account') }}
                <RouterLink to="/login" class="su-link">{{ $t('sign_in') }}</RouterLink>
            </footer>
        </main>

        <aside class="su-aside" :style="{ backgroundImage: `url(${shopImage})` }">
            <div class="su-aside-text">
                <p class="su-aside-title">{{ $t('signup_aside_title') }}</p>
                <p>{{ $t('signup_aside_text') }}</p>
            </div>
        </aside>
    </div>
</template>
