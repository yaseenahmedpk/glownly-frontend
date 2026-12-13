<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import EntityList from '../../../components/manage/EntityList.vue'
import { getBusinessOptions } from '../../../services/branchService'
import { deleteCustomerTier, getCustomerTiers, saveCustomerTier } from '../../../services/superAdminService'

const { t, locale } = useI18n()
const businesses = ref([])

const headers = computed(() => [
    { text: t('cr_tier'), value: 'name' },
    { text: t('mg_applies_to'), value: 'business_id' },
    { text: t('sa_lifetime_points'), value: 'min_lifetime_points' },
    { text: t('status'), value: 'is_active' },
])
const fields = () => [
    { key: 'name', label: t('name'), type: 'text', required: true },
    {
        key: 'business_id', label: t('mg_applies_to'), type: 'select',
        options: [
            { value: null, label: t('all_businesses') },
            ...businesses.value.map((business) => ({ value: business.id, label: business.business_name })),
        ],
    },
    { key: 'min_lifetime_points', label: t('sa_points_from'), type: 'number', min: 0, required: true },
    {
        key: 'max_lifetime_points', label: t('sa_points_to'), hint: t('sa_points_to_hint'), type: 'number',
        min: (form) => Number(form.min_lifetime_points) || 0,
    },
    { key: 'sort_order', label: t('sa_list_order'), hint: t('sa_list_order_hint'), type: 'number', min: 0, fallback: 0, required: true },
    { key: 'is_active', label: t('active'), type: 'switch', fallback: 1 },
]
const fetchRows = async () => {
    const [tiers, options] = await Promise.all([getCustomerTiers(), getBusinessOptions()])
    businesses.value = options.data.data
    return tiers.data.customer_tiers
}
// The API wants a slug for a new tier; an existing one keeps its own.
const slugOf = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || `tier-${Date.now()}`
const save = (id, payload) => saveCustomerTier(id, id ? payload : { ...payload, slug: slugOf(payload.name) })
const businessName = (id) => businesses.value.find((business) => business.id === id)?.business_name ?? `#${id}`
const points = (value) => Number(value).toLocaleString(locale.value)
</script>

<template>
    <EntityList :title="$t('sa_customer_tiers')" :subtitle="$t('sa_customer_tiers_subtitle')" :add-label="$t('sa_add_tier')"
        :empty-message="$t('sa_no_tiers')" :delete-confirm="$t('sa_delete_tier_confirm')" :headers="headers"
        :fields="fields" :name-of="(row) => row.name" :fetch-rows="fetchRows" :save="save" :remove="deleteCustomerTier">
        <template #item-name="item"><span class="rm-cell-main">{{ item.name }}</span></template>
        <template #item-business_id="item">{{ item.business_id ? businessName(item.business_id) : $t('all_businesses') }}</template>
        <template #item-min_lifetime_points="item">
            {{ points(item.min_lifetime_points) }}{{ item.max_lifetime_points === null ? '+' : ` – ${points(item.max_lifetime_points)}` }}
        </template>
        <template #item-is_active="item">
            <span class="rm-pill" :class="Number(item.is_active) ? 'is-success' : 'is-danger'">
                {{ $t(Number(item.is_active) ? 'active' : 'inactive') }}
            </span>
        </template>
    </EntityList>
</template>
