<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import ActivityLogs from '../../components/dashboard/ActivityLogs.vue';
import ActivityLogDetailsModal from '../../components/dashboard/ActivityLogDetailsModal.vue';
import { getActivityLogFilters, getActivityLogs } from '../../services/activityLogService';
import { actionLabel, subjectTypeLabel } from '../../helpers/activityLog';
import { handleApiError } from '../../helpers/handleApiError';
import { showErrorAlert } from '../../helpers/swal';

const { t, te, locale } = useI18n();

const emptyFilters = { search: '', action: '', subject_type: '', business_id: '', from: '', to: '' };

const logs = ref([]);
const total = ref(0);
const loading = ref(false);
const selectedLog = ref(null);
const options = ref({ actions: [], subject_types: [], businesses: [] });
const filters = reactive({ ...emptyFilters });
const serverOptions = ref({ page: 1, rowsPerPage: 25, sortBy: 'created_at', sortType: 'desc' });

const hasFilters = computed(() => Object.values(filters).some(Boolean));

let latestRequest = 0;
let searchTimer = null;

const fetchLogs = async () => {
    const request = ++latestRequest;
    loading.value = true;

    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));

    try {
        const { data } = await getActivityLogs({
            ...params,
            page: serverOptions.value.page,
            per_page: serverOptions.value.rowsPerPage,
            sort: serverOptions.value.sortType,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });

        if (request === latestRequest) {
            logs.value = data.data;
            total.value = data.meta.total;
        }
    } catch (error) {
        if (request === latestRequest) {
            showErrorAlert(handleApiError(error, t));
        }
    } finally {
        if (request === latestRequest) {
            loading.value = false;
        }
    }
};

const applyFilters = () => {
    clearTimeout(searchTimer);

    if (serverOptions.value.page === 1) {
        fetchLogs();
    } else {
        serverOptions.value = { ...serverOptions.value, page: 1 };
    }
};

const resetFilters = () => Object.assign(filters, emptyFilters);

watch(serverOptions, fetchLogs, { deep: true });

watch(
    () => [filters.action, filters.subject_type, filters.business_id, filters.from, filters.to],
    applyFilters
);

watch(
    () => filters.search,
    () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(applyFilters, 400);
    }
);

const fetchFilterOptions = async () => {
    try {
        const { data } = await getActivityLogFilters();
        options.value = data;
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    }
};

onMounted(() => {
    fetchFilterOptions();
    fetchLogs();
});

onBeforeUnmount(() => clearTimeout(searchTimer));
</script>

<template>
    <div class="activity-logs-view">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
                <h3 class="page-title">{{ $t('activity_logs') }}</h3>
                <p class="page-subtitle">{{ $t('activity_subtitle') }}</p>
            </div>
            <div class="d-flex align-items-center">
                <span class="event-count mr-3">{{ total.toLocaleString(locale) }} {{ $t('activity_events') }}</span>
                <button type="button" class="toolbar-button" :disabled="loading" @click="fetchLogs">
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="none" viewBox="0 0 24 24"
                        stroke-width="2" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round"
                            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
                    </svg>
                    {{ $t('activity_refresh') }}
                </button>
            </div>
        </div>

        <div class="logs-card">
            <div class="filters">
                <div class="filter filter-search">
                    <label for="activity-search">{{ $t('search') }}</label>
                    <input id="activity-search" v-model.trim="filters.search" type="search" class="filter-control"
                        maxlength="100" :placeholder="$t('activity_search_placeholder')" />
                </div>
                <div class="filter">
                    <label for="activity-action">{{ $t('action') }}</label>
                    <select id="activity-action" v-model="filters.action" class="filter-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="action in options.actions" :key="action" :value="action">
                            {{ actionLabel(t, te, action) }}
                        </option>
                    </select>
                </div>
                <div class="filter">
                    <label for="activity-subject">{{ $t('activity_record_type') }}</label>
                    <select id="activity-subject" v-model="filters.subject_type" class="filter-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="type in options.subject_types" :key="type" :value="type">
                            {{ subjectTypeLabel(t, te, type) }}
                        </option>
                    </select>
                </div>
                <div class="filter">
                    <label for="activity-business">{{ $t('business_name') }}</label>
                    <select id="activity-business" v-model="filters.business_id" class="filter-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="business in options.businesses" :key="business.id" :value="business.id">
                            {{ business.name }}
                        </option>
                    </select>
                </div>
                <div class="filter">
                    <label for="activity-from">{{ $t('activity_from_date') }}</label>
                    <input id="activity-from" v-model="filters.from" type="date" class="filter-control"
                        :max="filters.to || null" />
                </div>
                <div class="filter">
                    <label for="activity-to">{{ $t('activity_to_date') }}</label>
                    <input id="activity-to" v-model="filters.to" type="date" class="filter-control"
                        :min="filters.from || null" />
                </div>
                <div v-if="hasFilters" class="filter filter-clear">
                    <button type="button" class="btn btn-link p-0" @click="resetFilters">
                        {{ $t('activity_clear_filters') }}
                    </button>
                </div>
            </div>

            <ActivityLogs v-model:server-options="serverOptions" :logs="logs" :total="total" :loading="loading"
                @view="selectedLog = $event" />
        </div>

        <ActivityLogDetailsModal v-if="selectedLog" :log="selectedLog" @close="selectedLog = null" />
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

.event-count {
    font-size: 13px;
    font-weight: 600;
    color: #475467;
}

.toolbar-button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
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

.logs-card {
    overflow: hidden;
    border: 1px solid #eaecf0;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 1px 3px rgba(16, 24, 40, 0.06);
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

.filter-clear {
    align-self: end;
    padding-bottom: 6px;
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

@media (max-width: 991px) {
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
