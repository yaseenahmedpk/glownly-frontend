<script setup>
/**
 * Super admins: the backend's Laravel log, date by date, to find the
 * exceptions that happened. The activity log (what users did) is another page.
 */
import Vue3EasyDataTable from 'vue3-easy-data-table'
import 'vue3-easy-data-table/dist/style.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import SystemLogDrawer from '../../components/dashboard/SystemLogDrawer.vue'
import { getSystemLogDates, getSystemLogs } from '../../services/systemLogService'
import { formatLogDate, levelTone, shortClass, shortPath } from '../../helpers/systemLogs'
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

// `errors` (the default) is every level that means something failed.
const LEVEL_ERRORS = 'errors'
const LEVEL_ALL = 'all'

const dates = ref([])
const levels = ref([])
const errorLevels = ref([])
const timezone = ref('')
const files = ref([])
const datesLoading = ref(true)

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const selected = ref(null)
const selectedDate = ref(route.query.date || '')
const filters = reactive({ level: LEVEL_ERRORS, search: '', sort: 'desc' })
const serverOptions = ref({ page: 1, rowsPerPage: 25 })

const headers = computed(() => [
    { text: t('sl_time'), value: 'time', width: 90 },
    { text: t('sl_level'), value: 'level', width: 110 },
    { text: t('sl_message'), value: 'message' },
])

const currentDay = computed(() => dates.value.find((day) => day.date === selectedDate.value))

const levelParam = () => {
    if (filters.level === LEVEL_ALL) return []
    if (filters.level === LEVEL_ERRORS) return errorLevels.value
    return [filters.level]
}

let latestRequest = 0
let searchTimer = null

const loadRows = async () => {
    if (!selectedDate.value) {
        rows.value = []
        total.value = 0
        return
    }

    const request = ++latestRequest
    loading.value = true

    try {
        const { data } = await getSystemLogs({
            date: selectedDate.value,
            levels: levelParam(),
            search: filters.search || undefined,
            sort: filters.sort,
            page: serverOptions.value.page,
            per_page: serverOptions.value.rowsPerPage,
        })
        if (request !== latestRequest) return
        rows.value = data.data
        total.value = data.meta.total
    } catch (error) {
        if (request === latestRequest) showErrorAlert(handleApiError(error, t))
    } finally {
        if (request === latestRequest) loading.value = false
    }
}

const loadDates = async () => {
    datesLoading.value = true
    try {
        const { data } = await getSystemLogDates()
        dates.value = data.data
        levels.value = data.levels
        errorLevels.value = data.error_levels
        timezone.value = data.timezone
        files.value = data.files
        // Keep the date of the link when the log still has it, else the newest one.
        if (!dates.value.some((day) => day.date === selectedDate.value)) {
            selectedDate.value = dates.value[0]?.date || ''
        }
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    } finally {
        datesLoading.value = false
    }
}

const refresh = async () => {
    await loadDates()
    await loadRows()
}

const applyFilters = () => {
    clearTimeout(searchTimer)
    if (serverOptions.value.page === 1) loadRows()
    else serverOptions.value = { ...serverOptions.value, page: 1 }
}

const selectDate = (date) => {
    selectedDate.value = date
}

const openRow = (item) => {
    selected.value = rows.value.find((row) => row.id === item.id) || null
}

watch(serverOptions, loadRows, { deep: true })
watch(() => [filters.level, filters.sort], applyFilters)
watch(
    () => filters.search,
    () => {
        clearTimeout(searchTimer)
        searchTimer = setTimeout(applyFilters, 400)
    }
)
watch(selectedDate, (date) => {
    if (date && route.query.date !== date) router.replace({ query: { ...route.query, date } })
    applyFilters()
})

onMounted(refresh)
onBeforeUnmount(() => clearTimeout(searchTimer))
</script>

