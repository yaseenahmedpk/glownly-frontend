<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import AppIcon from '../../components/common/AppIcon.vue'
import ListingPreview from '../../components/listing/ListingPreview.vue'
import ListingStatus from '../../components/listing/ListingStatus.vue'
import StaffPage from '../../components/staff/StaffPage.vue'
import {
    addBranchPhoto, deleteBranchPhoto, getBranchListing, pauseBranchListing, resumeBranchListing, saveBranchListing,
    saveListingLogo, setBranchCover, submitBranchListing,
} from '../../services/branchListingService'
import { handleApiError } from '../../helpers/handleApiError'
import {
    IMAGE_TYPES, TICK_FIELDS, WEEK, googleMapsLink, isInMalaysia, listingForm, parseCoordinates, shrinkImage, weekdayName,
} from '../../helpers/listing'
import { useToast } from '../../helpers/useToast'
import { isListingNotification, notificationData, useUserNotifications } from '../../helpers/userNotifications'

const DESCRIPTION_LENGTH = 300
const POOR_ACCURACY_METRES = 50

const { t, te, locale } = useI18n()
const { toast } = useToast()
const branchId = useRoute().params.id

const listing = ref(null)
const loading = ref(true)
const failed = ref(false)
const form = reactive({})
const savedForm = ref('')
const busy = ref('')
const error = ref('')
const imageError = ref('')
const pinText = ref('')
const pinMessage = ref('')
const showMissing = ref(false)
const previewOpen = ref(false)

const branch = computed(() => listing.value.branch)
const dirty = computed(() => Boolean(listing.value) && JSON.stringify(form) !== savedForm.value)
const status = computed(() => listing.value?.listing.status)
// Sent or approved: it goes back to draft when a required item is missing.
const sent = computed(() => ['pending', 'live', 'paused'].includes(status.value))
const statusText = computed(() => (status.value === 'paused' && listing.value.listing.paused_by === 'remaken'
    ? 'bl_status_paused_remaken_text'
    : `bl_status_${status.value}_text`))
const pin = computed(() => (form.latitude && form.longitude ? { latitude: form.latitude, longitude: form.longitude } : null))
const checklist = computed(() => [
    { key: 'photos', done: listing.value.photos.length > 0 },
    { key: 'location', done: Boolean(pin.value && form.location_confirmed) },
    { key: 'hours', done: form.closed_days !== null && branch.value.hours.length > 0 },
    { key: 'consent', done: form.consent },
])
const done = computed(() => checklist.value.filter((item) => item.done).length)
const isMissing = (key) => showMissing.value && !checklist.value.find((item) => item.key === key).done

const fillForm = (data) => {
    listing.value = data
    Object.assign(form, listingForm(data))
    savedForm.value = JSON.stringify(form)
}

const errorText = (err) => handleApiError(err, t).map((message) => (te(message) ? t(message) : message)).join(' ')

const load = async () => {
    loading.value = true
    failed.value = false
    try {
        fillForm((await getBranchListing(branchId)).data.data)
    } catch {
        failed.value = true
    } finally {
        loading.value = false
    }
}

const save = async () => {
    const { data } = await saveBranchListing(branchId, {
        ...form,
        state_id: form.state_id || null,
        service_radius_km: form.service_radius_km || null,
        closed_days: form.closed_days,
    })
    fillForm(data.data)
}

const hasAddress = () => {
    if (form.address_line_1.trim() && form.city.trim()) return true
    error.value = t('bl_address_required')
    return false
}

const run = async (name, action, message) => {
    error.value = ''
    if (!hasAddress()) return
    busy.value = name
    try {
        await action()
        toast(t(message))
    } catch (err) {
        error.value = errorText(err)
    } finally {
        busy.value = ''
    }
}

const onSave = async () => {
    const incomplete = checklist.value.some((item) => !item.done)
    if (sent.value && incomplete && !await confirmBox(t('bl_incomplete_title'), t('bl_incomplete_text'), t('save'))) return
    await run('save', save, 'bl_saved')
}

