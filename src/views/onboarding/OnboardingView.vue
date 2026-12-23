<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ProfileStep from '../../components/onboarding/ProfileStep.vue'
import BranchStep from '../../components/onboarding/BranchStep.vue'
import ServicesStep from '../../components/onboarding/ServicesStep.vue'
import '../../components/signup/signup.css'
import '../../components/onboarding/onboarding.css'
import {
    saveOnboardingProfile,
    saveOnboardingBranch,
    saveOnboardingServices,
} from '../../services/businessOnboardingService'
import { handleApiError } from '../../helpers/handleApiError'
import { useAuthStore } from '../../stores/authStore'
import { useLanguageStore } from '../../stores/languageStore'
import { useOnboardingStore } from '../../stores/onboardingStore'
import logo from '../../assets/images/remaken_logo.png'

const TOTAL = 3
const supportNumber = (import.meta.env.VITE_SUPPORT_WHATSAPP || '').replace(/\D/g, '')

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const languageStore = useLanguageStore()
const onboarding = useOnboardingStore()

const loading = ref(false)
const leaving = ref(false)
const error = ref('')
const contentRef = ref(null)

const setup = computed(() => onboarding.setup)

// In the URL, so the phone's back button goes one step back. Steps that are
// not open yet fall back to the first unfinished one.
const step = computed(() => {
    const reached = setup.value?.current_step || 1
    const wanted = Number(route.query.step)
    return Number.isInteger(wanted) && wanted >= 1 && wanted <= reached ? wanted : reached
})

watch(step, async () => {
    error.value = ''
    await nextTick()
    window.scrollTo(0, 0)
    contentRef.value?.focus({ preventScroll: true })
})

// Another business type offers other services, so that step starts again.
const starterKey = computed(() =>
    (setup.value?.starter_services || []).map((service) => service.key).join())

const goTo = (number) => router.push({ path: '/onboarding', query: { step: number } })

const showError = async (err) => {
    if (err.response?.status === 409) {
        // Finished or changed in another tab: continue from the real state.
        try {
            await onboarding.load()
            if (!onboarding.required) return router.replace('/dashboard')
        } catch {
            // The message below still explains what happened.
        }
    }
    error.value = err.response?.status === 429 ? t('onboarding_too_fast') : handleApiError(err, t)[0]
}

const save = async (request, next) => {
    if (loading.value) return
    error.value = ''
    loading.value = true
    try {
        const { data } = await request()
        await next(data.data)
    } catch (err) {
        await showError(err)
    } finally {
        loading.value = false
    }
}

const submitProfile = (form) => save(
    () => saveOnboardingProfile(authStore.company.id, form),
    (status) => {
        const { account_type, service_type } = form
        authStore.setCompany({ ...authStore.company, account_type, service_type })
        onboarding.apply(status)
        return goTo(2)
    },
)
const submitBranch = (form) => save(
    () => saveOnboardingBranch(authStore.company.id, form),
    (status) => {
        onboarding.apply(status)
        return goTo(3)
    },
)
const submitServices = (services) => save(
    () => saveOnboardingServices(authStore.company.id, services),
    (status) => {
        onboarding.apply(status)
        return router.replace('/dashboard')
    },
)

const logout = async () => {
    leaving.value = true
    await authStore.logout()
}
</script>

<template>
    <div class="su-page ob-page">
        <main class="su-main">
            <header class="su-header">
                <img :src="logo" alt="Remaken" class="su-logo" />
                <div class="ob-actions">
                    <div class="su-switch" role="group" :aria-label="$t('language')">
                        <button v-for="code in ['ms', 'en', 'zh']" :key="code" type="button"
                            :aria-pressed="languageStore.locale === code" @click="languageStore.setLanguage(code)">
                            {{ { ms: 'BM', en: 'EN', zh: '中文' }[code] }}
                        </button>
                    </div>
                    <button type="button" class="su-link" :disabled="leaving" @click="logout">
                        {{ $t('logout') }}
                    </button>
                </div>
            </header>

            <div v-if="setup" ref="contentRef" class="su-content" tabindex="-1">
                <p class="ob-step">{{ $t('signup_step', { current: step, total: TOTAL }) }}</p>
                <div class="su-progress" role="progressbar" aria-valuemin="1" :aria-valuemax="TOTAL"
                    :aria-valuenow="step" :aria-valuetext="$t('signup_step', { current: step, total: TOTAL })">
                    <span v-for="n in TOTAL" :key="n" :class="{ 'is-done': n <= step }"></span>
                </div>

                <!-- Kept alive, so going back does not lose what was typed. -->
                <KeepAlive>
                    <ProfileStep v-if="step === 1" :setup="setup" :loading="loading" :server-error="error"
                        @submit="submitProfile" />
                    <BranchStep v-else-if="step === 2" :setup="setup" :loading="loading" :server-error="error"
                        @submit="submitBranch" @back="goTo(1)" />
                    <ServicesStep v-else :key="starterKey" :setup="setup" :loading="loading" :server-error="error"
                        @submit="submitServices" @back="goTo(2)" />
                </KeepAlive>
            </div>

            <footer v-if="supportNumber" class="su-footer">
                {{ $t('onboarding_need_help') }}
                <a :href="`https://wa.me/${supportNumber}`" target="_blank" rel="noopener" class="su-link">
                    {{ $t('onboarding_whatsapp_us') }}
                </a>
            </footer>
        </main>
    </div>
</template>
