<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsSection from '../../../components/manage/SettingsSection.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getAppUpdateResponses, getAppVersions, saveAppVersion } from '../../../services/superAdminService'
import { formatDate, formatTime } from '../../../helpers/activityLog'

// The same rules as the API.
const VERSION = /^\d{1,5}(\.\d{1,5}){1,3}$/
const STORES = [
    {
        platform: 'android', name: 'Android', prefix: 'https://play.google.com/',
        defaultUrl: 'https://play.google.com/store/apps/details?id=com.remaken.app',
    },
    { platform: 'ios', name: 'iOS', prefix: 'https://apps.apple.com/' },
]

const { t, locale } = useI18n()
const { data: versions, loading, error, load } = useLoader(async () => (await getAppVersions()).data.data, null)

const versionOf = (platform) => versions.value.find((version) => version.platform === platform)
const when = (value) => `${formatDate(value, locale.value)}, ${formatTime(value, locale.value)}`
const forms = computed(() => STORES.map(({ platform, name, prefix, defaultUrl }) => ({
    platform,
    name,
    fields: [
        {
            key: 'latest_version', label: t('sa_latest_version'), type: 'text', required: true,
            hint: t('sa_version_hint'),
            check: (value) => (VERSION.test(value) ? '' : t('sa_version_invalid')),
        },
        {
            key: 'store_url', label: t('sa_store_link'), type: 'url', required: true, fallback: defaultUrl,
            check: (value) => (value.startsWith(prefix) ? '' : t('sa_store_link_invalid', { prefix })),
        },
    ],
    fetchValues: async () => versionOf(platform) ?? {},
    save: async (payload) => {
        const { data } = await saveAppVersion({ platform, ...payload })
        versions.value = [...versions.value.filter((version) => version.platform !== platform), data.data]
    },
})))

const filter = ref('later')
const page = ref(1)
const { data: responses, loading: loadingResponses, error: responsesError, load: loadResponses } = useLoader(
    async () => (await getAppUpdateResponses({ action: filter.value || undefined, page: page.value, per_page: 10 })).data, null)
const goTo = (number) => {
    page.value = number
    loadResponses()
}
const setFilter = (key) => {
    filter.value = key
    goTo(1)
}
const tabs = computed(() => [
    { key: 'later', label: t('sa_pressed_later') },
    { key: 'update_now', label: t('sa_pressed_update') },
    { key: '', label: t('activity_all') },
])
const headers = computed(() => [
    { text: t('sa_user'), value: 'user_name' },
    { text: t('sa_platform'), value: 'platform' },
    { text: t('sa_their_version'), value: 'current_version' },
    { text: t('sa_offered_version'), value: 'latest_version' },
    { text: t('sa_pressed_later'), value: 'later_count' },
    { text: t('sa_pressed_update'), value: 'update_now_count' },
    { text: t('sa_last_answer'), value: 'last_responded_at' },
])
const platformName = (platform) => STORES.find((store) => store.platform === platform)?.name ?? platform
</script>

<template>
    <StaffPage :title="$t('sa_app_updates')" :subtitle="$t('sa_app_updates_subtitle')" :loading="loading && !versions"
        :failed="!!error" @retry="load">
        <div class="sf-columns is-even">
            <section v-for="form in forms" :key="form.platform" :aria-label="form.name">
                <h2 class="sf-section">{{ form.name }}</h2>
                <SettingsSection :fields="form.fields" :fetch-values="form.fetchValues" :save="form.save" />
                <p class="sf-sub mt-2">
                    {{ versionOf(form.platform)
                        ? $t('sa_version_saved_at', { date: when(versionOf(form.platform).updated_at) })
                        : $t('sa_version_not_set') }}
                </p>
            </section>
        </div>

        <h2 class="sf-section">{{ $t('sa_update_answers') }}</h2>
        <div class="sf-toolbar">
            <div class="sf-tabs" role="group" :aria-label="$t('sa_update_answers')">
                <button v-for="tab in tabs" :key="tab.key" type="button" :aria-pressed="filter === tab.key"
                    @click="setFilter(tab.key)">{{ tab.label }}</button>
            </div>
        </div>
        <div v-if="responsesError" class="db-card db-empty" role="alert">
            <p>{{ $t('sf_load_failed') }}</p>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="loadResponses">{{ $t('retry') }}</button>
        </div>
        <p v-else-if="!responses" role="status">{{ $t('loading') }}</p>
        <template v-else>
            <StaffTable :headers="headers" :items="responses.data" :empty-message="$t('sa_no_answers')">
                <template #item-user_name="item">
                    <span class="rm-cell-main">{{ item.user_name?.trim() || item.user_mobile || '—' }}</span>
                    <span v-if="item.business_name" class="sf-sub">{{ item.business_name }}</span>
                </template>
                <template #item-platform="item">{{ platformName(item.platform) }}</template>
                <template #item-last_responded_at="item">{{ when(item.last_responded_at) }}</template>
            </StaffTable>
            <nav v-if="responses.pagination.last_page > 1" class="sf-pager" :aria-label="$t('mg_pages')">
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="loadingResponses || page <= 1"
                    @click="goTo(page - 1)">{{ $t('mg_previous') }}</button>
                <span>{{ $t('mg_page_of', { page, last: responses.pagination.last_page }) }}</span>
                <button type="button" class="btn btn-sm btn-outline-primary"
                    :disabled="loadingResponses || page >= responses.pagination.last_page" @click="goTo(page + 1)">{{ $t('mg_next') }}</button>
            </nav>
        </template>
    </StaffPage>
</template>
