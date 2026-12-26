<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const MIN_LENGTH = 8 // same as the API

const { t } = useI18n()

defineProps({
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit', 'change'])

const form = reactive({ password: '', confirmation: '' })
const passwordRef = ref(null)
const confirmationRef = ref(null)
const submitted = ref(false)
const showPassword = ref(false)

const tooShort = computed(() => form.password.length < MIN_LENGTH)
const passwordError = computed(() => submitted.value && tooShort.value)
const confirmationError = computed(() =>
    submitted.value && !tooShort.value && form.password !== form.confirmation ? t('passwords_do_not_match') : '')

const submit = () => {
    submitted.value = true
    if (tooShort.value) return passwordRef.value?.focus()
    if (form.password !== form.confirmation) return confirmationRef.value?.focus()
    emit('submit', { ...form })
}

onMounted(() => passwordRef.value?.focus())
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t('forgot_new_title') }}</h1>
        <p class="su-subtitle">{{ $t('forgot_new_subtitle') }}</p>

        <form novalidate @submit.prevent="submit">
            <div class="su-field">
                <label class="su-label" for="forgot-password">{{ $t('new_password') }}</label>
                <div class="su-password">
                    <input id="forgot-password" ref="passwordRef" v-model="form.password" class="su-input"
                        :type="showPassword ? 'text' : 'password'" maxlength="72" autocomplete="new-password"
                        :aria-invalid="passwordError" aria-describedby="forgot-password-help"
                        @input="emit('change')" />
                    <button type="button" class="su-password-toggle" :aria-pressed="showPassword"
                        :aria-label="`${showPassword ? $t('signup_hide') : $t('signup_show')} ${$t('new_password')}`"
                        @click="showPassword = !showPassword">
                        {{ showPassword ? $t('signup_hide') : $t('signup_show') }}
                    </button>
                </div>
                <p id="forgot-password-help" class="su-help" :class="{ 'is-error': passwordError }">
                    {{ $t('signup_rule_length') }}
                </p>
            </div>

            <div class="su-field">
                <label class="su-label" for="forgot-confirmation">{{ $t('confirm_password') }}</label>
                <input id="forgot-confirmation" ref="confirmationRef" v-model="form.confirmation" class="su-input"
                    :type="showPassword ? 'text' : 'password'" maxlength="72" autocomplete="new-password"
                    :aria-invalid="Boolean(confirmationError)" aria-describedby="forgot-confirmation-error"
                    @input="emit('change')" />
                <p v-if="confirmationError" id="forgot-confirmation-error" class="su-help is-error">
                    {{ confirmationError }}
                </p>
            </div>

            <p v-if="serverError" class="su-help is-error" role="alert">{{ serverError }}</p>

            <button type="submit" class="su-button" :disabled="loading">
                <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                {{ loading ? $t('changing_password') : $t('change_password') }}
            </button>
        </form>
    </section>
</template>
