<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CustomerReport from '../../components/customers/CustomerReport.vue';
import ReportCell from '../../components/customers/ReportCell.vue';
import StatusPill from '../../components/customers/StatusPill.vue';
import { getPendingCustomerVisits } from '../../services/customerReportService';
import { WHATSAPP_STATUSES, formatAmount, statusOptions } from '../../helpers/customerReport';
import { formatDate, formatTime } from '../../helpers/activityLog';

const { t, locale } = useI18n();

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
            <StatusPill :status="item.whatsapp_status" />
        </template>
    </CustomerReport>
</template>
