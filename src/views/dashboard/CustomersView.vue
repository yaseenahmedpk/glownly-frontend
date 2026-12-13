<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import CustomerReport from '../../components/customers/CustomerReport.vue';
import ReportCell from '../../components/customers/ReportCell.vue';
import StatusPill from '../../components/customers/StatusPill.vue';
import { getCustomers } from '../../services/customerReportService';
import { formatAmount } from '../../helpers/customerReport';
import { formatDate, formatTime } from '../../helpers/activityLog';

const { t, locale } = useI18n();

const headers = computed(() => [
    { text: t('cr_customer'), value: 'full_name' },
    { text: t('mobile_number'), value: 'mobile_number' },
    { text: t('cr_businesses'), value: 'businesses' },
    { text: t('cr_tier'), value: 'tier' },
    { text: t('cr_points'), value: 'total_available_points' },
    { text: t('cr_visits'), value: 'total_visits' },
    { text: t('cr_total_spent'), value: 'total_spent' },
    { text: t('cr_last_visit'), value: 'last_visit' },
    { text: t('status'), value: 'status' },
]);
</script>

<template>
    <CustomerReport :title="$t('customers')" :subtitle="$t('cr_customers_subtitle')" :headers="headers"
        :fetch-rows="getCustomers" :search-placeholder="$t('cr_search_customer')">
        <template #item-full_name="item">
            <RouterLink :to="`/customers/${item.customer_id}`">
                <ReportCell :primary="item.full_name || `#${item.customer_id}`" :secondary="item.email" />
            </RouterLink>
        </template>
        <template #item-mobile_number="item">{{ item.mobile_number || '—' }}</template>
        <template #item-businesses="item">
            <span v-for="name in item.businesses" :key="name" class="rm-chip">{{ name }}</span>
            <span v-if="!item.businesses.length">—</span>
        </template>
        <template #item-tier="item">{{ item.tier || '—' }}</template>
        <template #item-total_spent="item">{{ formatAmount(item.total_spent, locale) }}</template>
        <template #item-last_visit="item">
            <ReportCell v-if="item.last_visit" :primary="formatDate(item.last_visit.started_at, locale)"
                :secondary="formatTime(item.last_visit.started_at, locale)" />
            <span v-else>—</span>
        </template>
        <template #item-status="item">
            <StatusPill :status="item.status" />
        </template>
    </CustomerReport>
</template>
