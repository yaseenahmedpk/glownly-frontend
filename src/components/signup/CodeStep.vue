<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const LENGTH = 6

const props = defineProps({
    displayNumber: { type: String, required: true },
    resendAt: { type: Number, default: 0 },
    loading: Boolean,
    resending: Boolean,
    error: { type: String, default: '' },
})
const emit = defineEmits(['verify', 'resend', 'change-number', 'edit'])

const code = ref('')
const inputRef = ref(null)
const focused = ref(false)
const now = ref(Date.now())
let timer = null

const digits = computed(() => Array.from({ length: LENGTH }, (_, i) => code.value[i] || ''))
const secondsLeft = computed(() => Math.max(0, Math.ceil((props.resendAt - now.value) / 1000)))

const submit = () => {
    if (code.value.length === LENGTH && !props.loading) emit('verify', code.value)
}

const onInput = (event) => {
    code.value = event.target.value.replace(/\D/g, '').slice(0, LENGTH)
    event.target.value = code.value
    emit('edit')
    submit()
}

const resend = () => {
    code.value = ''
    emit('resend')
    inputRef.value?.focus()
}

// A refused code is cleared so the next one can be typed straight away.
watch(() => props.error, (message) => {
    if (message) {
        code.value = ''
        inputRef.value?.focus()
    }
})

onMounted(() => {
    timer = setInterval(() => (now.value = Date.now()), 1000)
    inputRef.value?.focus()
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t('signup_code_title') }}</h1>
        <p class="su-subtitle">
            {{ $t('signup_code_subtitle') }} <strong class="su-nowrap">{{ displayNumber }}</strong>.
            <button type="button" class="su-link" @click="emit('change-number')">{{ $t('signup_change_number') }}</button>
        </p>

        <form novalidate @submit.prevent="submit">
            <label class="su-label" for="signup-code">{{ $t('signup_code_label') }}</label>
            <!-- One real input over six boxes: paste and keyboard autofill keep working. -->
            <div class="su-code" :class="{ 'is-error': error, 'is-busy': loading }">
                <input id="signup-code" ref="inputRef" :value="code" class="su-code-input" type="text"
                    inputmode="numeric" autocomplete="one-time-code" :readonly="loading"
                    :aria-invalid="Boolean(error)" aria-describedby="signup-code-help" @input="onInput"
                    @focus="focused = true" @blur="focused = false" />
                <span v-for="(digit, index) in digits" :key="index" class="su-code-box" aria-hidden="true" :class="{
                    'is-filled': digit,
                    'is-active': focused && index === Math.min(code.length, LENGTH - 1),
                }">{{ digit }}</span>
            </div>

            <p id="signup-code-help" class="su-help" :class="{ 'is-error': error }" :role="error ? 'alert' : null">
                {{ error || $t('signup_code_help') }}
            </p>

            <button type="submit" class="su-button" :disabled="loading || code.length < LENGTH">
                <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                {{ loading ? $t('signup_verifying') : $t('signup_verify') }}
            </button>
        </form>

        <p class="su-center">
            {{ $t('signup_no_code') }}
            <span v-if="secondsLeft" class="su-muted">{{ $t('signup_resend_in', { seconds: secondsLeft }) }}</span>
            <button v-else type="button" class="su-link" :disabled="resending || loading" @click="resend">
                {{ resending ? $t('signup_sending_code') : $t('signup_resend') }}
            </button>
        </p>
    </section>
</template>
