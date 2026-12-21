<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import FactList from '../../../components/admin/FactList.vue'
import FormDialog from '../../../components/manage/FormDialog.vue'
import StatRow from '../../../components/manage/StatRow.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getBusinessDetails, updateBusinessDetails, updateBusinessFeatures } from '../../../services/superAdminService'
import { handleApiError } from '../../../helpers/handleApiError'
import { formatDate } from '../../../helpers/activityLog'
import { formatMoney } from '../../../helpers/staffSelf'
import { useToast } from '../../../helpers/useToast'

const SUBSCRIPTION_STATUSES = ['active', 'trial', 'expired', 'cancelled']
const PAYMENT_STATUSES = ['paid', 'pending', 'failed', 'free']

const props = defineProps({ id: { type: String, required: true } })
const { t, locale } = useI18n()
const { toast } = useToast()
const options = ref({})
// '' | business | subscription. The edit button in the list opens the form straight away.
const editing = ref(useRoute().query.edit ? 'business' : '')

const { data: business, loading, error, load } = useLoader(async () => {
    const { data } = await getBusinessDetails(props.id)
    options.value = data.options
    return data.data
}, null)

const subscription = computed(() => business.value.subscription)
const day = (value) => value && formatDate(value, locale.value)
const labelled = (prefix, values) => values.map((value) => ({ value, label: t(`${prefix}_${value}`) }))
const labelOf = (list, value) => list.find((option) => option.value === value)?.label ?? value
const accountTypes = computed(() => [{ value: 1, label: t('sa_independent') }, { value: 2, label: t('sa_team') }])
const serviceTypes = computed(() => [{ value: 1, label: t('sa_physical') }, { value: 2, label: t('sa_mobile') }])
const subscriptionStatuses = computed(() => labelled('sa_sub', SUBSCRIPTION_STATUSES))
const paymentStatuses = computed(() => labelled('sa_pay', PAYMENT_STATUSES))

const stats = computed(() => {
    const { counts } = business.value
    return [
        { label: t('branches'), value: counts.branches },
        { label: t('staff'), value: counts.staff },
        { label: t('services'), value: counts.services },
        { label: t('customers'), value: counts.customers },
        { label: t('cr_visits'), value: counts.visits },
    ]
})
const businessFacts = computed(() => {
    const shop = business.value
    return [
        { label: t('sa_owner'), value: shop.owner?.name },
        { label: t('email'), value: shop.owner?.email },
        { label: t('mobile_number'), value: shop.owner?.mobile_number },
        { label: t('sa_account_type'), value: labelOf(accountTypes.value, shop.account_type) },
        { label: t('sa_service_type'), value: labelOf(serviceTypes.value, shop.service_type) },
        { label: t('sa_categories'), value: shop.categories.map((category) => category.name).join(', ') },
        { label: t('address'), value: [shop.address, shop.city, shop.state_name, shop.country_name].filter(Boolean).join(', ') },
        { label: t('website'), value: shop.website },
        { label: t('timezone'), value: shop.timezone_name },
        { label: t('currency'), value: shop.currency?.currency },
        { label: t('sa_registered_on'), value: day(shop.created_at) },
    ]
})
const subscriptionFacts = computed(() => {
    const plan = subscription.value
    const limits = (plan.package ? ['branches', 'staff', 'services', 'customers'] : [])
        .map((key) => ({ label: t(`sa_max_${key}`), value: plan.package[`max_${key}`] ?? t('sa_no_limit') }))
    return [
        { label: t('sa_package'), value: plan.package?.name },
        { label: t('status'), value: labelOf(subscriptionStatuses.value, plan.status) },
        { label: t('sa_payment'), value: labelOf(paymentStatuses.value, plan.payment_status) },
        { label: t('price'), value: formatMoney(plan.amount, locale.value) },
        { label: t('start_date'), value: day(plan.start_date) },
        { label: t('end_date'), value: day(plan.end_date) },
        ...limits,
    ]
})
const branchHeaders = computed(() => [
    { text: t('branch'), value: 'name' },
    { text: t('city'), value: 'city' },
    { text: t('mobile_number'), value: 'phone' },
    { text: t('status'), value: 'status' },
])
const serviceHeaders = computed(() => [
    { text: t('name'), value: 'name' },
    { text: t('category'), value: 'category' },
    { text: t('price'), value: 'price' },
    { text: t('sa_minutes'), value: 'duration_minutes' },
    { text: t('status'), value: 'is_active' },
])
const servicePrice = (value) => (value == null
    ? '—' : formatMoney(value, locale.value, business.value.currency?.currency_symbol))

