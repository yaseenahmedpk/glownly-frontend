<script setup>
import '../../assets/css/tables.css'
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import StaffPage from '../../components/staff/StaffPage.vue'
import { availableCategories, useDesktopNotificationStore } from '../../stores/desktopNotificationStore'
import { useToast } from '../../helpers/useToast'

const { t } = useI18n()
const { toast } = useToast()
const desktop = useDesktopNotificationStore()

const STATUS = {
    granted: { label: 'dn_status_granted', tone: 'is-success' },
    denied: { label: 'dn_status_denied', tone: 'is-danger' },
    default: { label: 'dn_status_default', tone: 'is-warning' },
    unsupported: { label: 'dn_status_unsupported', tone: 'is-dark' },
}
const status = computed(() => STATUS[desktop.permission] || STATUS.default)
const categories = computed(() => availableCategories())

const allow = async () => {
    const permission = await desktop.requestPermission()
    if (permission === 'granted') toast(t('dn_enabled_toast'))
}

const sendTest = async () => {
    const shown = await desktop.notify('system', { title: t('dn_test_title'), body: t('dn_test_body'), tag: 'desktop-test', force: true })
    if (!shown) toast(t('dn_test_failed'), 'error')
}

onMounted(() => {
    desktop.load()
    desktop.watchPermission()
})
</script>

<template>
    <StaffPage :title="$t('dn_desktop_notifications')" :subtitle="$t('dn_subtitle')">
        <section class="db-card sf-settings mb-3">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2">
                <h2 class="h6 mb-0">{{ $t('dn_browser_permission') }}</h2>
                <span class="rm-pill" :class="status.tone">{{ $t(status.label) }}</span>
            </div>

            <template v-if="desktop.permission === 'default'">
                <p class="text-muted">{{ $t('dn_default_help') }}</p>
                <button type="button" class="btn btn-primary" @click="allow">{{ $t('dn_allow') }}</button>
            </template>

            <p v-else-if="desktop.permission === 'denied'" class="text-muted mb-0" role="alert">
                {{ $t('dn_denied_help') }}
            </p>

            <p v-else-if="desktop.permission === 'unsupported'" class="text-muted mb-0" role="alert">
                {{ $t('dn_unsupported_help') }}
            </p>

            <template v-else>
                <label class="sf-switch mt-3">
                    <input type="checkbox" :checked="desktop.enabled" @change="desktop.setEnabled($event.target.checked)" />
                    <span>
                        {{ $t('dn_show_desktop') }}
                        <small>{{ $t('dn_show_desktop_hint') }}</small>
                    </span>
                </label>
                <div class="sf-form-actions mt-3">
                    <button type="button" class="btn btn-outline-primary" :disabled="!desktop.active" @click="sendTest">
                        {{ $t('dn_send_test') }}
                    </button>
                </div>
            </template>
        </section>

        <section class="db-card sf-settings">
            <h2 class="h6">{{ $t('dn_notify_me_about') }}</h2>
            <p class="text-muted">{{ $t('dn_notify_me_about_hint') }}</p>
            <fieldset :disabled="!desktop.active" class="d-flex flex-column" style="gap: 14px">
                <label v-for="category in categories" :key="category" class="sf-switch">
                    <input type="checkbox" :checked="desktop.categories[category]"
                        @change="desktop.setCategory(category, $event.target.checked)" />
                    <span>
                        {{ $t(`dn_category_${category}`) }}
                        <small>{{ $t(`dn_category_${category}_hint`) }}</small>
                    </span>
                </label>
            </fieldset>
        </section>
    </StaffPage>
</template>
