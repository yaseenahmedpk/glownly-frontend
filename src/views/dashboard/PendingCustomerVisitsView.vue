<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import CustomerReport from '../../components/customers/CustomerReport.vue';
import ReportCell from '../../components/customers/ReportCell.vue';
import StatusPill from '../../components/customers/StatusPill.vue';
import WhatsAppLogDrawer from '../../components/customers/WhatsAppLogDrawer.vue';
import { getPendingCustomerVisits } from '../../services/customerReportService';
import { WHATSAPP_STATUSES, formatAmount, statusOptions } from '../../helpers/customerReport';
import { formatDate, formatTime } from '../../helpers/activityLog';

const { t, locale } = useI18n();

const selectedVisit = ref(null);

const headers = computed(() => [
    { text: t('cr_date'), value: 'started_at' },
    { text: t('mobile_number'), value: 'mobile_number' },
    { text: t('cr_business_branch'), value: 'business_name' },
    { text: t('staff'), value: 'staff_name' },
    { text: t('cr_paid'), value: 'final_amount' },
    { text: t('cr_points'), value: 'points_earned' },
    { text: t('status'), value: 'status' },
    { text: t('cr_whatsapp_status'), value: 'whatsapp_status' },
]);

const statusFilter = computed(() => ({
    param: 'whatsapp_status',
    label: t('cr_whatsapp_status'),
    options: statusOptions(t, WHATSAPP_STATUSES),
}));
</script>

<template>
    <CustomerReport :title="$t('cr_pending_customer_visits')" :subtitle="$t('cr_pending_customer_visits_subtitle')"
        :headers="headers" :fetch-rows="getPendingCustomerVisits" :search-placeholder="$t('cr_search_mobile')"
        :status-filter="statusFilter" date-filter>
        <template #item-started_at="item">
            <ReportCell :primary="formatDate(item.started_at, locale)" :secondary="formatTime(item.started_at, locale)" />
        </template>
        <template #item-mobile_number="item">
            <span class="rm-cell-main">{{ item.mobile_number || '—' }}</span>
        </template>
        <template #item-business_name="item">
            <ReportCell :primary="item.business_name" :secondary="item.branch_name" />
        </template>
        <template #item-staff_name="item">{{ item.staff_name || '—' }}</template>
        <template #item-final_amount="item">{{ formatAmount(item.final_amount, locale) }}</template>
        <template #item-points_earned="item">{{ item.points_earned ?? '—' }}</template>
        <template #item-status="item">
            <StatusPill :status="item.status" />
        </template>
        <template #item-whatsapp_status="item">
            <button v-if="item.whatsapp_status" type="button" class="whatsapp-status"
                :title="item.whatsapp_error || $t('cr_whatsapp_log_hint')" :aria-label="$t('cr_whatsapp_log_hint')"
                @click="selectedVisit = item">
                <StatusPill :status="item.whatsapp_status" />
                <svg v-if="item.whatsapp_error" class="error-icon" xmlns="http://www.w3.org/2000/svg" width="14"
                    height="14" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor"
                    aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                </svg>
            </button>
            <span v-else>—</span>
        </template>
    </CustomerReport>

    <WhatsAppLogDrawer v-if="selectedVisit" :visit="selectedVisit" @close="selectedVisit = null" />
</template>

<style scoped>
.whatsapp-status {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
}

.whatsapp-status:hover :deep(.rm-pill),
.whatsapp-status:focus-visible :deep(.rm-pill) {
    text-decoration: underline;
}

.error-icon {
    color: #d92d20;
}
</style>
