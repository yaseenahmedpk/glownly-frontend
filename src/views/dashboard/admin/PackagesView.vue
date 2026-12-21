<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import EntityList from '../../../components/manage/EntityList.vue'
import { deletePackage, getPackages, savePackage } from '../../../services/superAdminService'
import { formatMoney } from '../../../helpers/staffSelf'

const LIMITS = ['branches', 'staff', 'services', 'customers']
const MAX_QUOTA = 1000000
const DEFAULT_QUOTA = 10

const { t, locale } = useI18n()
const features = ref([])

const headers = computed(() => [
    { text: t('sa_package'), value: 'name' },
    { text: t('price'), value: 'price' },
    { text: t('pk_limits'), value: 'max_staff' },
    { text: t('pk_features'), value: 'features' },
    { text: t('businesses'), value: 'businesses_count' },
    { text: t('status'), value: 'is_active' },
])
const meteredFeatures = computed(() => features.value.filter((feature) => feature.is_metered))
const quotaKey = (feature) => `quota_${feature.id}`
const fields = (row) => [
    { key: 'name', label: t('name'), type: 'text', required: true },
    { key: 'description', label: t('description'), type: 'textarea' },
    { key: 'price', label: t('price'), type: 'number', min: 0, step: '0.01', required: true, fallback: 0 },
    {
        key: 'billing_cycle', label: t('pk_billing_cycle'), type: 'select', required: true, fallback: 'monthly',
        options: [{ value: 'monthly', label: t('pk_monthly') }, { value: 'yearly', label: t('pk_yearly') }],
    },
    { key: 'trial_days', label: t('pk_trial_days'), type: 'number', min: 0, max: 365, fallback: 0, required: true },
    ...LIMITS.map((key) => ({ key: `max_${key}`, label: t(`sa_max_${key}`), hint: t('pk_limit_hint'), type: 'number', min: 0 })),
    {
        key: 'feature_ids', label: t('pk_features'), type: 'checks',
        options: features.value.map((feature) => ({
            value: feature.id,
            label: feature.is_active ? feature.name : `${feature.name} (${t('inactive')})`,
        })),
    },
    ...meteredFeatures.value.map((feature) => ({
        key: quotaKey(feature), label: t('pk_quota_field', { name: feature.name }), hint: t('pk_limit_hint'),
        type: 'number', min: 1, max: MAX_QUOTA, step: 1,
        fallback: row?.feature_ids.includes(feature.id) ? null : DEFAULT_QUOTA,
        show: (form) => form.feature_ids.includes(feature.id),
    })),
    { key: 'sort_order', label: t('sa_list_order'), hint: t('sa_list_order_hint'), type: 'number', min: 0, fallback: 0, required: true },
    { key: 'is_free', label: t('pk_is_free'), type: 'switch', fallback: 0 },
    { key: 'is_active', label: t('active'), hint: t('pk_active_hint'), type: 'switch', fallback: 1 },
]
const fetchRows = async () => {
    const { data } = await getPackages()
    features.value = data.features
    return data.data.map((row) => ({
        ...row,
        ...Object.fromEntries(row.features.map((feature) => [quotaKey(feature), feature.monthly_quota])),
    }))
}
const save = (id, form) => {
    const payload = { ...form, feature_quotas: {} }
    for (const feature of meteredFeatures.value) {
        const key = quotaKey(feature)
        if (form.feature_ids.includes(feature.id)) payload.feature_quotas[feature.id] = form[key] === '' ? null : form[key]
        delete payload[key]
    }
    return savePackage(id, payload)
}
const isMetered = (feature) => meteredFeatures.value.some((item) => item.id === feature.id)
const quotaText = (quota) => (quota == null
    ? t('pk_quota_unlimited_short') : t('pk_quota_per_month', { count: Number(quota).toLocaleString(locale.value) }))
const price = (row) => `${formatMoney(row.price, locale.value)} / ${t(row.billing_cycle === 'yearly' ? 'pk_year' : 'pk_month')}`
const limit = (value) => (value === null || value === undefined ? '∞' : Number(value).toLocaleString(locale.value))
</script>

<template>
    <EntityList :title="$t('pk_packages')" :subtitle="$t('pk_packages_subtitle')" :add-label="$t('pk_add_package')"
        :empty-message="$t('pk_no_packages')" :delete-confirm="$t('pk_delete_package_confirm')" :headers="headers"
        :fields="fields" :name-of="(row) => row.name" :fetch-rows="fetchRows" :save="save" :remove="deletePackage">
        <template #item-name="item">
            <span class="rm-cell-main">{{ item.name }}</span>
            <span v-if="item.is_default_free" class="sf-sub">{{ $t('pk_signup_package') }}</span>
            <span v-else-if="item.description" class="sf-sub">{{ item.description }}</span>
        </template>
        <template #item-price="item">
            {{ item.is_free ? $t('pk_free') : price(item) }}
            <span v-if="item.trial_days" class="sf-sub">{{ $t('pk_trial_label', { days: item.trial_days }) }}</span>
        </template>
        <template #item-max_staff="item">
            <span class="sf-sub">
                {{ $t('branches') }} {{ limit(item.max_branches) }} · {{ $t('staff') }} {{ limit(item.max_staff) }}<br />
                {{ $t('services') }} {{ limit(item.max_services) }} · {{ $t('customers') }} {{ limit(item.max_customers) }}
            </span>
        </template>
        <template #item-features="item">
            <span v-for="feature in item.features" :key="feature.id" class="rm-chip">
                {{ feature.name }}<template v-if="isMetered(feature)"> · {{ quotaText(feature.monthly_quota) }}</template>
            </span>
            <span v-if="!item.features.length">—</span>
        </template>
        <template #item-is_active="item">
            <span class="rm-pill" :class="item.is_active ? 'is-success' : 'is-danger'">
                {{ $t(item.is_active ? 'active' : 'inactive') }}
            </span>
        </template>
    </EntityList>
</template>
