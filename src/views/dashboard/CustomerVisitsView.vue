<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CustomerReport from '../../components/customers/CustomerReport.vue';
import ReportCell from '../../components/customers/ReportCell.vue';
import StatusPill from '../../components/customers/StatusPill.vue';
import { getCustomerVisits } from '../../services/customerReportService';
import { VISIT_STATUSES, formatAmount, statusOptions } from '../../helpers/customerReport';
import { formatDate, formatTime } from '../../helpers/activityLog';

const { t, locale } = useI18n();

const headers = computed(() => [
    { text: t('cr_date'), value: 'started_at' },
    { text: t('cr_customer'), value: 'customer_name' },
    { text: t('cr_business_branch'), value: 'business_name' },
    { text: t('staff'), value: 'staff_name' },
    { text: t('cr_discount'), value: 'discount_amount' },
    { text: t('cr_paid'), value: 'final_amount' },
    { text: t('cr_points'), value: 'points_earned' },
    { text: t('status'), value: 'status' },
]);

const statusFilter = computed(() => ({
    param: 'status',
    label: t('status'),
    options: statusOptions(t, VISIT_STATUSES),
}));
</script>

<template>
    <CustomerReport :title="$t('cr_customer_visits')" :subtitle="$t('cr_customer_visits_subtitle')" :headers="headers"
        :fetch-rows="getCustomerVisits" :search-placeholder="$t('cr_search_customer')" :status-filter="statusFilter"
        date-filter>
        <template #item-started_at="item">
            <ReportCell :primary="formatDate(item.started_at, locale)" :secondary="formatTime(item.started_at, locale)" />
        </template>
        <template #item-customer_name="item">
            <ReportCell :primary="item.customer_name" :secondary="item.customer_mobile" />
        </template>
        <template #item-business_name="item">
            <ReportCell :primary="item.business_name" :secondary="item.branch_name" />
        </template>
        <template #item-staff_name="item">{{ item.staff_name || '—' }}</template>
        <template #item-discount_amount="item">{{ formatAmount(item.discount_amount, locale) }}</template>
        <template #item-final_amount="item">{{ formatAmount(item.final_amount, locale) }}</template>
        <template #item-points_earned="item">{{ item.points_earned ?? '—' }}</template>
        <template #item-status="item">
            <StatusPill :status="item.status" />
        </template>
    </CustomerReport>
</template>
