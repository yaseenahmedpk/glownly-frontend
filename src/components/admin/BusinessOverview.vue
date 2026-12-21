<script setup>
/** Top of the business page: headline numbers, business profile and subscription. */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { formatDate, initials } from '../../helpers/activityLog'
import { formatMoney } from '../../helpers/staffSelf'

const DAY = 24 * 60 * 60 * 1000
const STATUS_TONES = { active: 'is-success', trial: 'is-warning', expired: 'is-danger', cancelled: 'is-danger' }
const PAYMENT_TONES = { paid: 'is-success', free: 'is-success', pending: 'is-warning', failed: 'is-danger' }

const props = defineProps({ business: { type: Object, required: true } })
defineEmits(['edit'])
const { t, te, locale } = useI18n()

const plan = computed(() => props.business.subscription)
const day = (value) => value && formatDate(value, locale.value)
const number = (value) => Number(value ?? 0).toLocaleString(locale.value)
const labelOf = (prefix, value) => (te(`${prefix}_${value}`) ? t(`${prefix}_${value}`) : value)

const stats = computed(() => {
    const { counts } = props.business
    const limits = plan.value?.package
    const limitText = (key) => {
        if (!limits) return ''
        const limit = limits[`max_${key}`]
        return limit === null || limit === undefined ? t('sa_no_limit') : t('sa_plan_limit', { limit: number(limit) })
    }
    return [
        { key: 'branches', icon: 'branches', label: t('branches') },
        { key: 'staff', icon: 'staff', label: t('staff') },
        { key: 'services', icon: 'briefcase', label: t('services') },
        { key: 'customers', icon: 'customers', label: t('customers') },
        { key: 'visits', icon: 'calendar', label: t('cr_visits') },
    ].map((stat) => ({ ...stat, value: number(counts[stat.key]), hint: stat.key === 'visits' ? '' : limitText(stat.key) }))
})

// Typed in by the business, so only real web addresses become links.
const webLink = (value) => (/^https?:\/\//i.test(value ?? '') ? value : null)
const groups = computed(() => {
    const shop = props.business
    const { name, email, mobile_number: phone } = shop.owner ?? {}
    return [
        {
            title: t('sa_contact'),
            rows: [
                { label: t('sa_owner'), value: name },
                { label: t('email'), value: email, href: email && `mailto:${email}` },
                { label: t('mobile_number'), value: phone, href: phone && `tel:${phone}` },
                { label: t('website'), value: shop.website, href: webLink(shop.website), external: true },
                { label: t('address'), value: [shop.address, shop.city, shop.state_name, shop.country_name].filter(Boolean).join(', ') },
            ],
        },
        {
            title: t('sa_profile'),
            rows: [
                { label: t('sa_account_type'), value: { 1: t('sa_independent'), 2: t('sa_team') }[shop.account_type] ?? shop.account_type },
                { label: t('sa_service_type'), value: { 1: t('sa_physical'), 2: t('sa_mobile') }[shop.service_type] ?? shop.service_type },
                { label: t('timezone'), value: shop.timezone_name },
                { label: t('currency'), value: shop.currency?.currency },
                { label: t('sa_registered_on'), value: day(shop.created_at) },
            ],
        },
    ]
})

// How far through its dates the subscription is; null when it has no end.
const period = computed(() => {
    const start = new Date(plan.value?.start_date ?? NaN).getTime()
    const end = new Date(plan.value?.end_date ?? NaN).getTime()
    if (!(end > start)) return null
    const now = Date.now()
    const left = Math.ceil((end - now) / DAY)
    return {
        percent: Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)),
        text: left > 0 ? t('sa_days_left', left) : t('sa_period_ended'),
    }
})
</script>

