<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
    /** The number already has a login: its name and password are kept. */
    existingAccount: Boolean,
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit'])

const form = reactive({ business_name: '', owner_name: '', password: '' })
const submitted = ref(false)
const showPassword = ref(false)

const rules = computed(() => [
    { key: 'length', ok: form.password.length >= 8, label: t('signup_rule_length') },
    { key: 'letter', ok: /\p{L}/u.test(form.password), label: t('signup_rule_letter') },
    { key: 'number', ok: /\p{N}/u.test(form.password), label: t('signup_rule_number') },
])

const errors = computed(() => {
    const result = {}
    if (form.business_name.trim().length < 2) result.business_name = t('signup_business_name_required')
    if (!props.existingAccount) {
        if (form.owner_name.trim().length < 2) result.owner_name = t('signup_owner_name_required')
        if (!rules.value.every((rule) => rule.ok)) result.password = t('signup_password_invalid')
    }
    return result
})
const shown = computed(() => (submitted.value ? errors.value : {}))

const submit = () => {
    submitted.value = true
    const firstInvalid = Object.keys(errors.value)[0]
    if (firstInvalid) {
        document.getElementById(`signup-${firstInvalid}`)?.focus()
        return
    }
    emit('submit', props.existingAccount
        ? { business_name: form.business_name.trim() }
        : { business_name: form.business_name.trim(), owner_name: form.owner_name.trim(), password: form.password })
}
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t('signup_business_title') }}</h1>
        <p class="su-subtitle">{{ $t('signup_business_subtitle') }}</p>

        <p v-if="existingAccount" class="su-note">{{ $t('signup_existing_account') }}</p>

        <form novalidate @submit.prevent="submit">
            <div class="su-field">
                <label class="su-label" for="signup-business_name">{{ $t('business_name') }}</label>
                <input id="signup-business_name" v-model="form.business_name" class="su-input" type="text"
                    maxlength="150" autocomplete="organization" :placeholder="$t('signup_business_name_example')"
                    :aria-invalid="Boolean(shown.business_name)" aria-describedby="signup-business_name-error" />
                <p v-if="shown.business_name" id="signup-business_name-error" class="su-help is-error">
                    {{ shown.business_name }}
                </p>
            </div>

            <template v-if="!existingAccount">
                <div class="su-field">
                    <label class="su-label" for="signup-owner_name">{{ $t('signup_owner_name') }}</label>
                    <input id="signup-owner_name" v-model="form.owner_name" class="su-input" type="text"
                        maxlength="100" autocomplete="name" :placeholder="$t('signup_owner_name_example')"
                        :aria-invalid="Boolean(shown.owner_name)" aria-describedby="signup-owner_name-error" />
                    <p v-if="shown.owner_name" id="signup-owner_name-error" class="su-help is-error">
                        {{ shown.owner_name }}
                    </p>
                </div>

                <div class="su-field">
                    <label class="su-label" for="signup-password">{{ $t('signup_password_label') }}</label>
                    <div class="su-password">
                        <input id="signup-password" v-model="form.password" class="su-input"
                            :type="showPassword ? 'text' : 'password'" maxlength="72" autocomplete="new-password"
                            :aria-invalid="Boolean(shown.password)" aria-describedby="signup-password-rules" />
                        <button type="button" class="su-password-toggle" @click="showPassword = !showPassword">
                            {{ showPassword ? $t('signup_hide') : $t('signup_show') }}
                        </button>
                    </div>
                    <ul id="signup-password-rules" class="su-rules">
                        <li v-for="rule in rules" :key="rule.key"
                            :class="{ 'is-ok': rule.ok, 'is-error': shown.password && !rule.ok }">
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                                <path v-if="rule.ok" d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor"
                                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                                <circle v-else cx="8" cy="8" r="2.5" fill="currentColor" />
                            </svg>
                            {{ rule.label }}
                        </li>
                    </ul>
                </div>
            </template>

            <p v-if="serverError" class="su-help is-error" role="alert">{{ serverError }}</p>

            <button type="submit" class="su-button" :disabled="loading">
                <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                {{ loading ? $t('signup_creating') : $t('signup_create') }}
            </button>
        </form>
    </section>
</template>
