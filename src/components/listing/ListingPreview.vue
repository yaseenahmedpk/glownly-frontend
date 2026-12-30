<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SHORT_SERVICE_LIST, WEEK, servicesByCategory, weekdayName } from '../../helpers/listing'

const props = defineProps({
    /** The listing as the API sent it. */
    listing: { type: Object, required: true },
    /** What the owner typed, saved or not. */
    form: { type: Object, required: true },
    /** What to show first: `card` or `shop`. */
    start: { type: String, default: 'card' },
})
const { t, locale } = useI18n()

const mode = ref(props.start)
const business = computed(() => props.listing.business)
const branch = computed(() => props.listing.branch)
const cover = computed(() => props.listing.photos.find((photo) => photo.is_cover))
const others = computed(() => props.listing.photos.filter((photo) => !photo.is_cover))
const initials = computed(() => business.value.name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase())

const place = computed(() => {
    const { address_line_1, address_line_2, postcode, city } = props.form
    if (branch.value.hides_address) return city
    return [address_line_1, address_line_2, [postcode, city].filter(Boolean).join(' ')].filter(Boolean).join(', ')
})
const hours = computed(() => branch.value.hours.map((shift) => `${shift.start_time} – ${shift.end_time}`).join(', '))
const closed = computed(() => {
    if (!props.form.closed_days) return ''
    if (!props.form.closed_days.length) return t('bl_open_every_day')
    const days = WEEK.filter((day) => props.form.closed_days.includes(day)).map((day) => weekdayName(day, locale.value))
    return t('bl_closed_on', { days: days.join(', ') })
})
const facts = computed(() => ['audience', 'facilities', 'payment_methods', 'languages']
    .filter((field) => props.form[field].length)
    .map((field) => ({ field, values: props.form[field].map((value) => t(`bl_${field}_${value}`)).join(', ') })))
const serviceGroups = computed(() => servicesByCategory(props.listing.services))
const price = (value) => `${business.value.currency || 'RM'} ${Number(value).toFixed(2).replace(/\.00$/, '')}`
</script>

<template>
    <div class="lp">
        <div class="sf-tabs lp-tabs">
            <button type="button" :aria-pressed="mode === 'card'" @click="mode = 'card'">{{ $t('bl_preview_card') }}</button>
            <button type="button" :aria-pressed="mode === 'shop'" @click="mode = 'shop'">{{ $t('bl_preview_shop') }}</button>
        </div>

        <div class="lp-phone">
            <div class="lp-screen" tabindex="0" role="region" :aria-label="$t('bl_preview')">
                <p v-if="mode === 'card'" class="lp-title">{{ $t('bl_preview_near') }}</p>
                <article :class="{ 'lp-card': mode === 'card' }">
                    <div class="lp-banner">
                        <img v-if="cover" :src="cover.url" alt="" />
                        <span v-else>{{ $t('bl_preview_no_photo') }}</span>
                    </div>
                    <div class="lp-head">
                        <img v-if="business.logo_url" class="lp-logo" :src="business.logo_url" alt="" />
                        <span v-else class="lp-logo">{{ initials }}</span>
                        <div>
                            <strong>{{ business.name }}</strong>
                            <span>{{ branch.name }}</span>
                        </div>
                    </div>
                    <div class="lp-text">
                        <p>
                            <template v-if="listing.rating !== null">★ {{ listing.rating }} ({{ listing.ratings_count }})</template>
                            <template v-else>{{ $t('bl_preview_new') }}</template>
                            <template v-if="business.categories.length"> · {{ business.categories.join(', ') }}</template>
                        </p>
                        <p>{{ mode === 'card' ? form.city : place }}</p>
                        <p v-if="branch.hides_address && form.service_radius_km">
                            {{ $t('bl_travels', { km: form.service_radius_km }) }}
                        </p>
                        <p v-if="hours">{{ hours }}<template v-if="closed"> · {{ closed }}</template></p>
                    </div>
                </article>

                <div v-if="mode === 'shop'" class="lp-text">
                    <p v-if="form.description" class="lp-about">{{ form.description }}</p>
                    <div v-if="others.length" class="lp-photos">
                        <img v-for="photo in others" :key="photo.id" :src="photo.url" alt="" />
                    </div>
                    <template v-if="serviceGroups.length">
                        <h3>{{ $t('services') }}</h3>
                        <component
                            :is="serviceGroups.length > 1 ? 'details' : 'div'"
                            v-for="(group, index) in serviceGroups"
                            :key="group.name"
                            class="lp-group"
                            :open="serviceGroups.length > 1 ? index === 0 || listing.services.length <= SHORT_SERVICE_LIST : undefined"
                        >
                            <summary v-if="serviceGroups.length > 1">
                                {{ group.name || $t('bl_other_services') }} ({{ group.items.length }})
                            </summary>
                            <div v-else-if="group.name" class="lp-category">{{ group.name }}</div>
                            <div v-for="service in group.items" :key="service.id" class="lp-service">
                                <span>{{ service.name }}</span>
                                <strong>{{ price(service.price) }}</strong>
                            </div>
                        </component>
                    </template>
                    <template v-if="facts.length">
                        <h3>{{ $t('bl_good_to_know') }}</h3>
                        <p v-for="fact in facts" :key="fact.field">
                            <strong>{{ $t(`bl_${fact.field}`) }}:</strong> {{ fact.values }}
                        </p>
                    </template>
                    <div class="lp-book">{{ $t('bl_preview_book') }}</div>
                </div>
            </div>
        </div>
        <p class="lp-note">{{ $t('bl_preview_note') }}</p>
    </div>