const pick = (list = [], text = 'name') => list.map((row) => ({ value: row.id, label: row[text] }))
// Only some countries have states.
const statesOf = (form) => pick((options.value.states ?? []).filter((state) => state.country_id === form.country_id))
const businessFields = computed(() => [
    { key: 'business_name', label: t('business_name'), type: 'text', required: true },
    { key: 'status', label: t('active'), type: 'switch' },
    { key: 'categories', label: t('sa_categories'), type: 'checks', required: true, options: pick(options.value.categories) },
    { key: 'account_type', label: t('sa_account_type'), type: 'select', required: true, options: accountTypes.value },
    { key: 'service_type', label: t('sa_service_type'), type: 'select', required: true, options: serviceTypes.value },
    { key: 'country_id', label: t('country'), type: 'select', required: true, options: pick(options.value.countries) },
    { key: 'state_id', label: t('state'), type: 'select', required: true, options: statesOf, show: (form) => statesOf(form).length > 0 },
    { key: 'city', label: t('city'), type: 'text', required: !!business.value.city },
    { key: 'address', label: t('address'), type: 'text', required: !!business.value.address },
    { key: 'website', label: t('website'), type: 'url' },
    { key: 'timezone_id', label: t('timezone'), type: 'select', required: true, options: pick(options.value.timezones, 'label') },
    { key: 'currency_id', label: t('currency'), type: 'select', options: pick(options.value.currencies, 'currency') },
])
const subscriptionFields = computed(() => [
    { key: 'package_id', label: t('sa_package'), type: 'select', required: true, options: pick(options.value.packages) },
    { key: 'subscription_status', label: t('status'), type: 'select', fallback: 'active', options: subscriptionStatuses.value },
    { key: 'payment_status', label: t('sa_payment'), type: 'select', fallback: 'pending', options: paymentStatuses.value },
    { key: 'start_date', label: t('start_date'), type: 'date', required: true },
    { key: 'end_date', label: t('end_date'), hint: t('sa_end_date_hint'), type: 'date' },
])

const dialog = computed(() => {
    const shop = business.value
    const plan = shop.subscription
    return editing.value === 'business'
        ? {
            title: t('sa_edit_business'),
            fields: businessFields.value,
            values: { ...shop, categories: shop.categories.map((category) => category.id) },
        }
        : {
            title: t('sa_subscription'),
            fields: subscriptionFields.value,
            values: plan ? {
                ...plan,
                subscription_status: plan.status,
                start_date: plan.start_date?.slice(0, 10),
                end_date: plan.end_date?.slice(0, 10),
            } : {},
        }
})
const featureDraft = reactive({})
const savingFeatures = ref(false)
watch(business, (shop) => {
    for (const feature of shop?.features ?? []) featureDraft[feature.id] = feature.state
}, { immediate: true })
const featureStates = computed(() => [
    { value: 'inherit', label: t('pk_state_inherit') },
    { value: 'on', label: t('pk_state_on') },
    { value: 'off', label: t('pk_state_off') },
])
const featureHeaders = computed(() => [
    { text: t('pk_feature'), value: 'name' },
    { text: t('sa_package'), value: 'in_package' },
    { text: t('pk_setting'), value: 'state' },
    { text: t('pk_result'), value: 'enabled' },
])
const featureEnabled = (feature) => {
    const state = featureDraft[feature.id]
    if (!feature.is_active) return false
    return state === 'inherit' ? feature.in_package : state === 'on'
}
const featureChanges = computed(() => (business.value?.features ?? [])
    .filter((feature) => featureDraft[feature.id] !== feature.state)
    .map((feature) => ({ feature_id: feature.id, state: featureDraft[feature.id] })))
