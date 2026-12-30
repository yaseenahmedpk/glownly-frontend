<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Swal from 'sweetalert2'
import ListingPreview from '../../../components/listing/ListingPreview.vue'
import ListingStatus from '../../../components/listing/ListingStatus.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { formatDateTime } from '../../../helpers/activityLog'
import { handleApiError } from '../../../helpers/handleApiError'
import { googleMapsLink, listingForm } from '../../../helpers/listing'
import { useToast } from '../../../helpers/useToast'
import { isListingSubmission, notificationData, useUserNotifications } from '../../../helpers/userNotifications'
import {
    approveListing, getListingReview, pauseListing, requestListingChanges, resumeListing,
} from '../../../services/listingReviewService'

const NOTE_LENGTH = 500

const props = defineProps({ id: { type: [String, Number], required: true } })
const { t, te, locale } = useI18n()
const { toast } = useToast()
const router = useRouter()

const { data, loading, error: loadError, load } = useLoader(async () => (await getListingReview(props.id)).data.data, null)
const busy = ref(false)
const error = ref('')
const asking = ref(false)
const answer = reactive({ reasons: [], note: '' })

const form = computed(() => listingForm(data.value))
const review = computed(() => data.value.review)
const status = computed(() => data.value.listing.status)
const recheck = computed(() => data.value.listing.needs_recheck)
const canApprove = computed(() => status.value === 'pending' || recheck.value)
const canAsk = computed(() => ['pending', 'live', 'paused'].includes(status.value))
const address = computed(() => [
    form.value.address_line_1, form.value.address_line_2, form.value.postcode, form.value.city,
    data.value.states.find((state) => state.id === form.value.state_id)?.name,
].filter(Boolean).join(', '))

watch(() => data.value?.listing, (listing) => {
    if (!listing) return
    answer.reasons = [...listing.review_reasons]
    answer.note = listing.review_note || ''
})

watch(answer, () => {
    if (asking.value) error.value = ''
})

// The shop sent this listing again while it is open here.
useUserNotifications((notification) => {
    const isThis = isListingSubmission(notification) && notificationData(notification).listing_id === String(props.id)
    if (isThis && !asking.value && !busy.value) load()
})

const run = async (action, message) => {
    busy.value = true
    error.value = ''
    try {
        const response = await action()
        toast(t(message))
        return response.data.data
    } catch (err) {
        if (err.response?.status === 409) {
            asking.value = false
            await load()
        }
        error.value = handleApiError(err, t).map((text) => (te(text) ? t(text) : text)).join(' ')
        return null
    } finally {
        busy.value = false
    }
}

const approve = async () => {
    if (await run(() => approveListing(props.id, review.value.version), 'listing_approved')) router.push({ name: 'ListingReviews' })
}

const sendAnswer = async () => {
    if (!answer.reasons.length && !answer.note.trim()) {
        error.value = t('lr_reason_required')
        return
    }
    const sent = await run(() => requestListingChanges(props.id, {
        version: review.value.version, reasons: answer.reasons, note: answer.note.trim() || null,
    }), 'listing_changes_requested')
    if (sent) router.push({ name: 'ListingReviews' })
}

const pause = async () => {
    const { isConfirmed } = await Swal.fire({
        title: t('lr_pause_title'), text: t('lr_pause_text'), icon: 'warning', showCancelButton: true,
        confirmButtonText: t('bl_pause'), cancelButtonText: t('cancel'), confirmButtonColor: '#74509a',
    })
    if (!isConfirmed) return
    const updated = await run(() => pauseListing(props.id), 'listing_paused')
    if (updated) data.value = updated
}

const resume = async () => {
    const updated = await run(() => resumeListing(props.id), 'listing_resumed')
    if (updated) data.value = updated
}
</script>