<template>
    <div>
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
                <h3 class="page-title">{{ $t('sl_system_logs') }}</h3>
                <p class="page-subtitle">{{ $t('sl_subtitle') }}</p>
            </div>
            <div class="d-flex align-items-center">
                <span v-if="selectedDate" class="record-count mr-3">
                    {{ $t('sl_entries_count', { count: total.toLocaleString(locale) }) }}
                </span>
                <button type="button" class="toolbar-button" :disabled="loading || datesLoading" @click="refresh">
                    {{ $t('activity_refresh') }}
                </button>
            </div>
        </div>

        <div class="logs-layout">
            <aside class="dates-card" :aria-label="$t('sl_dates')">
                <h2 class="dates-title">{{ $t('sl_dates') }}</h2>
                <p v-if="datesLoading && !dates.length" class="dates-empty">{{ $t('sl_loading') }}</p>
                <p v-else-if="!dates.length" class="dates-empty">{{ $t('sl_no_logs') }}</p>

                <!-- A list on wide screens, a select on phones. -->
                <select v-if="dates.length" v-model="selectedDate" class="filter-control dates-select" :aria-label="$t('sl_dates')">
                    <option v-for="day in dates" :key="day.date" :value="day.date">
                        {{ formatLogDate(day.date, locale) }} · {{ $t('sl_errors_count', { count: day.errors }) }}
                    </option>
                </select>
                <ul v-if="dates.length" class="dates-list">
                    <li v-for="day in dates" :key="day.date">
                        <button type="button" class="date-button" :class="{ 'is-selected': day.date === selectedDate }"
                            :aria-pressed="day.date === selectedDate" @click="selectDate(day.date)">
                            <span class="date-label">{{ formatLogDate(day.date, locale) }}</span>
                            <span class="date-counts">
                                <span v-if="day.errors" class="rm-pill is-danger" :title="$t('sl_errors_count', { count: day.errors })">
                                    {{ day.errors.toLocaleString(locale) }}
                                </span>
                                <span class="date-total" :title="$t('sl_entries_count', { count: day.total })">
                                    {{ day.total.toLocaleString(locale) }}
                                </span>
                            </span>
                        </button>
                    </li>
                </ul>
                <p v-if="timezone" class="dates-note">{{ $t('sl_timezone_note', { timezone }) }}</p>
            </aside>

            <div class="report-card">
                <div class="filters">
                    <div class="filter filter-search">
                        <label for="sl-search">{{ $t('search') }}</label>
                        <input id="sl-search" v-model.trim="filters.search" type="search" class="filter-control"
                            maxlength="200" :placeholder="$t('sl_search_placeholder')" />
                    </div>
                    <div class="filter">
                        <label for="sl-level">{{ $t('sl_level') }}</label>
                        <select id="sl-level" v-model="filters.level" class="filter-control">
                            <option :value="LEVEL_ERRORS">{{ $t('sl_level_errors') }}</option>
                            <option :value="LEVEL_ALL">{{ $t('sl_level_all') }}</option>
                            <option v-for="level in levels" :key="level" :value="level">
                                {{ level.toUpperCase() }}{{ currentDay?.levels?.[level] ? ` (${currentDay.levels[level]})` : '' }}
                            </option>
                        </select>
                    </div>
                    <div class="filter">
                        <label for="sl-sort">{{ $t('sl_order') }}</label>
                        <select id="sl-sort" v-model="filters.sort" class="filter-control">
                            <option value="desc">{{ $t('sl_newest_first') }}</option>
                            <option value="asc">{{ $t('sl_oldest_first') }}</option>
                        </select>
                    </div>
                </div>

                <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="total" :headers="headers"
                    :items="rows" :loading="loading" :rows-items="[10, 25, 50, 100]" buttons-pagination
                    :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
                    :empty-message="selectedDate ? $t('sl_no_entries') : $t('sl_no_logs')" theme-color="#9A77BC"
                    table-class-name="rm-table" body-row-class-name="log-row" @click-row="openRow">
                    <template #item-time="item">
                        <span class="mono">{{ item.time }}</span>
                    </template>
                    <template #item-level="item">
                        <span class="rm-pill" :class="levelTone(item.level)">{{ item.level.toUpperCase() }}</span>
                    </template>
                    <template #item-message="item">
                        <div class="message-cell">
                            <span class="message">{{ item.message || item.exception?.message || '—' }}</span>
                            <span v-if="item.exception" class="exception mono" :title="item.exception.class">
                                {{ shortClass(item.exception.class) }} · {{ shortPath(item.exception.file) }}:{{ item.exception.line }}
                            </span>
                        </div>
                    </template>
                </Vue3EasyDataTable>
            </div>
        </div>

        <SystemLogDrawer v-if="selected" :key="selected.id" :entry="selected" @close="selected = null" />
    </div>
</template>

<style scoped>
.page-title {
    color: #101828;
    font-weight: 700;
    font-size: 22px;
    margin: 0;
}

.page-subtitle {
    margin: 2px 0 0;
    font-size: 13px;
    color: #667085;
}

.record-count {
    font-size: 13px;
    font-weight: 600;
    color: #475467;
}

.toolbar-button {
    padding: 7px 14px;
    border: 1px solid #d0d5dd;
    border-radius: 8px;
    background: #fff;
    color: #344054;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.toolbar-button:disabled {
    opacity: 0.6;
    cursor: default;
}

.logs-layout {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
}

.dates-card,
.report-card {
    border: 1px solid #eaecf0;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 1px 3px rgba(16, 24, 40, 0.06);
}

.report-card {
    overflow: hidden;
}

.dates-card {
    position: sticky;
    top: 16px;
    padding: 14px 10px;
}

.dates-title {
    margin: 0 6px 10px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #475467;
}

.dates-empty,
.dates-note {
    margin: 0 6px;
    font-size: 12px;
    color: #667085;
}

.dates-note {
    margin-top: 10px;
}

.dates-select {
    display: none;
}

.dates-list {
    max-height: calc(100vh - 240px);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
}

.date-button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #344054;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
}

.date-button:hover {
    background: #f9fafb;
}

.date-button.is-selected {
    background: #f4effa;
    color: #5b3b7d;
    font-weight: 600;
}

.date-counts {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
}

.date-total {
    min-width: 28px;
    font-size: 12px;
    color: #667085;
    text-align: right;
}

.filters {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    padding: 16px;
    border-bottom: 1px solid #eaecf0;
}

.filter label {
    display: block;
    margin-bottom: 4px;
    font-size: 12px;
    font-weight: 600;
    color: #475467;
}

.filter-search {
    grid-column: span 2;
}

.filter-control {
    width: 100%;
    height: 36px;
    padding: 0 10px;
    border: 1px solid #d0d5dd;
    border-radius: 8px;
    background-color: #fff;
    color: #101828;
    font-size: 13px;
}

.filter-control:focus {
    outline: none;
    border-color: #4f46e5;
    box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
}

.mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
}

.message-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 6px 0;
}

.message {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    color: #101828;
    overflow-wrap: anywhere;
}

.exception {
    color: #667085;
    overflow-wrap: anywhere;
}

:deep(.log-row) {
    cursor: pointer;
}

@media (max-width: 991px) {
    .logs-layout {
        grid-template-columns: minmax(0, 1fr);
    }

    .dates-card {
        position: static;
    }

    .dates-list {
        display: none;
    }

    .dates-select {
        display: block;
    }

    .filters {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 575px) {
    .filters {
        grid-template-columns: minmax(0, 1fr);
    }

    .filter-search {
        grid-column: auto;
    }
}
</style>