const resetFeatures = () => {
    for (const feature of business.value.features) featureDraft[feature.id] = feature.state
}
const saveFeatures = async () => {
    if (!featureChanges.value.length || savingFeatures.value) return
    savingFeatures.value = true
    try {
        const { data } = await updateBusinessFeatures(props.id, featureChanges.value)
        business.value.features = data.data
        resetFeatures()
        toast(t('mg_saved'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error', 5000)
    } finally {
        savingFeatures.value = false
    }
}

const save = (form) => {
    const payload = { ...form }
    if (editing.value === 'business') {
        // Left out while still empty: the API only accepts these with a value.
        if (!statesOf(payload).length) delete payload.state_id
        for (const key of ['city', 'address']) if (!payload[key]) delete payload[key]
    }
    return updateBusinessDetails(props.id, payload)
}
const onSaved = () => {
    editing.value = ''
    toast(t('mg_saved'))
    load()
}
</script>

<template>
    <StaffPage :title="business?.business_name || $t('sa_business')" :loading="loading && !business" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar"><RouterLink to="/businesses">{{ $t('all_businesses') }}</RouterLink></div>
        </template>
        <StatRow :stats="stats" />
        <div class="sf-columns is-even">
            <section class="db-card">
                <div class="db-card-head">
                    <h2>{{ $t('sa_business') }}</h2>
                    <div class="sf-row-actions">
                        <span class="rm-pill" :class="business.status ? 'is-success' : 'is-danger'">
                            {{ $t(business.status ? 'active' : 'inactive') }}
                        </span>
                        <button type="button" class="btn btn-sm btn-outline-primary" @click="editing = 'business'">{{ $t('edit') }}</button>
                    </div>
                </div>
                <FactList :facts="businessFacts" />
            </section>
            <section class="db-card">
                <div class="db-card-head">
                    <h2>{{ $t('sa_subscription') }}</h2>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="editing = 'subscription'">
                        {{ $t(subscription ? 'edit' : 'sa_add_subscription') }}
                    </button>
                </div>
                <p v-if="!subscription" class="mb-0">{{ $t('sa_no_subscription') }}</p>
                <template v-else>
                    <FactList :facts="subscriptionFacts" />
                    <div v-if="subscription.package?.features.length" class="mt-3">
                        <span v-for="feature in subscription.package.features" :key="feature.key" class="rm-chip">{{ feature.name }}</span>
                    </div>
                </template>
            </section>
        </div>

        <section class="db-card mt-3">
            <div class="db-card-head">
                <div>
                    <h2>{{ $t('pk_business_features') }}</h2>
                    <p class="sf-sub mb-0">{{ $t('pk_business_features_hint') }}</p>
                </div>
                <div class="sf-row-actions">
                    <button v-if="featureChanges.length" type="button" class="btn btn-sm btn-light" :disabled="savingFeatures"
                        @click="resetFeatures">{{ $t('cancel') }}</button>
                    <button type="button" class="btn btn-sm btn-primary" :disabled="!featureChanges.length || savingFeatures"
                        @click="saveFeatures">{{ $t('save') }}</button>
                </div>
            </div>
            <StaffTable :headers="featureHeaders" :items="business.features" :empty-message="$t('pk_no_features')">
                <template #item-name="item">
                    <span class="rm-cell-main">{{ item.name }}</span>
                    <span v-if="!item.is_active" class="sf-sub">{{ $t('pk_feature_off_everywhere') }}</span>
                </template>
                <template #item-in_package="item">
                    <span class="rm-pill" :class="item.in_package ? 'is-success' : ''">
                        {{ $t(item.in_package ? 'pk_included' : 'pk_not_included') }}
                    </span>
                </template>
                <template #item-state="item">
                    <select v-model="featureDraft[item.id]" class="sf-control" :aria-label="$t('pk_setting') + ': ' + item.name">
                        <option v-for="option in featureStates" :key="option.value" :value="option.value">{{ option.label }}</option>
                    </select>
                </template>
                <template #item-enabled="item">
                    <span class="rm-pill" :class="featureEnabled(item) ? 'is-success' : 'is-danger'">
                        {{ $t(featureEnabled(item) ? 'pk_enabled' : 'pk_disabled') }}
                    </span>
                </template>
            </StaffTable>
        </section>

        <h2 class="sf-section">{{ $t('branches') }}</h2>
        <StaffTable :headers="branchHeaders" :items="business.branches" :empty-message="$t('no_data_found')">
            <template #item-name="item">
                <span class="rm-cell-main">{{ item.name }}</span>
                <span v-if="item.is_main_branch" class="sf-sub">{{ $t('sa_main_branch') }}</span>
            </template>
            <template #item-city="item">{{ item.city || '—' }}</template>
            <template #item-phone="item">{{ item.phone || '—' }}</template>
            <template #item-status="item">
                <span class="rm-pill" :class="Number(item.status) ? 'is-success' : 'is-danger'">
                    {{ $t(Number(item.status) ? 'active' : 'inactive') }}
                </span>
            </template>
        </StaffTable>

        <h2 class="sf-section">{{ $t('services') }}</h2>
        <StaffTable :headers="serviceHeaders" :items="business.services" :empty-message="$t('no_data_found')">
            <template #item-name="item"><span class="rm-cell-main">{{ item.name }}</span></template>
            <template #item-category="item">{{ item.category || '—' }}</template>
            <template #item-price="item">{{ servicePrice(item.price) }}</template>
            <template #item-duration_minutes="item">{{ item.duration_minutes ?? '—' }}</template>
            <template #item-is_active="item">
                <span class="rm-pill" :class="item.is_active ? 'is-success' : 'is-danger'">
                    {{ $t(item.is_active ? 'active' : 'inactive') }}
                </span>
            </template>
        </StaffTable>

        <FormDialog v-if="editing" :key="editing" :title="dialog.title" :fields="dialog.fields" :values="dialog.values"
            :save="save" @close="editing = ''" @saved="onSaved" />
    </StaffPage>
</template>