<template>
    <StaffPage :title="data ? data.business.name : $t('lr_title')" :subtitle="data ? `${data.branch.name} · ${review.branch_code || '—'}` : ''"
        :loading="loading" :failed="Boolean(loadError)" @retry="load">
        <template #toolbar>
            <RouterLink :to="{ name: 'ListingReviews' }" class="lr-back">← {{ $t('lr_title') }}</RouterLink>
        </template>

        <div class="lr-layout">
            <div class="lr-main">
                <section class="db-card">
                    <ListingStatus :status="status" :recheck="recheck" />
                    <p v-if="recheck" class="lr-text">{{ $t('lr_recheck_text') }}</p>
                    <p v-if="status === 'paused'" class="lr-text">
                        {{ $t(data.listing.paused_by === 'owner' ? 'lr_paused_by_owner' : 'lr_paused_by_remaken') }}
                    </p>
                    <p v-if="review.reviewed_at" class="lr-text">
                        {{ $t('lr_last_review', { name: review.reviewed_by || '—', date: formatDateTime(review.reviewed_at, locale) }) }}
                    </p>
                    <div v-if="data.listing.review_reasons.length || data.listing.review_note" class="lr-previous">
                        <strong>{{ $t('lr_asked_before') }}</strong>
                        <ul>
                            <li v-for="reason in data.listing.review_reasons" :key="reason">{{ $t(`lr_reason_${reason}`) }}</li>
                            <li v-if="data.listing.review_note">{{ data.listing.review_note }}</li>
                        </ul>
                    </div>

                    <form v-if="asking" class="lr-ask" novalidate @submit.prevent="sendAnswer">
                        <fieldset>
                            <legend>{{ $t('lr_what_to_change') }}</legend>
                            <label v-for="reason in review.reasons" :key="reason">
                                <input v-model="answer.reasons" type="checkbox" :value="reason" />
                                <span>{{ $t(`lr_reason_${reason}`) }}</span>
                            </label>
                        </fieldset>
                        <div class="sf-field">
                            <label for="lr-note">{{ $t('lr_note') }}</label>
                            <textarea id="lr-note" v-model="answer.note" class="sf-control" rows="3" :maxlength="NOTE_LENGTH"></textarea>
                        </div>
                        <p v-if="status !== 'pending'" class="lr-text">{{ $t('lr_ask_hides') }}</p>
                    </form>

                    <p v-if="error" class="lr-error" role="alert">{{ error }}</p>
                    <div class="lr-actions">
                        <template v-if="asking">
                            <button type="button" class="btn btn-primary" :disabled="busy" @click="sendAnswer">{{ $t('lr_send_to_owner') }}</button>
                            <button type="button" class="btn btn-outline-primary" :disabled="busy" @click="asking = false; error = ''">{{ $t('cancel') }}</button>
                        </template>
                        <template v-else>
                            <button v-if="canApprove" type="button" class="btn btn-primary" :disabled="busy" @click="approve">
                                {{ $t(status === 'pending' ? 'lr_approve' : 'lr_mark_checked') }}
                            </button>
                            <button v-if="canAsk" type="button" class="btn btn-outline-primary" :disabled="busy" @click="asking = true">
                                {{ $t('lr_ask') }}
                            </button>
                            <button v-if="status === 'live' || (status === 'paused' && data.listing.paused_by === 'owner')" type="button"
                                class="btn btn-outline-primary" :disabled="busy" @click="pause">{{ $t('bl_pause') }}</button>
                            <button v-if="status === 'paused' && data.listing.paused_by === 'remaken'" type="button"
                                class="btn btn-outline-primary" :disabled="busy" @click="resume">{{ $t('bl_resume') }}</button>
                        </template>
                    </div>
                </section>

                <section class="db-card">
                    <h2>{{ $t('bl_photos') }}</h2>
                    <div class="lr-photos">
                        <a v-for="(photo, index) in data.photos" :key="photo.id" :href="photo.url" target="_blank" rel="noopener">
                            <img :src="photo.url" :alt="$t('bl_photo_number', { number: index + 1 })" />
                            <span v-if="photo.is_cover">{{ $t('bl_banner') }}</span>
                        </a>
                    </div>
                </section>

                <section class="db-card">
                    <h2>{{ $t('bl_location') }}</h2>
                    <p>{{ address }}</p>
                    <p v-if="data.branch.hides_address" class="lr-text">{{ $t('lr_address_hidden') }}</p>
                    <a v-if="form.latitude" :href="googleMapsLink(form)" target="_blank" rel="noopener">
                        {{ $t('bl_check_map') }} ({{ form.latitude }}, {{ form.longitude }})
                    </a>
                </section>

                <section v-if="review.owner" class="db-card">
                    <h2>{{ $t('lr_contact') }}</h2>
                    <p>{{ review.owner.name }}</p>
                    <p v-if="review.owner.phone"><a :href="`tel:${review.owner.phone}`">{{ review.owner.phone }}</a></p>
                    <p v-if="review.owner.email"><a :href="`mailto:${review.owner.email}`">{{ review.owner.email }}</a></p>
                    <p class="lr-text">{{ $t('lr_contact_hidden') }}</p>
                </section>
            </div>

            <aside class="lr-preview" :aria-label="$t('bl_preview')">
                <ListingPreview :listing="data" :form="form" start="shop" />
            </aside>
        </div>
    </StaffPage>
