<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table';
import 'vue3-easy-data-table/dist/style.css';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ActivityActionBadge from './ActivityActionBadge.vue';
import {
    formatDate, formatTime, initials, logSummary, recordName, sourceLabel, subjectTypeLabel,
} from '../../helpers/activityLog';

const { t, te, locale } = useI18n();

defineProps({
    logs: {
        type: Array,
        default: () => [],
    },
    total: {
        type: Number,
        default: 0,
    },
    loading: Boolean,
});

const serverOptions = defineModel('serverOptions', { type: Object, required: true });
const emit = defineEmits(['view']);

const headers = computed(() => [
    { text: t('activity_date_time'), value: 'created_at', sortable: true, width: 130 },
    { text: t('activity_user'), value: 'causer', width: 230 },
    { text: t('action'), value: 'action', width: 120 },
    { text: t('activity_record'), value: 'subject', width: 240 },
    { text: t('activity_business_branch'), value: 'business', width: 170 },
    { text: t('activity_source'), value: 'client_type', width: 130 },
    { text: '', value: 'view', width: 56 },
]);
</script>

<template>
    <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="total" :headers="headers"
        :items="logs" :loading="loading" :rows-items="[10, 25, 50, 100]" must-sort buttons-pagination
        :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
        :empty-message="$t('no_data_found')" theme-color="#4f46e5" table-class-name="activity-table"
        @click-row="emit('view', $event)">
        <template #item-created_at="item">
            <div class="cell">
                <div class="primary text-nowrap">{{ formatDate(item.created_at, locale) }}</div>
                <div class="secondary">{{ formatTime(item.created_at, locale) }}</div>
            </div>
        </template>
        <template #item-causer="item">
            <div class="cell user">
                <span class="avatar" aria-hidden="true">{{ initials(item.causer?.name) || '—' }}</span>
                <div class="min-width-0">
                    <div class="primary truncate">
                        {{ item.causer ? item.causer.name || `#${item.causer.id}` : $t('activity_system') }}
                    </div>
                    <div v-if="item.causer" class="secondary truncate">
                        {{ item.causer.email || item.causer.mobile_number }}
                    </div>
                </div>
            </div>
        </template>
        <template #item-action="item">
            <ActivityActionBadge :action="item.action" />
        </template>
        <template #item-subject="item">
            <div class="cell">
                <div class="primary truncate" :title="recordName(item)">
                    {{ recordName(item) || logSummary(item) || '—' }}
                </div>
                <div v-if="item.subject" class="secondary truncate" :title="logSummary(item)">
                    {{ [subjectTypeLabel(t, te, item.subject.type), logSummary(item)].filter(Boolean).join(' · ') }}
                </div>
            </div>
        </template>
        <template #item-business="item">
            <div class="cell">
                <div class="primary truncate">{{ item.business?.name || '—' }}</div>
                <div v-if="item.branch" class="secondary truncate">{{ item.branch.name }}</div>
            </div>
        </template>
        <template #item-client_type="item">
            <div class="cell">
                <div class="primary">{{ sourceLabel(t, item) }}</div>
                <div class="secondary">{{ item.ip_address }}</div>
            </div>
        </template>
        <template #item-view="item">
            <button type="button" class="open-button" :aria-label="$t('activity_log_details')"
                @click.stop="emit('view', item)">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24"
                    stroke-width="2" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m9 5 7 7-7 7" />
                </svg>
            </button>
        </template>
    </Vue3EasyDataTable>
</template>

<style scoped>
.vue3-easy-data-table {
    --easy-table-border: 0;
    --easy-table-row-border: 1px solid #eaecf0;
    --easy-table-header-font-size: 12px;
    --easy-table-header-height: 42px;
    --easy-table-header-font-color: #667085;
    --easy-table-header-background-color: #f9fafb;
    --easy-table-header-item-padding: 10px 14px;
    --easy-table-body-row-font-size: 13px;
    --easy-table-body-row-height: 60px;
    --easy-table-body-row-font-color: #1d2939;
    --easy-table-body-row-hover-background-color: #f9fafb;
    --easy-table-body-item-padding: 10px 14px;
    --easy-table-footer-font-size: 13px;
    --easy-table-footer-font-color: #667085;
    --easy-table-footer-padding: 0 14px;
    --easy-table-footer-height: 56px;
}

:deep(.activity-table th) {
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    white-space: nowrap;
}

:deep(.activity-table tbody tr) {
    cursor: pointer;
}

.cell {
    line-height: 1.4;
}

.primary {
    font-weight: 500;
    color: #101828;
}

.secondary {
    font-size: 12px;
    color: #667085;
}

.truncate {
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.min-width-0 {
    min-width: 0;
}

.user {
    display: flex;
    align-items: center;
    gap: 10px;
}

.avatar {
    display: inline-flex;
    flex: 0 0 32px;
    align-items: center;
    justify-content: center;
    height: 32px;
    border-radius: 50%;
    background: #eef2ff;
    color: #4338ca;
    font-size: 12px;
    font-weight: 700;
}

.open-button {
    display: inline-flex;
    padding: 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #667085;
    cursor: pointer;
}

.open-button:hover,
.open-button:focus-visible {
    background: #eef2ff;
    color: #4338ca;
}
</style>
