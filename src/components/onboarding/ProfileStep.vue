<script setup>
import { computed, reactive, ref } from 'vue'

const props = defineProps({
    setup: { type: Object, required: true },
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit'])

const form = reactive({
    category_ids: [...props.setup.profile.category_ids],
    account_type: props.setup.profile.account_type,
    service_type: props.setup.profile.service_type,
})
const submitted = ref(false)

const questions = [
    {
        field: 'account_type',
        title: 'onboarding_team_title',
        options: [
            { value: 1, label: 'onboarding_solo', hint: 'onboarding_solo_hint' },
            { value: 2, label: 'onboarding_team', hint: 'onboarding_team_hint' },
        ],
    },
    {
        field: 'service_type',
        title: 'onboarding_place_title',
        options: [
            { value: 1, label: 'onboarding_shop', hint: 'onboarding_shop_hint' },
            { value: 2, label: 'onboarding_mobile', hint: 'onboarding_mobile_hint' },
        ],
    },
]

const missing = computed(() => ({
    category_ids: !form.category_ids.length,
    account_type: !form.account_type,
    service_type: !form.service_type,
}))

const submit = () => {
    submitted.value = true
    const first = Object.keys(missing.value).find((field) => missing.value[field])
    if (first) {
        document.querySelector(`[name="onboarding-${first}"]`)?.focus()
        return
    }
    emit('submit', { ...form, category_ids: [...form.category_ids] })
}
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t('onboarding_profile_title', { name: setup.business_name }) }}</h1>
        <p class="su-subtitle">{{ $t('onboarding_profile_subtitle') }}</p>

        <form novalidate @submit.prevent="submit">
            <fieldset class="ob-group">
                <legend class="su-label">{{ $t('onboarding_category_title') }}</legend>
                <div class="ob-chips">
                    <label v-for="category in setup.categories" :key="category.id" class="ob-chip">
                        <input v-model="form.category_ids" type="checkbox" name="onboarding-category_ids"
                            :value="category.id" />
                        <span>{{ $te(`onboarding_categories.${category.name}`)
                            ? $t(`onboarding_categories.${category.name}`) : category.name }}</span>
                    </label>
                </div>
                <p v-if="submitted && missing.category_ids" class="su-help is-error" role="alert">
                    {{ $t('onboarding_category_required') }}
                </p>
            </fieldset>

            <fieldset v-for="question in questions" :key="question.field" class="ob-group">
                <legend class="su-label">{{ $t(question.title) }}</legend>
                <div class="ob-cards">
                    <label v-for="option in question.options" :key="option.value" class="ob-card">
                        <input v-model="form[question.field]" type="radio" :name="`onboarding-${question.field}`"
                            :value="option.value" />
                        <span>
                            <strong>{{ $t(option.label) }}</strong>
                            <small>{{ $t(option.hint) }}</small>
                        </span>
                    </label>
                </div>
                <p v-if="submitted && missing[question.field]" class="su-help is-error" role="alert">
                    {{ $t('onboarding_choose_one') }}
                </p>
            </fieldset>

            <p v-if="serverError" class="su-help is-error" role="alert">{{ serverError }}</p>
            <button type="submit" class="su-button" :disabled="loading">
                <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                {{ $t('continue') }}
            </button>
        </form>
    </section>
</template>