</template>

<style>
/* The theme's overflow: hidden would keep the preview from staying in view. */
.content-page:has(.lr-layout) {
    overflow: clip;
}
</style>

<style scoped>
.lr-back {
    display: inline-block;
    margin-bottom: 14px;
    color: #5d3f7d;
    font-size: 14px;
    font-weight: 600;
}

.lr-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    align-items: start;
    gap: 24px;
}

.lr-main {
    display: grid;
    gap: 16px;
    min-width: 0;
    overflow-wrap: anywhere;
}

.lr-main h2 {
    margin: 0 0 10px;
    color: inherit;
    font-family: inherit;
    font-size: 17px;
    font-weight: 700;
}

.lr-main section > p {
    margin: 0 0 6px;
    font-size: 14px;
}

.lr-main section a {
    color: #5d3f7d;
    font-size: 14px;
    font-weight: 600;
}

.lr-main .lr-text {
    margin: 8px 0 0;
    color: #665e70;
    font-size: 14px;
}

.lr-main .lr-error {
    margin: 12px 0 0;
    color: #b3261e;
    font-weight: 600;
}

.lr-previous {
    margin-top: 12px;
    padding: 10px 14px;
    border: 1px solid #ecd9a6;
    border-radius: 10px;
    background: #fff9ea;
    color: #5f4606;
    font-size: 14px;
}

.lr-previous ul {
    margin: 4px 0 0;
    padding-left: 18px;
}

.lr-ask {
    margin-top: 16px;
}

.lr-ask fieldset {
    margin: 0 0 12px;
    padding: 0;
    border: 0;
}

.lr-ask legend {
    margin-bottom: 8px;
    font-size: 15px;
    font-weight: 700;
}

.lr-ask fieldset label {
    display: flex;
    gap: 8px;
    margin: 0 0 8px;
    font-size: 14px;
    cursor: pointer;
}

.lr-ask fieldset input {
    flex: none;
    width: 18px;
    height: 18px;
    accent-color: #74509a;
}

.lr-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 16px;
}

.lr-photos {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
}

.lr-photos a {
    position: relative;
}

.lr-photos img {
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: 12px;
    object-fit: cover;
}

.lr-photos span {
    position: absolute;
    top: 8px;
    left: 8px;
    padding: 3px 10px;
    border-radius: 999px;
    background: #ece5f5;
    color: #5d3f7d;
    font-size: 12px;
}

.lr-preview {
    position: sticky;
    top: 96px;
}

@media (max-width: 1199px) {
    .lr-layout {
        grid-template-columns: minmax(0, 1fr);
    }

    .lr-preview {
        position: static;
    }
}
</style>
