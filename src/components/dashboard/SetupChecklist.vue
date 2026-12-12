<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../../stores/authStore'
import { useOnboardingStore } from '../../stores/onboardingStore'
import { dismissOnboardingChecklist } from '../../services/businessOnboardingService'
import { handleApiError } from '../../helpers/handleApiError'
import { useToast } from '../../helpers/useToast'

// Already finished in the locked setup: business type, branch and services.
const SETUP_STEPS = 3
const LINKS = { staff: '/staff', email: '/edit-profile', logo: '/edit-profile' }

const { t } = useI18n()
const { toast } = useToast()
const authStore = useAuthStore()
const onboarding = useOnboardingStore()
const dismissing = ref(false)

const items = computed(() => (onboarding.key === onboarding.currentKey() && onboarding.checklist) || [])
const open = computed(() => items.value.some((item) => !item.done))
const total = computed(() => SETUP_STEPS + items.value.length)
const done = computed(() => SETUP_STEPS + items.value.filter((item) => item.done).length)

// Something may have been finished on another screen since the last look.
onMounted(() => {
    if (open.value) onboarding.load().catch(() => {})
})

const dismiss = async () => {
    dismissing.value = true
    try {
        const { data } = await dismissOnboardingChecklist(authStore.company.id)
        onboarding.apply(data.data)
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error')
    } finally {
        dismissing.value = false
    }
}
</script>

<template>
    <section v-if="open" class="setup-checklist" :aria-label="$t('checklist_title')">
        <div class="setup-checklist-head">
            <div>
                <h5>{{ $t('checklist_title') }}</h5>
                <p>{{ $t('checklist_text') }}</p>
            </div>
            <button type="button" class="btn btn-sm btn-link" :disabled="dismissing" @click="dismiss">
                {{ $t('checklist_hide') }}
            </button>
        </div>
        <div class="setup-checklist-progress">
            <div role="progressbar" aria-valuemin="0" :aria-valuemax="total" :aria-valuenow="done"
                :aria-label="$t('checklist_progress', { done, total })">
                <span :style="{ width: `${(done / total) * 100}%` }"></span>
            </div>
            <small>{{ $t('checklist_progress', { done, total }) }}</small>
        </div>
        <ul>
            <li v-for="item in items" :key="item.key" :class="{ 'is-done': item.done }">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5" />
                    <path v-if="item.done" d="m6 10.3 2.8 2.8L14 7.5" fill="none" stroke="currentColor"
                        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>
                    <strong>{{ $t(`checklist_${item.key}`) }}</strong>
                    <small>{{ $t(`checklist_${item.key}_hint`) }}</small>
                </span>
                <RouterLink v-if="!item.done" :to="LINKS[item.key]" class="btn btn-sm btn-outline-primary">
                    {{ $t('add') }}
                </RouterLink>
            </li>
        </ul>
    </section>
</template>

<style scoped>
.setup-checklist {
    margin-bottom: 24px;
    padding: 20px 24px 8px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 2px 10px rgba(34, 27, 43, 0.07);
}

.setup-checklist-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
}

.setup-checklist-head p {
    margin: 2px 0 0;
}

.setup-checklist-head button {
    flex: none;
}

.setup-checklist-progress {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 14px 0 6px;
}

.setup-checklist-progress > div {
    flex: 1;
    height: 8px;
    overflow: hidden;
    border-radius: 4px;
    background: #ece8f0;
}

.setup-checklist-progress span {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: #74509a;
}

.setup-checklist ul {
    margin: 0;
    padding: 0;
    list-style: none;
}

.setup-checklist li {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 60px;
    padding: 8px 0;
    border-top: 1px solid #f0edf3;
}

.setup-checklist li:first-child {
    border-top: 0;
}

.setup-checklist li > span {
    flex: 1;
}

.setup-checklist li strong,
.setup-checklist li small {
    display: block;
}

.setup-checklist li svg {
    flex: none;
    width: 22px;
    height: 22px;
    color: #8d8597;
}

.setup-checklist .is-done svg {
    color: #1b7a45;
}

.setup-checklist .is-done strong {
    color: #665e70;
    font-weight: 500;
}
</style>