const onSubmit = async () => {
    const missing = checklist.value.find((item) => !item.done)
    if (missing) {
        showMissing.value = true
        await nextTick()
        document.getElementById(`bl-${missing.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
    }
    await run('submit', async () => {
        await save()
        fillForm((await submitBranchListing(branchId)).data.data)
    }, 'bl_sent')
}

// Only the status changes here: what is being typed stays.
const changeStatus = async (action, message) => {
    error.value = ''
    busy.value = 'status'
    try {
        listing.value.listing = (await action(branchId)).data.data.listing
        toast(t(message))
    } catch (err) {
        error.value = errorText(err)
    } finally {
        busy.value = ''
    }
}

const onPause = async () => {
    if (await confirmBox(t('bl_pause_title'), t('bl_pause_text'), t('bl_pause'))) await changeStatus(pauseBranchListing, 'listing_paused')
}
const onResume = () => changeStatus(resumeBranchListing, 'listing_resumed')

// Remaken decided while the page is open: show it without touching what is being typed.
useUserNotifications(async (notification) => {
    if (!listing.value || !isListingNotification(notification)) return
    if (Number(notificationData(notification).branch_id) !== Number(branchId)) return
    try {
        listing.value.listing = (await getBranchListing(branchId)).data.data.listing
    } catch {
        // The notification already told the owner; the page catches up on the next load.
    }
})

// Photos and the logo are saved at once: take them over without touching what is being typed.
const changeImages = async (action) => {
    imageError.value = ''
    busy.value = 'images'
    try {
        await action((response) => {
            const { photos, business, listing: details } = response.data.data
            Object.assign(listing.value, { photos, business, listing: details })
        })
    } catch (err) {
        imageError.value = err.response || err.isAxiosError ? errorText(err) : t('bl_image_unreadable')
    } finally {
        busy.value = ''
    }
}

const pickFiles = (event) => {
    const files = [...event.target.files]
    event.target.value = ''
    if (files.every((file) => IMAGE_TYPES.includes(file.type))) return files
    imageError.value = t('bl_image_unreadable')
    return []
}

const onPhotos = (event) => {
    const files = pickFiles(event)
    if (!files.length) return
    const room = listing.value.max_photos - listing.value.photos.length
    return changeImages(async (apply) => {
        for (const file of files.slice(0, room)) {
            apply(await addBranchPhoto(branchId, await shrinkImage(file, 1600)))
        }
        if (files.length > room) imageError.value = t('listing_too_many_photos')
    })
}

const onLogo = (event) => {
    const [file] = pickFiles(event)
    if (!file) return
    return changeImages(async (apply) => apply(await saveListingLogo(branchId, await shrinkImage(file, 512, 'image/png'))))
}

const makeBanner = (photo) => changeImages(async (apply) => apply(await setBranchCover(branchId, photo.id)))

const confirmBox = async (title, text, confirmButtonText) => (await Swal.fire({
    title, text, icon: 'warning', showCancelButton: true, confirmButtonText, cancelButtonText: t('cancel'),
    confirmButtonColor: '#74509a',
})).isConfirmed

const removePhoto = async (photo) => {
    const text = sent.value && listing.value.photos.length === 1 ? t('bl_remove_last_photo') : ''
    if (!await confirmBox(t('bl_remove_photo_confirm'), text, t('bl_remove'))) return
    await changeImages(async (apply) => apply(await deleteBranchPhoto(branchId, photo.id)))
}

const setPin = (position) => {
    form.latitude = Number(position.latitude.toFixed(7))
    form.longitude = Number(position.longitude.toFixed(7))
    form.location_confirmed = false
    pinText.value = ''
    pinMessage.value = isInMalaysia(position) ? '' : t('bl_pin_outside')
}

const onPinText = () => {
    const position = parseCoordinates(pinText.value)
    if (position) setPin(position)
    else pinMessage.value = t('bl_pin_invalid')
}

const locate = () => {
    pinMessage.value = ''
    if (!navigator.geolocation) {
        pinMessage.value = t('bl_locate_failed')
        return
    }
    busy.value = 'locate'
    navigator.geolocation.getCurrentPosition(({ coords }) => {
        busy.value = ''
        setPin(coords)
        if (!pinMessage.value && coords.accuracy > POOR_ACCURACY_METRES) {
            pinMessage.value = t('bl_locate_poor', { metres: Math.round(coords.accuracy) })
        }
    }, () => {
        busy.value = ''
        pinMessage.value = t('bl_locate_failed')
    }, { enableHighAccuracy: true, timeout: 15000 })
}

const toggleDay = (day) => {
    const days = form.closed_days || []
    if (days.includes(day)) form.closed_days = days.filter((item) => item !== day)
    else if (days.length < 6) form.closed_days = [...days, day].sort()
}

const warnBeforeUnload = (event) => {
    if (dirty.value) event.preventDefault()
}

onMounted(() => {
    load()
    window.addEventListener('beforeunload', warnBeforeUnload)
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload))
onBeforeRouteLeave(() => !dirty.value || confirmBox(t('bl_leave_title'), t('bl_leave_text'), t('bl_leave')))
</script>

<template>
    <StaffPage :title="$t('bl_title')" :subtitle="listing ? `${listing.business.name} · ${branch.name}` : ''"
        :loading="loading" :failed="failed" @retry="load">
        <template #toolbar>
            <RouterLink to="/branches" class="bl-back">← {{ $t('branches') }}</RouterLink>
        </template>

        <div class="bl-layout">
            <form class="bl-form" novalidate @submit.prevent="onSave">
                <section class="db-card bl-status">
                    <div>
                        <ListingStatus :status="status" />
                        <p>{{ $t(statusText) }}</p>
                        <p v-if="listing.listing.needs_recheck">{{ $t('bl_recheck_text') }}</p>
                        <ul v-if="status === 'changes_requested'" class="bl-changes">
                            <li v-for="reason in listing.listing.review_reasons" :key="reason">{{ $t(`lr_reason_${reason}`) }}</li>
                            <li v-if="listing.listing.review_note">{{ listing.listing.review_note }}</li>
                        </ul>
                    </div>
                    <button v-if="status === 'live'" type="button" class="btn btn-outline-primary" :disabled="Boolean(busy)"
                        @click="onPause">{{ $t('bl_pause') }}</button>
                    <button v-else-if="status === 'paused' && listing.listing.paused_by === 'owner'" type="button"
                        class="btn btn-primary" :disabled="Boolean(busy)" @click="onResume">{{ $t('bl_resume') }}</button>
                    <strong v-else-if="status !== 'paused'">{{ $t('bl_progress', { done, total: checklist.length }) }}</strong>
                </section>

                <section id="bl-photos" class="db-card">
                    <h2>{{ $t('bl_photos') }}</h2>
                    <p class="bl-hint">{{ $t('bl_photos_hint', { max: listing.max_photos }) }}</p>
                    <div class="bl-photos">
                        <figure v-for="(photo, index) in listing.photos" :key="photo.id">
                            <img :src="photo.url" :alt="$t('bl_photo_number', { number: index + 1 })" />
                            <figcaption>
                                <span v-if="photo.is_cover" class="bl-badge">{{ $t('bl_banner') }}</span>
                                <button v-else type="button" :disabled="Boolean(busy)" @click="makeBanner(photo)">
                                    {{ $t('bl_use_as_banner') }}
                                </button>
                                <button type="button" class="is-danger" :disabled="Boolean(busy)"
                                    :aria-label="`${$t('bl_remove')}: ${$t('bl_photo_number', { number: index + 1 })}`"
                                    @click="removePhoto(photo)">{{ $t('bl_remove') }}</button>
                            </figcaption>
                        </figure>
                        <label v-if="listing.photos.length < listing.max_photos" class="bl-upload"
                            :class="{ 'is-busy': busy === 'images' }">
                            <AppIcon name="image" :size="26" />
                            <span>{{ $t(busy === 'images' ? 'bl_uploading' : 'bl_add_photos') }}</span>
                            <input type="file" :accept="IMAGE_TYPES.join(',')" multiple :disabled="Boolean(busy)"
                                @change="onPhotos" />
                        </label>
                    </div>
                    <p v-if="isMissing('photos')" class="bl-error" role="alert">{{ $t('bl_photos_required') }}</p>

                    <h3>{{ $t('bl_logo') }} <small>{{ $t('onboarding_optional') }}</small></h3>
                    <div class="bl-logo">
                        <img v-if="listing.business.logo_url" :src="listing.business.logo_url" :alt="$t('bl_logo')" />
                        <label v-if="listing.can_edit_logo" class="btn btn-outline-primary btn-sm mb-0 bl-file">
                            {{ $t(listing.business.logo_url ? 'bl_change_logo' : 'bl_add_logo') }}
                            <input type="file" :accept="IMAGE_TYPES.join(',')" :disabled="Boolean(busy)" @change="onLogo" />
                        </label>
                        <p class="bl-hint">{{ $t(listing.can_edit_logo ? 'bl_logo_hint' : 'bl_logo_owner_only') }}</p>
                    </div>
                    <p v-if="imageError" class="bl-error" role="alert">{{ imageError }}</p>
                </section>

                <section id="bl-location" class="db-card">
                    <h2>{{ $t(branch.hides_address ? 'bl_start_location' : 'bl_location') }}</h2>
                    <p class="bl-hint">{{ $t(branch.hides_address ? 'bl_start_location_hint' : 'bl_location_hint') }}</p>
                    <div class="bl-grid">
                        <div class="sf-field is-wide">
                            <label for="bl-address">{{ $t('onboarding_address') }}</label>
                            <input id="bl-address" v-model="form.address_line_1" class="sf-control" maxlength="255" />
                        </div>
                        <div class="sf-field is-wide">
                            <label for="bl-unit">{{ $t('bl_unit') }} {{ $t('onboarding_optional') }}</label>
                            <input id="bl-unit" v-model="form.address_line_2" class="sf-control" maxlength="255" />
                        </div>
                        <div class="sf-field">
                            <label for="bl-city">{{ $t('city') }}</label>
                            <input id="bl-city" v-model="form.city" class="sf-control" maxlength="255" />
                        </div>
                        <div class="sf-field">
                            <label for="bl-postcode">{{ $t('postcode') }}</label>
                            <input id="bl-postcode" v-model="form.postcode" class="sf-control" maxlength="20" />
                        </div>
                        <div v-if="listing.states.length" class="sf-field">
                            <label for="bl-state">{{ $t('state') }}</label>
                            <select id="bl-state" v-model="form.state_id" class="sf-control">
                                <option value="">{{ $t('onboarding_choose_state') }}</option>
                                <option v-for="state in listing.states" :key="state.id" :value="state.id">{{ state.name }}</option>
                            </select>
                        </div>
                        <div v-if="branch.hides_address" class="sf-field">
                            <label for="bl-radius">{{ $t('bl_radius') }}</label>
                            <select id="bl-radius" v-model="form.service_radius_km" class="sf-control">
                                <option value="">{{ $t('bl_choose') }}</option>
                                <option v-for="km in listing.options.service_radius_km" :key="km" :value="km">{{ km }} km</option>
                            </select>
                        </div>
                    </div>

                    <h3>{{ $t('bl_pin') }}</h3>
                    <div class="bl-pin">
                        <button type="button" class="btn btn-outline-primary" :disabled="Boolean(busy)" @click="locate">
                            {{ $t(busy === 'locate' ? 'bl_locating' : 'bl_locate') }}
                        </button>
                        <span>{{ $t('bl_or') }}</span>
                        <div class="sf-field">
                            <label for="bl-pin-text">{{ $t('bl_pin_paste') }}</label>
                            <div class="bl-paste">
                                <input id="bl-pin-text" v-model="pinText" class="sf-control" placeholder="3.1390, 101.6869"
                                    aria-describedby="bl-pin-help" @keydown.enter.prevent="onPinText" />
                                <button type="button" class="btn btn-outline-primary" :disabled="!pinText.trim()"
                                    @click="onPinText">{{ $t('bl_use') }}</button>
                            </div>
                        </div>
                    </div>
                    <p id="bl-pin-help" class="bl-hint">{{ $t('bl_pin_help') }}</p>
                    <p v-if="pinMessage" class="bl-error" role="alert">{{ pinMessage }}</p>
                    <template v-if="pin">
                        <p class="bl-position">
                            <strong>{{ form.latitude }}, {{ form.longitude }}</strong>
                            <a :href="googleMapsLink(form)" target="_blank" rel="noopener">{{ $t('bl_check_map') }}</a>
                        </p>
                        <label class="bl-tick">
                            <input v-model="form.location_confirmed" type="checkbox" />
                            <span>{{ $t(branch.hides_address ? 'bl_start_confirm' : 'bl_pin_confirm') }}</span>
                        </label>
                    </template>
                    <p v-if="!branch.hides_address" class="bl-notice">{{ $t('bl_pin_attendance') }}</p>
                    <p v-if="isMissing('location')" class="bl-error" role="alert">{{ $t('bl_location_required') }}</p>
                </section>

                <section class="db-card">
                    <h2><label for="bl-description">{{ $t('bl_about') }}</label> <small>{{ $t('onboarding_optional') }}</small></h2>
                    <textarea id="bl-description" v-model="form.description" class="sf-control" rows="4"
                        :maxlength="DESCRIPTION_LENGTH" :placeholder="$t('bl_about_example')"></textarea>
                    <p class="bl-hint bl-count">{{ form.description.length }} / {{ DESCRIPTION_LENGTH }}</p>
                </section>

                <section id="bl-hours" class="db-card">
                    <h2>{{ $t('bl_hours') }}</h2>
                    <p class="bl-hint">
                        <strong v-for="(shift, index) in branch.hours" :key="index">{{ shift.start_time }} – {{ shift.end_time }}&ensp;</strong>
                        {{ $t('bl_hours_hint') }}
                    </p>
                    <h3 id="bl-closed-label">{{ $t('bl_closed_days') }}</h3>
                    <div class="sf-tabs" role="group" aria-labelledby="bl-closed-label">
                        <button v-for="day in WEEK" :key="day" type="button"
                            :aria-pressed="Boolean(form.closed_days?.includes(day))"
                            :aria-label="weekdayName(day, locale, 'long')" @click="toggleDay(day)">
                            {{ weekdayName(day, locale) }}
                        </button>
                        <button type="button" :aria-pressed="form.closed_days?.length === 0" @click="form.closed_days = []">
                            {{ $t('bl_open_every_day') }}
                        </button>
                    </div>
                    <p v-if="isMissing('hours')" class="bl-error" role="alert">
                        {{ $t(branch.hours.length ? 'bl_closed_required' : 'bl_hours_required') }}
                    </p>
                </section>

                <section class="db-card">
                    <h2>{{ $t('bl_good_to_know') }} <small>{{ $t('onboarding_optional') }}</small></h2>
                    <fieldset v-for="field in TICK_FIELDS" :key="field">
                        <legend>{{ $t(`bl_${field}`) }}</legend>
                        <label v-for="option in listing.options[field]" :key="option" class="bl-tick">
                            <input v-model="form[field]" type="checkbox" :value="option" />
                            <span>{{ $t(`bl_${field}_${option}`) }}</span>
                        </label>
                    </fieldset>
                </section>

                <section id="bl-consent" class="db-card">
                    <h2>{{ $t('bl_consent') }}</h2>
                    <p class="bl-hint">{{ $t('bl_contact_note') }}</p>
                    <label class="bl-tick">
                        <input v-model="form.consent" type="checkbox" />
                        <span>{{ $t(branch.hides_address ? 'bl_consent_text_mobile' : 'bl_consent_text') }}</span>
                    </label>
                    <p v-if="isMissing('consent')" class="bl-error" role="alert">{{ $t('bl_consent_required') }}</p>
                </section>

                <div class="bl-actions">
                    <p v-if="error" class="bl-error" role="alert">{{ error }}</p>
                    <button type="button" class="btn btn-outline-primary bl-preview-button" @click="previewOpen = true">
                        {{ $t('bl_preview') }}
                    </button>
                    <button type="submit" class="btn" :class="sent ? 'btn-primary' : 'btn-outline-primary'"
                        :disabled="Boolean(busy) || !dirty">
                        {{ $t(busy === 'save' ? 'saving' : 'save') }}
                    </button>
                    <button v-if="!sent" type="button" class="btn btn-primary" :disabled="Boolean(busy)" @click="onSubmit">
                        {{ $t(busy === 'submit' ? 'bl_sending' : 'bl_send') }}
                    </button>
                </div>
            </form>

            <aside class="bl-preview" :class="{ 'is-open': previewOpen }" :aria-label="$t('bl_preview')"
                @keydown.esc="previewOpen = false">
                <button type="button" class="btn btn-outline-primary bl-preview-close" @click="previewOpen = false">
                    {{ $t('bl_close_preview') }}
                </button>
                <ListingPreview :listing="listing" :form="form" />
            </aside>
        </div>
    </StaffPage>
</template>

<style>
/* The theme's overflow: hidden would keep the preview and the save bar from staying in view. */
.content-page:has(.bl-layout) {
    overflow: clip;
}
</style>

<style scoped>
.bl-back {
    display: inline-block;
    margin-bottom: 14px;
    color: #5d3f7d;
    font-size: 14px;
    font-weight: 600;
}

.bl-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    align-items: start;
    gap: 24px;
}

.bl-form {
    display: grid;
    gap: 16px;
    min-width: 0;
}

.bl-form h2 {
    margin: 0 0 4px;
    color: inherit;
    font-family: inherit;
    font-size: 17px;
    font-weight: 700;
}

.bl-form h2 label {
    margin: 0;
}

.bl-form h3 {
    margin: 20px 0 8px;
    color: inherit;
    font-size: 14px;
    font-weight: 700;
}

.bl-form small {
    color: #665e70;
    font-weight: 400;
}

.bl-hint {
    margin: 0 0 12px;
    color: #665e70;
    font-size: 13px;
}

.bl-error {
    margin: 10px 0 0;
    color: #b3261e;
    font-size: 14px;
    font-weight: 600;
}

.bl-notice {
    margin: 14px 0 0;
    padding: 10px 14px;
    border: 1px solid #ecd9a6;
    border-radius: 10px;
    background: #fff9ea;
    color: #5f4606;
    font-size: 13px;
}

.bl-status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 20px;
}

.bl-status p {
    margin: 6px 0 0;
    color: #665e70;
    font-size: 14px;
}

.bl-badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    background: #ece5f5;
    color: #5d3f7d;
    font-size: 12px;
    font-weight: 700;
}

.bl-changes {
    margin: 10px 0 0;
    padding-left: 18px;
    font-size: 14px;
    font-weight: 600;
    overflow-wrap: anywhere;
}

.bl-photos {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
    gap: 12px;
}

.bl-photos figure {
    margin: 0;
    overflow: hidden;
    border: 1px solid #ebe6f0;
    border-radius: 12px;
}

.bl-photos img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
}

.bl-photos figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 8px;
    padding: 6px 10px;
}

.bl-photos figcaption button {
    min-height: 30px;
    padding: 0;
    border: 0;
    background: none;
    color: #5d3f7d;
    font-size: 13px;
    font-weight: 600;
}

.bl-photos figcaption .is-danger {
    color: #b3261e;
}

.bl-upload {
    position: relative;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 6px;
    min-height: 156px;
    margin: 0;
    border: 2px dashed #cfc7d8;
    border-radius: 12px;
    color: #5d3f7d;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

.bl-upload.is-busy {
    opacity: 0.6;
}

.bl-upload input,
.bl-file input {
    position: absolute;
    inset: 0;
    width: 100%;
    opacity: 0;
    cursor: pointer;
}

.bl-upload:focus-within,
.bl-file:focus-within {
    outline: 3px solid rgba(116, 80, 154, 0.4);
}

.bl-file {
    position: relative;
    overflow: hidden;
}

.bl-logo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
}

.bl-logo img {
    width: 64px;
    height: 64px;
    border: 1px solid #ebe6f0;
    border-radius: 14px;
    object-fit: cover;
}

.bl-logo .bl-hint {
    margin: 0;
}

.bl-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
}

.bl-grid .is-wide {
    grid-column: 1 / -1;
}

.bl-pin {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
    margin-bottom: 8px;
}

.bl-pin > span {
    padding-bottom: 10px;
    color: #665e70;
}

.bl-pin .sf-field {
    flex: 1 1 260px;
}

.bl-paste {
    display: flex;
    gap: 8px;
}

.bl-paste .btn {
    flex: none;
}

.bl-position {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin: 12px 0;
    font-size: 14px;
}

.bl-position a {
    color: #5d3f7d;
    font-weight: 600;
    text-decoration: underline;
}

.bl-tick {
    display: inline-flex;
    align-items: flex-start;
    gap: 8px;
    margin: 0 20px 8px 0;
    font-size: 14px;
    cursor: pointer;
}

.bl-tick input {
    flex: none;
    width: 18px;
    height: 18px;
    margin-top: 2px;
    accent-color: #74509a;
}

.bl-count {
    margin: 4px 0 0;
    text-align: right;
}

.bl-form fieldset {
    min-width: 0;
    margin: 14px 0 0;
    padding: 0;
    border: 0;
}

.bl-form legend {
    margin-bottom: 6px;
    font-size: 14px;
    font-weight: 600;
}

.bl-actions {
    position: sticky;
    bottom: 0;
    z-index: 5;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 16px;
    border: 1px solid #ebe6f0;
    border-radius: 16px 16px 0 0;
    background: #fff;
    box-shadow: 0 -4px 14px rgba(34, 27, 43, 0.06);
}

.bl-actions .btn-primary:disabled {
    border-color: #74509a;
    background: #74509a;
}

.bl-form .btn-outline-primary:disabled {
    color: #74509a;
}

.bl-actions .bl-error {
    flex: 1 1 100%;
    margin: 0;
}

.bl-preview {
    position: sticky;
    top: 96px;
}

.bl-preview-button,
.bl-preview-close {
    display: none;
}

@media (max-width: 1199px) {
    .bl-layout {
        grid-template-columns: minmax(0, 1fr);
    }

    .bl-preview {
        display: none;
    }

    .bl-preview.is-open {
        position: fixed;
        inset: 0;
        z-index: 1100;
        display: block;
        padding: 16px;
        overflow-y: auto;
        background: #faf8fc;
    }

    .bl-preview-button {
        display: inline-block;
        margin-right: auto;
    }

    .bl-preview-close {
        display: block;
        margin: 0 auto 14px;
    }
}

@media (max-width: 575px) {
    .bl-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .bl-photos {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .bl-actions .btn {
        flex: 1 1 auto;
        margin: 0;
    }
}
</style>
