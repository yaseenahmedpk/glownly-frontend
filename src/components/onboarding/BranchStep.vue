<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
    setup: { type: Object, required: true },
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit', 'back'])

const saved = props.setup.branch
const form = reactive({
    address_line_1: saved?.address_line_1 || '',
    city: saved?.city || '',
    state_id: saved?.state_id || '',
    postcode: saved?.postcode || '',
    start_time: saved?.start_time || '10:00',
    end_time: saved?.end_time || '20:00',
})
const submitted = ref(false)

const isMobile = computed(() => props.setup.profile.service_type === 2)
// Some countries have no states in the database: the field is left out there.
const hasStates = computed(() => props.setup.states.length > 0)
const closesNextDay = computed(() => form.start_time && form.end_time && form.end_time < form.start_time)

const errors = computed(() => {
    const result = {}
    if (!form.address_line_1.trim()) result.address_line_1 = t('onboarding_address_required')
    if (!form.city.trim()) result.city = t('onboarding_city_required')
    if (hasStates.value && !form.state_id) result.state_id = t('onboarding_state_required')
    if (!form.start_time) result.start_time = t('onboarding_hours_required')
    if (!form.end_time || form.end_time === form.start_time) result.end_time = t('onboarding_hours_required')
    return result
})
const shown = computed(() => (submitted.value ? errors.value : {}))

const submit = () => {
    submitted.value = true
    const first = Object.keys(errors.value)[0]
    if (first) {
        document.getElementById(`onboarding-${first}`)?.focus()
        return
    }
    emit('submit', {
        ...form,
        address_line_1: form.address_line_1.trim(),
        city: form.city.trim(),
        state_id: form.state_id || null,
        postcode: form.postcode.trim() || null,
    })
}
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t(isMobile ? 'onboarding_base_title' : 'onboarding_branch_title') }}</h1>
        <p class="su-subtitle">{{ $t(isMobile ? 'onboarding_base_subtitle' : 'onboarding_branch_subtitle') }}</p>

        <form novalidate @submit.prevent="submit">
            <div class="su-field">
                <label class="su-label" for="onboarding-address_line_1">{{ $t('onboarding_address') }}</label>
                <input id="onboarding-address_line_1" v-model="form.address_line_1" class="su-input" type="text"
                    maxlength="255" autocomplete="street-address" :placeholder="$t('onboarding_address_example')"
                    :aria-invalid="Boolean(shown.address_line_1)" aria-describedby="onboarding-address-error" />
                <p v-if="shown.address_line_1" id="onboarding-address-error" class="su-help is-error">
                    {{ shown.address_line_1 }}
                </p>
            </div>

            <div class="ob-row">
                <div class="su-field">
                    <label class="su-label" for="onboarding-city">{{ $t('city') }}</label>
                    <input id="onboarding-city" v-model="form.city" class="su-input" type="text" maxlength="255"
                        autocomplete="address-level2" :aria-invalid="Boolean(shown.city)"
                        aria-describedby="onboarding-city-error" />
                    <p v-if="shown.city" id="onboarding-city-error" class="su-help is-error">{{ shown.city }}</p>
                </div>
                <div class="su-field">
                    <label class="su-label" for="onboarding-postcode">
                        {{ $t('postcode') }} <span class="ob-optional">{{ $t('onboarding_optional') }}</span>
                    </label>
                    <input id="onboarding-postcode" v-model="form.postcode" class="su-input" type="text" maxlength="20"
                        autocomplete="postal-code" />
                </div>
            </div>

            <div v-if="hasStates" class="su-field">
                <label class="su-label" for="onboarding-state_id">{{ $t('state') }}</label>
                <select id="onboarding-state_id" v-model="form.state_id" class="su-input"
                    :aria-invalid="Boolean(shown.state_id)" aria-describedby="onboarding-state-error">
                    <option value="" disabled>{{ $t('onboarding_choose_state') }}</option>
                    <option v-for="state in setup.states" :key="state.id" :value="state.id">{{ state.name }}</option>
                </select>
                <p v-if="shown.state_id" id="onboarding-state-error" class="su-help is-error">{{ shown.state_id }}</p>
            </div>

            <div class="ob-row">
                <div class="su-field">
                    <label class="su-label" for="onboarding-start_time">{{ $t('onboarding_opens') }}</label>
                    <input id="onboarding-start_time" v-model="form.start_time" class="su-input" type="time"
                        :aria-invalid="Boolean(shown.start_time)" aria-describedby="onboarding-hours-help" />
                </div>
                <div class="su-field">
                    <label class="su-label" for="onboarding-end_time">{{ $t('onboarding_closes') }}</label>
                    <input id="onboarding-end_time" v-model="form.end_time" class="su-input" type="time"
                        :aria-invalid="Boolean(shown.end_time)" aria-describedby="onboarding-hours-help" />
                </div>
            </div>
            <p id="onboarding-hours-help" class="su-help ob-hours-help"
                :class="{ 'is-error': shown.start_time || shown.end_time }">
                {{ shown.start_time || shown.end_time
                    || $t(closesNextDay ? 'onboarding_next_day' : 'onboarding_hours_help') }}
            </p>

            <p v-if="serverError" class="su-help is-error" role="alert">{{ serverError }}</p>
            <div class="ob-buttons">
                <button type="button" class="su-button is-secondary" :disabled="loading" @click="emit('back')">
                    {{ $t('back') }}
                </button>
                <button type="submit" class="su-button" :disabled="loading">
                    <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                    {{ $t('continue') }}
                </button>
            </div>
        </form>
    </section>
</template>
