<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240]
const MAX_SERVICES = 60

const props = defineProps({
    setup: { type: Object, required: true },
    loading: Boolean,
    serverError: { type: String, default: '' },
})
const emit = defineEmits(['submit', 'back'])

const { t, te } = useI18n()
const GROUPS = props.setup.service_groups

// Saved as shown, so the owner finds the same name in Services later.
const starterName = ({ key, name }) => {
    const path = `onboarding_starter_services.${key}`
    return te(path) ? t(path) : name
}

let nextId = 1
const newCustom = () => ({ id: nextId++, name: '', group: GROUPS[0], duration_minutes: 30, price: '' })

const starters = reactive(props.setup.starter_services.map((service) => ({
    ...service, selected: service.popular, price: '',
})))
const customs = reactive(starters.length ? [] : [newCustom()])
const submitted = ref(false)

const groups = computed(() => GROUPS
    .map((name) => ({ name, services: starters.filter((service) => service.group === name) }))
    .filter((group) => group.services.length))
const selected = computed(() => starters.filter((service) => service.selected))
const count = computed(() => selected.value.length + customs.length)

// v-model on a number input gives '' for anything that is not a number.
const badPrice = (price) => price === '' || price < 0 || price > 99999999
const hasErrors = computed(() =>
    selected.value.some((service) => badPrice(service.price))
    || customs.some((service) => !service.name.trim() || badPrice(service.price)))

const addCustom = async () => {
    const service = newCustom()
    customs.push(service)
    await nextTick()
    document.getElementById(`onboarding-custom-${service.id}`)?.focus()
}
const removeCustom = (id) => customs.splice(customs.findIndex((service) => service.id === id), 1)

const focusPrice = async (service) => {
    if (!service.selected) return
    await nextTick()
    document.getElementById(`onboarding-price-${service.key}`)?.focus()
}

const submit = async () => {
    submitted.value = true
    if (!count.value) return
    if (hasErrors.value) {
        await nextTick()
        document.querySelector('.ob-services [aria-invalid="true"]')?.focus()
        return
    }
    emit('submit', [
        ...selected.value.map((service) => ({ key: service.key, name: starterName(service), price: service.price })),
        ...customs.map(({ name, group, duration_minutes, price }) => ({
            name: name.trim(), group, duration_minutes, price,
        })),
    ])
}
</script>

<template>
    <section>
        <h1 class="su-title">{{ $t('onboarding_services_title') }}</h1>
        <p class="su-subtitle">
            {{ $t(starters.length ? 'onboarding_services_subtitle' : 'onboarding_services_subtitle_own') }}
        </p>

        <form class="ob-services" novalidate @submit.prevent="submit">
            <fieldset v-for="group in groups" :key="group.name" class="ob-group">
                <legend class="su-label">{{ $t(`onboarding_group_${group.name}`) }}</legend>
                <div v-for="service in group.services" :key="service.key" class="ob-service"
                    :class="{ 'is-selected': service.selected }">
                    <label>
                        <input v-model="service.selected" type="checkbox" @change="focusPrice(service)" />
                        <span>
                            <strong>{{ starterName(service) }}</strong>
                            <small>{{ $t('onboarding_minutes', { minutes: service.duration_minutes }) }}</small>
                        </span>
                    </label>
                    <div v-if="service.selected" class="ob-price">
                        <span aria-hidden="true">{{ setup.currency }}</span>
                        <input :id="`onboarding-price-${service.key}`" v-model="service.price" class="su-input"
                            type="number" inputmode="decimal" min="0" step="0.01" :placeholder="$t('price')"
                            :aria-label="`${$t('price')}: ${starterName(service)}`"
                            :aria-invalid="submitted && badPrice(service.price)" />
                    </div>
                </div>
            </fieldset>

            <fieldset v-if="customs.length" class="ob-group">
                <legend class="su-label">{{ $t('onboarding_own_services') }}</legend>
                <div v-for="service in customs" :key="service.id" class="ob-custom">
                    <div class="ob-custom-name">
                        <input :id="`onboarding-custom-${service.id}`" v-model="service.name" class="su-input"
                            type="text" maxlength="255" :placeholder="$t('onboarding_service_name')"
                            :aria-label="$t('onboarding_service_name')"
                            :aria-invalid="submitted && !service.name.trim()" />
                        <button type="button" class="ob-remove" :aria-label="$t('onboarding_remove')"
                            @click="removeCustom(service.id)">&times;</button>
                    </div>
                    <div class="ob-custom-details">
                        <select v-model="service.group" class="su-input" :aria-label="$t('onboarding_for')">
                            <option v-for="name in GROUPS" :key="name" :value="name">
                                {{ $t(`onboarding_group_${name}`) }}
                            </option>
                        </select>
                        <select v-model="service.duration_minutes" class="su-input"
                            :aria-label="$t('onboarding_duration')">
                            <option v-for="minutes in DURATIONS" :key="minutes" :value="minutes">
                                {{ $t('onboarding_minutes', { minutes }) }}
                            </option>
                        </select>
                        <div class="ob-price">
                            <span aria-hidden="true">{{ setup.currency }}</span>
                            <input v-model="service.price" class="su-input" type="number" inputmode="decimal" min="0"
                                step="0.01" :placeholder="$t('price')" :aria-label="$t('price')"
                                :aria-invalid="submitted && badPrice(service.price)" />
                        </div>
                    </div>
                </div>
            </fieldset>

            <button v-if="count < MAX_SERVICES" type="button" class="su-link" @click="addCustom">
                + {{ $t('onboarding_add_own') }}
            </button>

            <p v-if="submitted && !count" class="su-help is-error" role="alert">
                {{ $t('onboarding_services_required') }}
            </p>
            <p v-else-if="submitted && hasErrors" class="su-help is-error" role="alert">
                {{ $t('onboarding_services_incomplete') }}
            </p>
            <p v-if="serverError" class="su-help is-error" role="alert">{{ serverError }}</p>

            <div class="ob-buttons">
                <button type="button" class="su-button is-secondary" :disabled="loading" @click="emit('back')">
                    {{ $t('back') }}
                </button>
                <button type="submit" class="su-button" :disabled="loading">
                    <span v-if="loading" class="su-spinner" aria-hidden="true"></span>
                    {{ $t('onboarding_finish') }}
                </button>
            </div>
        </form>
    </section>
</template>