</template>

<style scoped>
.lp-tabs {
    justify-content: center;
    margin-bottom: 14px;
}

.lp-phone {
    width: 100%;
    max-width: 320px;
    margin: 0 auto;
    padding: 10px;
    border-radius: 36px;
    background: #221b2b;
}

.lp-screen {
    height: min(580px, calc(100vh - 250px));
    min-height: 380px;
    overflow-y: auto;
    border-radius: 27px;
    background: #faf8fc;
    color: #221b2b;
    font-size: 13px;
    line-height: 1.45;
    overflow-wrap: anywhere;
    scrollbar-width: none;
}

.lp-title {
    margin: 0;
    padding: 18px 16px 10px;
    font-size: 16px;
    font-weight: 700;
}

.lp-card {
    margin: 0 12px;
    padding-bottom: 12px;
    overflow: hidden;
    border: 1px solid #ebe6f0;
    border-radius: 16px;
    background: #fff;
}

.lp-banner {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    background: #ece5f5;
    color: #5d3f7d;
}

.lp-banner img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
}

.lp-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px 6px;
}

.lp-head strong,
.lp-head div span {
    display: block;
}

.lp-head strong {
    font-size: 15px;
    line-height: 1.3;
}

.lp-head div span,
.lp-text p {
    color: #665e70;
}

.lp-logo {
    display: grid;
    flex: none;
    place-items: center;
    width: 42px;
    height: 42px;
    border: 1px solid #ebe6f0;
    border-radius: 12px;
    background: #fff;
    color: #5d3f7d;
    font-weight: 700;
    object-fit: cover;
}

.lp-text {
    padding: 0 14px;
}

.lp-text p {
    margin: 0 0 3px;
}

.lp-text .lp-about {
    margin: 10px 0;
    color: #221b2b;
    white-space: pre-line;
}

.lp-text h3 {
    margin: 16px 0 6px;
    color: #221b2b;
    font-size: 14px;
    font-weight: 700;
}

.lp-photos {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    margin-top: 10px;
}

.lp-photos img {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 8px;
    object-fit: cover;
}

.lp-group summary,
.lp-category {
    padding: 9px 0;
    color: #5d3f7d;
    font-weight: 700;
}

.lp-group summary {
    cursor: pointer;
}

.lp-group:not([open]) summary {
    border-bottom: 1px solid #ebe6f0;
}

.lp-service {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 7px 0;
    border-bottom: 1px solid #ebe6f0;
}

.lp-service strong {
    flex: none;
}

.lp-book {
    position: sticky;
    bottom: 10px;
    margin: 18px 0 10px;
    padding: 11px;
    border-radius: 12px;
    background: #128c4b;
    color: #fff;
    font-weight: 700;
    text-align: center;
}

.lp-note {
    margin: 10px 0 0;
    color: #665e70;
    font-size: 12px;
    text-align: center;
}
</style>