<template>
    <dl class="bo-stats db-card">
        <div v-for="stat in stats" :key="stat.key" class="bo-stat">
            <span class="bo-stat-icon"><AppIcon :name="stat.icon" /></span>
            <dt>{{ stat.label }}</dt>
            <dd>{{ stat.value }}</dd>
            <dd v-if="stat.hint" class="bo-stat-hint">{{ stat.hint }}</dd>
        </div>
    </dl>

    <div class="sf-columns">
        <section class="db-card">
            <header class="bo-head">
                <span class="bo-avatar" aria-hidden="true">{{ initials(business.business_name) }}</span>
                <div class="bo-title">
                    <div class="bo-name">
                        <h2>{{ business.business_name }}</h2>
                        <span class="rm-pill" :class="business.status ? 'is-success' : 'is-danger'">
                            {{ $t(business.status ? 'active' : 'inactive') }}
                        </span>
                    </div>
                    <p v-if="business.categories.length">{{ business.categories.map((category) => category.name).join(' · ') }}</p>
                </div>
                <button type="button" class="btn btn-sm btn-outline-primary bo-edit" @click="$emit('edit', 'business')">{{ $t('edit') }}</button>
            </header>
            <div class="bo-groups">
                <div v-for="group in groups" :key="group.title">
                    <h3>{{ group.title }}</h3>
                    <dl class="bo-rows">
                        <div v-for="row in group.rows" :key="row.label">
                            <dt>{{ row.label }}</dt>
                            <dd>
                                <a v-if="row.href" :href="row.href" :target="row.external ? '_blank' : null"
                                    :rel="row.external ? 'noopener noreferrer' : null">{{ row.value }}</a>
                                <template v-else>{{ row.value || '—' }}</template>
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>
        </section>

        <section class="db-card">
            <header class="bo-head">
                <div class="bo-title"><h2>{{ $t('sa_subscription') }}</h2></div>
                <button type="button" class="btn btn-sm btn-outline-primary bo-edit" @click="$emit('edit', 'subscription')">
                    {{ $t(plan ? 'edit' : 'sa_add_subscription') }}
                </button>
            </header>
            <p v-if="!plan" class="bo-empty">{{ $t('sa_no_subscription') }}</p>
            <template v-else>
                <div class="bo-plan">
                    <div>
                        <span>{{ $t('sa_package') }}</span>
                        <strong>{{ plan.package?.name || '—' }}</strong>
                    </div>
                    <div class="is-end">
                        <span>{{ $t('price') }}</span>
                        <strong>{{ formatMoney(plan.amount, locale) }}</strong>
                    </div>
                    <div v-if="period" class="bo-period">
                        <i aria-hidden="true"><b :style="{ width: `${period.percent}%` }"></b></i>
                        <span>{{ period.text }}</span>
                    </div>
                </div>
                <dl class="bo-rows">
                    <div>
                        <dt>{{ $t('status') }}</dt>
                        <dd><span class="rm-pill" :class="STATUS_TONES[plan.status]">{{ labelOf('sa_sub', plan.status) || '—' }}</span></dd>
                    </div>
                    <div>
                        <dt>{{ $t('sa_payment') }}</dt>
                        <dd><span class="rm-pill" :class="PAYMENT_TONES[plan.payment_status]">{{ labelOf('sa_pay', plan.payment_status) || '—' }}</span></dd>
                    </div>
                    <div><dt>{{ $t('start_date') }}</dt><dd>{{ day(plan.start_date) || '—' }}</dd></div>
                    <div><dt>{{ $t('end_date') }}</dt><dd>{{ day(plan.end_date) || '—' }}</dd></div>
                </dl>
            </template>
        </section>
    </div>
</template>

<style scoped>
.bo-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0 0 16px;
  padding: 20px 0;
}

.bo-stat {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: start;
  column-gap: 14px;
  padding: 0 20px;
}

.bo-stat + .bo-stat {
  border-left: 1px solid #ebe6f0;
}

.bo-stat-icon {
  display: grid;
  grid-row: 1 / span 3;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #ece5f5;
  color: #74509a;
}

.bo-stat dt,
.bo-stat .bo-stat-hint {
  color: #665e70;
  font-size: 13px;
  font-weight: 500;
}

.bo-stat dd {
  grid-column: 2;
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.3;
}

.bo-stat .bo-stat-hint {
  font-size: 12px;
}

.bo-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.bo-avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: #74509a;
  color: #fff;
  font-size: 17px;
  font-weight: 700;
}

.bo-title {
  flex: 1;
  min-width: 0;
}

.bo-title h2 {
  margin: 0;
  color: inherit;
  font-size: 17px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.bo-title p {
  margin: 2px 0 0;
  color: #665e70;
  font-size: 13px;
}

.bo-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.bo-edit {
  flex: none;
  padding: 6px 16px;
}

.bo-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 40px;
}

.bo-groups h3 {
  margin: 0 0 4px;
  color: #74509a;
  font-size: 13px;
  font-weight: 700;
}

.bo-rows {
  margin: 0;
}

.bo-rows > div {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 0;
  border-bottom: 1px solid #f3eff7;
}

.bo-rows > div:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.bo-rows dt {
  flex: none;
  color: #665e70;
  font-size: 14px;
  font-weight: 400;
}

.bo-rows dd {
  min-width: 0;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.bo-rows a {
  color: #5d3f7d;
}

.bo-plan {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14px;
  margin-bottom: 8px;
  padding: 16px;
  border-radius: 12px;
  background: #f7f3fb;
}

.bo-plan span {
  display: block;
  color: #665e70;
  font-size: 13px;
}

.bo-plan strong {
  font-size: 19px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.bo-plan .is-end {
  text-align: right;
}

.bo-period {
  grid-column: 1 / -1;
}

.bo-period i {
  display: block;
  height: 6px;
  margin-bottom: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #e2d7ee;
}

.bo-period b {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #74509a;
}

.bo-empty {
  margin: 0;
  color: #665e70;
}

@media (max-width: 1199px) {
  .bo-stats {
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    row-gap: 20px;
  }

  .bo-stat + .bo-stat {
    border-left: 0;
  }

  .bo-groups {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 575px) {
  .bo-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .bo-stat {
    column-gap: 10px;
    padding: 0 14px;
  }
}
</style>
