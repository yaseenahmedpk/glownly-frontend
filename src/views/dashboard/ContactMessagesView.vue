<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table';
import 'vue3-easy-data-table/dist/style.css';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import ReportCell from '../../components/customers/ReportCell.vue';
import ContactMessageDrawer from '../../components/communication/ContactMessageDrawer.vue';
import { CONTACT_STATUSES, CONTACT_TOPICS, getContactMessage, getContactMessages } from '../../services/contactMessageService';
import { contactStatusTone } from '../../helpers/contactMessages';
import { formatDate, formatTime } from '../../helpers/activityLog';
import { handleApiError } from '../../helpers/handleApiError';
import { showErrorAlert } from '../../helpers/swal';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const emptyFilters = { search: '', topic: '', status: '', from: '', to: '' };

const rows = ref([]);
const total = ref(0);
const newCount = ref(0);
const loading = ref(false);
const filters = reactive({ ...emptyFilters });
const serverOptions = ref({ page: 1, rowsPerPage: 25 });
const selected = ref(null);

const hasFilters = computed(() => Object.values(filters).some(Boolean));

const headers = computed(() => [
    { text: t('cr_date'), value: 'created_at' },
    { text: t('cm_sender'), value: 'full_name' },
    { text: t('cm_topic'), value: 'topic' },
    { text: t('cm_business_name'), value: 'business_name' },
    { text: t('cm_message'), value: 'message' },
    { text: t('cm_status'), value: 'status' },
]);

let latestRequest = 0;
let searchTimer = null;

const requestParams = () => ({
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    ...(filters.from || filters.to ? { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {}),
    page: serverOptions.value.page,
    per_page: serverOptions.value.rowsPerPage,
});

const loadRows = async () => {
    const request = ++latestRequest;
    loading.value = true;

    try {
        const { data } = await getContactMessages(requestParams());
        if (request !== latestRequest) return;
        rows.value = data.data;
        total.value = data.pagination.total;
        newCount.value = data.new_count ?? 0;
    } catch (error) {
        if (request === latestRequest) showErrorAlert(handleApiError(error, t));
    } finally {
        if (request === latestRequest) loading.value = false;
    }
};

const applyFilters = () => {
    clearTimeout(searchTimer);
    if (serverOptions.value.page === 1) loadRows();
    else serverOptions.value = { ...serverOptions.value, page: 1 };
};

const resetFilters = () => Object.assign(filters, emptyFilters);

// The drawer changed the status: update the row in place.
const onUpdated = (message) => {
    const previous = rows.value.find((row) => row.id === message.id);
    if (previous?.status === 'new' && message.status !== 'new') newCount.value = Math.max(0, newCount.value - 1);
    if (previous && previous.status !== 'new' && message.status === 'new') newCount.value += 1;
    rows.value = rows.value.map((row) => (row.id === message.id ? message : row));
    selected.value = message;
};

watch(serverOptions, loadRows, { deep: true });
watch(() => [filters.topic, filters.status, filters.from, filters.to], applyFilters);
watch(() => filters.search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applyFilters, 400);
});

// `?message=` (a desktop notification) opens that message.
const openFromQuery = async () => {
    const id = Number(route.query.message);
    if (!id || selected.value?.id === id) return;
    try {
        selected.value = (await getContactMessage(id)).data.data;
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    }
};

const closeDrawer = () => {
    selected.value = null;
    if (!route.query.message) return;
    const { message, ...query } = route.query;
    router.replace({ query });
};

watch(() => route.query.message, openFromQuery);

onMounted(() => {
    loadRows();
    openFromQuery();
});
onBeforeUnmount(() => {
    latestRequest++;
    clearTimeout(searchTimer);
});
</script>

