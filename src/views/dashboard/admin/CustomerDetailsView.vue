<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import FactList from '../../../components/admin/FactList.vue'
import VisitDialog from '../../../components/admin/VisitDialog.vue'
import StatusPill from '../../../components/customers/StatusPill.vue'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getCustomerProfile } from '../../../services/superAdminService'
import { formatDate, formatTime } from '../../../helpers/activityLog'
import { formatAmount } from '../../../helpers/customerReport'

const props = defineProps({ id: { type: String, required: true } })
const { t, locale } = useI18n()
const viewing = ref(null)

const { data: customer, loading, error, load } = useLoader(
    async () => (await getCustomerProfile(props.id)).data.data, null)

const amount = (value) => formatAmount(value, locale.value)
const profile = computed(() => customer.value?.basic_details)
const stats = computed(() => [
    { label: t('cr_visits'), value: customer.value.summary.total_visits },
    { label: t('cr_total_spent'), value: amount(customer.value.summary.total_spent) },
    { label: t('sa_points_balance'), value: profile.value.total_available_points },
    { label: t('sa_lifetime_points'), value: profile.value.lifetime_points },
])
const facts = computed(() => [
    { label: t('mobile_number'), value: profile.value.mobile_number },
    { label: t('email'), value: profile.value.email },
    { label: t('cr_tier'), value: profile.value.tier },
    { label: t('sf_member_since'), value: formatDate(profile.value.member_since, locale.value) },
    { label: t('cr_status_completed'), value: customer.value.summary.completed },
    { label: t('cr_status_cancelled'), value: customer.value.summary.cancelled },
])
const businessHeaders = computed(() => [
    { text: t('business_name'), value: 'business_name' },
    { text: t('cr_visits'), value: 'visits' },
    { text: t('cr_total_spent'), value: 'total_spent' },
    { text: t('cr_last_visit'), value: 'last_visit_at' },
])
const visitHeaders = computed(() => [
    { text: t('cr_date'), value: 'started_at' },
    { text: t('cr_business_branch'), value: 'business_name' },
    { text: t('staff'), value: 'staff_name' },
    { text: t('cr_paid'), value: 'final_amount' },
    { text: t('cr_points'), value: 'points_earned' },
    { text: t('status'), value: 'status' },
    { text: '', value: 'actions' },
])
</script>

<template>
    <StaffPage :title="profile?.full_name || $t('cr_customer')" :loading="loading && !customer" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar"><RouterLink to="/customers">{{ $t('mg_all_customers') }}</RouterLink></div>
        </template>
        <StatRow :stats="stats" />
        <section class="db-card">
            <div class="db-card-head"><h2>{{ $t('sa_profile') }}</h2><StatusPill :status="profile.status" /></div>
            <FactList :facts="facts" />
        </section>

        <h2 class="sf-section">{{ $t('cr_businesses') }}</h2>
        <StaffTable :headers="businessHeaders" :items="customer.businesses" :empty-message="$t('sa_no_visits')">
            <template #item-business_name="item">
                <RouterLink :to="`/businesses/${item.business_id}`">{{ item.business_name || `#${item.business_id}` }}</RouterLink>
            </template>
            <template #item-total_spent="item">{{ amount(item.total_spent) }}</template>
            <template #item-last_visit_at="item">{{ formatDate(item.last_visit_at, locale) }}</template>
        </StaffTable>

        <h2 class="sf-section">{{ $t('cr_visits') }}</h2>
        <StaffTable :headers="visitHeaders" :items="customer.visit_history" :empty-message="$t('sa_no_visits')">
            <template #item-started_at="item">
                {{ formatDate(item.started_at, locale) }}<span class="sf-sub">{{ formatTime(item.started_at, locale) }}</span>
            </template>
            <template #item-business_name="item">
                {{ item.business_name }}<span class="sf-sub">{{ item.branch_name }}</span>
            </template>
            <template #item-staff_name="item">{{ item.staff_name || '—' }}</template>
            <template #item-final_amount="item">{{ item.final_amount == null ? '—' : amount(item.final_amount) }}</template>
            <template #item-points_earned="item">{{ item.points_earned ?? '—' }}</template>
            <template #item-status="item"><StatusPill :status="item.status" /></template>
            <template #item-actions="item">
                <button type="button" class="btn btn-sm btn-outline-primary" @click="viewing = { ...item }">{{ $t('view') }}</button>
            </template>
        </StaffTable>
        <VisitDialog v-if="viewing" :visit="viewing" @close="viewing = null" />
    </StaffPage>
</template>
