<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CustomerReport from '../../components/customers/CustomerReport.vue';
import ReportCell from '../../components/customers/ReportCell.vue';
import { getPendingCustomers } from '../../services/customerReportService';
import { formatAmount } from '../../helpers/customerReport';
import { formatDate, formatTime } from '../../helpers/activityLog';

const { t, locale } = useI18n();

const headers = computed(() => [
    { text: t('mobile_number'), value: 'mobile_number' },
    { text: t('cr_businesses'), value: 'businesses' },
    { text: t('cr_visits'), value: 'total_visits' },
    { text: t('cr_total_spent'), value: 'total_spent' },
    { text: t('cr_pending_points'), value: 'total_points' },
    { text: t('cr_last_visit'), value: 'last_visit_at' },
    { text: t('cr_added_on'), value: 'created_at' },
]);
</script>

<template>
    <CustomerReport :title="$t('cr_pending_customers')" :subtitle="$t('cr_pending_customers_subtitle')"
        :headers="headers" :fetch-rows="getPendingCustomers" :search-placeholder="$t('cr_search_mobile')">
        <template #item-mobile_number="item">
            <span class="rm-cell-main">{{ item.mobile_number }}</span>
        </template>
        <template #item-businesses="item">
            <span v-for="name in item.businesses" :key="name" class="rm-chip">{{ name }}</span>
            <span v-if="!item.businesses.length">—</span>
        </template>
        <template #item-total_spent="item">{{ formatAmount(item.total_spent, locale) }}</template>
        <template #item-last_visit_at="item">
            <ReportCell v-if="item.last_visit_at" :primary="formatDate(item.last_visit_at, locale)"
                :secondary="formatTime(item.last_visit_at, locale)" />
            <span v-else>—</span>
        </template>
        <template #item-created_at="item">{{ formatDate(item.created_at, locale) }}</template>
    </CustomerReport>
</template>