<template>
    <div>
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
                <h3 class="page-title">{{ $t('cm_contact_messages') }}</h3>
                <p class="page-subtitle">{{ $t('cm_subtitle') }}</p>
            </div>
            <div class="d-flex align-items-center">
                <span v-if="newCount" class="rm-pill is-warning mr-3">{{ $t('cm_new_count', { count: newCount }) }}</span>
                <span class="record-count mr-3">{{ $t('cr_records', { count: total.toLocaleString(locale) }) }}</span>
                <button type="button" class="toolbar-button" :disabled="loading" @click="loadRows">
                    {{ $t('activity_refresh') }}
                </button>
            </div>
        </div>

        <div class="report-card">
            <div class="filters">
                <div class="filter filter-search">
                    <label for="cm-search">{{ $t('search') }}</label>
                    <input id="cm-search" v-model.trim="filters.search" type="search" class="filter-control"
                        maxlength="100" :placeholder="$t('cm_search')" />
                </div>
                <div class="filter">
                    <label for="cm-topic">{{ $t('cm_topic') }}</label>
                    <select id="cm-topic" v-model="filters.topic" class="filter-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="topic in CONTACT_TOPICS" :key="topic" :value="topic">{{ $t(`cm_topic_${topic}`) }}</option>
                    </select>
                </div>
                <div class="filter">
                    <label for="cm-status">{{ $t('cm_status') }}</label>
                    <select id="cm-status" v-model="filters.status" class="filter-control">
                        <option value="">{{ $t('activity_all') }}</option>
                        <option v-for="status in CONTACT_STATUSES" :key="status" :value="status">{{ $t(`cm_status_${status}`) }}</option>
                    </select>
                </div>
                <div class="filter">
                    <label for="cm-from">{{ $t('from_date') }}</label>
                    <input id="cm-from" v-model="filters.from" type="date" class="filter-control" :max="filters.to || null" />
                </div>
                <div class="filter">
                    <label for="cm-to">{{ $t('to_date') }}</label>
                    <input id="cm-to" v-model="filters.to" type="date" class="filter-control" :min="filters.from || null" />
                </div>
                <div v-if="hasFilters" class="filter filter-clear">
                    <button type="button" class="btn btn-link p-0" @click="resetFilters">{{ $t('clear_filters') }}</button>
                </div>
            </div>

            <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="total" :headers="headers"
                :items="rows" :loading="loading" :rows-items="[10, 25, 50, 100]" buttons-pagination
                :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
                :empty-message="$t('no_data_found')" theme-color="#9A77BC" table-class-name="rm-table"
                body-row-class-name="contact-row" @click-row="(item) => (selected = rows.find((row) => row.id === item.id))">
                <template #item-created_at="item">
                    <ReportCell :primary="formatDate(item.created_at, locale)" :secondary="formatTime(item.created_at, locale)" />
                </template>
                <template #item-full_name="item">
                    <div :class="{ 'is-new': item.status === 'new' }">
                        <ReportCell :primary="item.full_name" :secondary="item.email" />
                    </div>
                </template>
                <template #item-topic="item">
                    <span class="rm-chip">{{ $t(`cm_topic_${item.topic}`) }}</span>
                </template>
                <template #item-business_name="item">{{ item.business_name || '—' }}</template>
                <template #item-message="item">
                    <span class="message-preview" :title="item.message">{{ item.message }}</span>
                </template>
                <template #item-status="item">
                    <span class="rm-pill" :class="contactStatusTone(item.status)">{{ $t(`cm_status_${item.status}`) }}</span>
                </template>
            </Vue3EasyDataTable>
        </div>

        <ContactMessageDrawer v-if="selected" :message="selected" @close="closeDrawer" @updated="onUpdated" />
    </div>
</template>

<style scoped>
.page-title {
    margin: 0;
    color: #101828;
    font-size: 22px;
    font-weight: 700;
}

.page-subtitle {
    margin: 2px 0 0;
    color: #667085;
    font-size: 13px;
}

.record-count {
    color: #475467;
    font-size: 13px;
    font-weight: 600;
}

.toolbar-button {
    padding: 7px 14px;
    border: 1px solid #d0d5dd;
    border-radius: 8px;
    background: #fff;
    color: #344054;
    font-size: 13px;
    font-weight: 600;
}

.toolbar-button:disabled {
    opacity: 0.6;
}

.report-card {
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
    color: #475467;
    font-size: 12px;
    font-weight: 600;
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
    border-color: #9a77bc;
    outline: none;
    box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.2);
}

.message-preview {
    display: -webkit-box;
    max-width: 320px;
    overflow: hidden;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    color: #475467;
    font-size: 13px;
}

.is-new :deep(*) {
    font-weight: 700;
}

:deep(.contact-row) {
    cursor: pointer;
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
