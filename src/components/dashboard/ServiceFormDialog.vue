<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { getBranches } from '../../services/branchService'
import { storeService, updateService } from '../../services/serviceService'
import { handleApiError } from '../../helpers/handleApiError'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_IMAGE_SIZE = 2 * 1024 * 1024
const PRICE = /^\d{1,8}(\.\d{1,2})?$/

const props = defineProps({
    /** The service to edit; empty to add a new one. */
    service: { type: Object, default: null },
    businessId: { type: [Number, String], required: true },
    businessName: { type: String, default: '' },
    categories: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'saved'])
const { t } = useI18n()

const dialog = ref(null)
const fileInput = ref(null)
const form = reactive({
    name: props.service?.name || '',
    service_category_id: props.service?.service_category_id || '',
    duration_minutes: props.service?.duration_minutes || '',
    // The API sends 1 or 0, which a checkbox does not read as true or false.
    is_active: props.service ? Boolean(Number(props.service.is_active)) : true,
})
const image = ref(null)
const preview = ref(props.service?.image_url || '')
const branches = ref([])
const branchState = ref('loading')
const samePrice = ref('')
const errors = reactive({})
const formError = ref('')
const saving = ref(false)

const shopCategories = computed(() =>
    props.categories.filter((category) => String(category.business_id) === String(props.businessId)))
const offered = computed(() => branches.value.filter((branch) => branch.on))

const loadBranches = async () => {
    branchState.value = 'loading'
    try {
        const { data } = await getBranches(props.businessId)
        const own = (data.branches || []).filter((branch) => String(branch.business_id) === String(props.businessId))
        const saved = new Map((props.service?.branch_services || []).map((row) => [row.branch_id, row.price]))
        branches.value = own
            .map((branch) => ({
                id: branch.id,
                name: branch.name,
                on: saved.has(branch.id) || (!props.service && own.length === 1),
                price: saved.has(branch.id) ? String(Number(saved.get(branch.id))) : '',
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
        branchState.value = 'ready'
    } catch {
        branchState.value = 'failed'
    }
}

const clearError = (field) => delete errors[field]

const releasePreview = () => {
    if (image.value) URL.revokeObjectURL(preview.value)
}

const onImageChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) {
        errors.image = t('image_not_allowed')
        return
    }
    if (file.size > MAX_IMAGE_SIZE) {
        errors.image = t('svc_image_too_large')
        return
    }
    clearError('image')
    releasePreview()
    image.value = file
    preview.value = URL.createObjectURL(file)
}

const applySamePrice = () => {
    if (!PRICE.test(samePrice.value.trim())) {
        errors.same = t('svc_price_invalid')
        return
    }
    clearError('same')
    branches.value.forEach((branch) => {
        branch.on = true
        branch.price = samePrice.value.trim()
        clearError(`branch_${branch.id}`)
    })
}

const showFirstError = () => requestAnimationFrame(() => {
    const target = dialog.value?.querySelector('[aria-invalid="true"], [role="alert"]')
    target?.scrollIntoView({ block: 'center' })
    target?.focus?.()
})

const validate = () => {
    Object.keys(errors).forEach(clearError)
    if (!form.name.trim()) errors.name = t('svc_name_required')
    if (!form.service_category_id) errors.service_category_id = t('svc_category_required')
    if (form.duration_minutes !== '' && !/^[1-9]\d*$/.test(String(form.duration_minutes))) {
        errors.duration_minutes = t('svc_duration_invalid')
    }
    offered.value.forEach((branch) => {
        const price = branch.price.trim()
        if (!PRICE.test(price)) {
            errors[`branch_${branch.id}`] = t(price ? 'svc_price_invalid' : 'svc_price_required')
        }
    })
    return !Object.keys(errors).length
}

const buildPayload = (rows) => {
    const payload = new FormData()
    payload.append('business_id', props.businessId)
    payload.append('service_category_id', form.service_category_id)
    payload.append('name', form.name.trim())
    payload.append('duration_minutes', form.duration_minutes)
    payload.append('is_active', form.is_active ? 1 : 0)
    if (image.value) payload.append('image', image.value)
    // Prices stay as they are when the branches could not be loaded.
    if (branchState.value === 'ready') {
        payload.append('sync_branches', 1)
        rows.forEach((branch, index) => {
            payload.append(`branches[${index}][branch_id]`, branch.id)
            payload.append(`branches[${index}][price]`, branch.price.trim())
        })
    }
    return payload
}

const showServerErrors = (error, rows) => {
    const fields = error.response?.status === 422 ? error.response.data?.errors : null
    const other = []
    Object.entries(fields || {}).forEach(([field, messages]) => {
        const row = field.match(/^branches\.(\d+)\./)
        if (row && rows[row[1]]) errors[`branch_${rows[row[1]].id}`] = messages[0]
        else if (field === 'name' && /already/.test(messages[0])) errors.name = t('svc_name_taken')
        else if (['name', 'service_category_id', 'duration_minutes', 'image'].includes(field)) errors[field] = messages[0]
        else other.push(messages[0])
    })
    if (!fields) other.push(...handleApiError(error, t))
    formError.value = other.join(' ')
}

const submit = async () => {
    if (saving.value) return
    formError.value = ''
    if (!validate()) {
        showFirstError()
        return
    }

    const rows = [...offered.value]
    saving.value = true
    try {
        const payload = buildPayload(rows)
        await (props.service ? updateService(props.service.id, payload) : storeService(payload))
        emit('saved')
    } catch (error) {
        showServerErrors(error, rows)
        showFirstError()
    } finally {
        saving.value = false
    }
}

onMounted(() => {
    dialog.value.showModal()
    loadBranches()
})
onBeforeUnmount(releasePreview)
</script>

<template>
    <dialog ref="dialog" class="svc-dialog" aria-labelledby="svc-title" @close="emit('close')">
        <form novalidate @submit.prevent="submit">
            <header>
                <div>
                    <h2 id="svc-title">{{ $t(service ? 'svc_edit_title' : 'svc_add_title') }}</h2>
                    <p v-if="businessName">{{ businessName }}</p>
                </div>
                <button type="button" class="rm-icon-button" :aria-label="$t('close')" @click="dialog.close()">
                    <AppIcon name="close" />
                </button>
            </header>

            <div class="svc-body">
                <section>
                    <h3>{{ $t('svc_details') }}</h3>
                    <div class="svc-photo">
                        <img v-if="preview" :src="preview" alt="" />
                        <span v-else class="svc-photo-empty"><AppIcon name="image" :size="28" /></span>
                        <div>
                            <button type="button" class="svc-button" @click="fileInput.click()">
                                {{ $t(preview ? 'svc_change_photo' : 'svc_add_photo') }}
                            </button>
                            <p class="svc-hint">{{ $t('svc_photo_hint') }}</p>
                            <p v-if="errors.image" class="svc-error" role="alert">{{ errors.image }}</p>
                        </div>
                        <input ref="fileInput" type="file" hidden :accept="IMAGE_TYPES.join(',')"
                            @change="onImageChange" />
                    </div>

                    <div class="svc-field">
                        <label for="svc-name">{{ $t('svc_name') }}</label>
                        <input id="svc-name" v-model="form.name" type="text" class="form-control" maxlength="255"
                            autofocus :aria-invalid="Boolean(errors.name)" aria-describedby="svc-name-error"
                            @input="clearError('name')" />
                        <p v-if="errors.name" id="svc-name-error" class="svc-error">{{ errors.name }}</p>
                    </div>

                    <div class="svc-pair">
                        <div class="svc-field">
                            <label for="svc-category">{{ $t('category') }}</label>
                            <select id="svc-category" v-model="form.service_category_id" class="form-control"
                                :aria-invalid="Boolean(errors.service_category_id)"
                                aria-describedby="svc-category-error" @change="clearError('service_category_id')">
                                <option value="" disabled>{{ $t('select_category') }}</option>
                                <option v-for="category in shopCategories" :key="category.id" :value="category.id">
                                    {{ category.name }}
                                </option>
                            </select>
                            <p v-if="errors.service_category_id" id="svc-category-error" class="svc-error">
                                {{ errors.service_category_id }}
                            </p>
                        </div>
                        <div class="svc-field">
                            <label for="svc-duration">
                                {{ $t('svc_duration') }} <span>{{ $t('onboarding_optional') }}</span>
                            </label>
                            <div class="svc-affix is-end">
                                <input id="svc-duration" v-model="form.duration_minutes" type="number" min="1" step="1"
                                    class="form-control" :aria-invalid="Boolean(errors.duration_minutes)"
                                    aria-describedby="svc-duration-error" @input="clearError('duration_minutes')" />
                                <span>{{ $t('svc_minutes') }}</span>
                            </div>
                            <p v-if="errors.duration_minutes" id="svc-duration-error" class="svc-error">
                                {{ errors.duration_minutes }}
                            </p>
                        </div>
                    </div>
                </section>

                <section>
                    <h3>{{ $t('svc_prices') }}</h3>
                    <p class="svc-hint">{{ $t('svc_prices_hint') }}</p>

                    <p v-if="branchState === 'loading'" class="svc-note">{{ $t('svc_branches_loading') }}</p>
                    <div v-else-if="branchState === 'failed'" class="svc-note">
                        {{ $t('svc_branches_failed') }}
                        <button type="button" class="svc-button" @click="loadBranches">{{ $t('svc_retry') }}</button>
                    </div>
                    <p v-else-if="!branches.length" class="svc-note">{{ $t('svc_no_branches') }}</p>

                    <template v-else>
                        <div v-if="branches.length > 1" class="svc-same">
                            <label for="svc-same">{{ $t('svc_same_price') }}</label>
                            <div class="svc-affix">
                                <span>RM</span>
                                <input id="svc-same" v-model="samePrice" type="text" inputmode="decimal"
                                    class="form-control" placeholder="0.00" :aria-invalid="Boolean(errors.same)"
                                    @input="clearError('same')" @keydown.enter.prevent="applySamePrice" />
                            </div>
                            <button type="button" class="svc-button" @click="applySamePrice">{{ $t('svc_apply') }}</button>
                            <p v-if="errors.same" class="svc-error">{{ errors.same }}</p>
                        </div>

                        <ul class="svc-branches">
                            <li v-for="branch in branches" :key="branch.id" :class="{ 'is-on': branch.on }">
                                <label>
                                    <input v-model="branch.on" type="checkbox"
                                        @change="clearError(`branch_${branch.id}`)" />
                                    <span>{{ branch.name }}</span>
                                </label>
                                <div v-if="branch.on" class="svc-affix">
                                    <span>RM</span>
                                    <input v-model="branch.price" type="text" inputmode="decimal" class="form-control"
                                        placeholder="0.00" :aria-label="$t('svc_price_at', { branch: branch.name })"
                                        :aria-invalid="Boolean(errors[`branch_${branch.id}`])"
                                        @input="clearError(`branch_${branch.id}`)" />
                                </div>
                                <span v-else class="svc-off">{{ $t('svc_not_offered') }}</span>
                                <p v-if="errors[`branch_${branch.id}`]" class="svc-error">
                                    {{ errors[`branch_${branch.id}`] }}
                                </p>
                            </li>
                        </ul>
                    </template>
                </section>

                <section>
                    <label class="svc-switch">
                        <span>
                            <strong>{{ $t('active') }}</strong>
                            <small>{{ $t('svc_active_hint') }}</small>
                        </span>
                        <input v-model="form.is_active" type="checkbox" role="switch" />
                    </label>
                </section>
            </div>

            <footer>
                <p v-if="formError" class="svc-error" role="alert">{{ formError }}</p>
                <button type="button" class="svc-button" @click="dialog.close()">{{ $t('cancel') }}</button>
                <button type="submit" class="btn btn-primary" :disabled="saving || branchState === 'loading'">
                    {{ $t(saving ? 'saving' : 'svc_save') }}
                </button>
            </footer>
        </form>
    </dialog>
</template>

<style scoped>
.svc-dialog {
    width: min(620px, calc(100vw - 24px));
    max-height: min(90vh, 860px);
    margin: auto;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 16px;
    background: #fff;
    color: #221b2b;
}

.svc-dialog::backdrop {
    background: rgba(34, 27, 43, 0.5);
}

.svc-dialog form {
    display: flex;
    flex-direction: column;
    max-height: min(90vh, 860px);
}

.svc-dialog header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 20px 24px 16px;
    border-bottom: 1px solid #ebe6f0;
}

.svc-dialog h2 {
    margin: 0;
    color: inherit;
    font-size: 20px;
    font-weight: 700;
}

.svc-dialog header p {
    margin: 2px 0 0;
    color: #665e70;
    font-size: 14px;
}

.svc-body {
    flex: 1 1 auto;
    min-height: 0;
    padding: 0 24px;
    overflow-y: auto;
}

.svc-body section {
    padding: 20px 0;
}

.svc-body section + section {
    border-top: 1px solid #ebe6f0;
}

.svc-dialog h3 {
    margin: 0 0 12px;
    color: inherit;
    font-size: 16px;
    font-weight: 700;
}

.svc-dialog h3 + .svc-hint {
    margin: -8px 0 14px;
}

.svc-hint {
    margin: 6px 0 0;
    color: #665e70;
    font-size: 13px;
}

.svc-photo {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 18px;
}

.svc-photo img,
.svc-photo-empty {
    flex: none;
    width: 84px;
    height: 84px;
    border-radius: 12px;
    object-fit: cover;
}

.svc-photo-empty {
    display: grid;
    place-items: center;
    background: #ece5f5;
    color: #74509a;
}

.svc-field label {
    display: block;
    margin: 0 0 6px;
    color: inherit;
    font-size: 14px;
    font-weight: 600;
}

.svc-field label span {
    color: #665e70;
    font-weight: 400;
}

.svc-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin-top: 16px;
}

.svc-dialog .form-control {
    height: 44px;
    border: 1px solid #cfc7d8 !important;
}

.svc-dialog .form-control:focus {
    border-color: #74509a !important;
}

.svc-dialog .form-control[aria-invalid="true"] {
    border-color: #b3261e !important;
}

.svc-affix {
    position: relative;
}

.svc-affix > span {
    position: absolute;
    inset: 0 auto 0 12px;
    display: flex;
    align-items: center;
    color: #665e70;
    font-size: 14px;
    pointer-events: none;
}

.svc-affix .form-control {
    padding-left: 42px;
    font-variant-numeric: tabular-nums;
}

.svc-affix.is-end > span {
    inset: 0 12px 0 auto;
}

.svc-affix.is-end .form-control {
    padding-right: 72px;
    padding-left: 14px;
    appearance: textfield;
}

.svc-affix.is-end .form-control::-webkit-inner-spin-button {
    display: none;
}

.svc-same {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
    margin-bottom: 14px;
    padding: 12px 14px;
    border-radius: 10px;
    background: #f7f4fa;
}

.svc-same label {
    flex: 1 1 160px;
    margin: 0;
    font-size: 14px;
}

.svc-same .svc-affix {
    width: 130px;
}

.svc-same .svc-error {
    flex-basis: 100%;
    margin: 0;
}

.svc-branches {
    margin: 0;
    padding: 0;
    border: 1px solid #ebe6f0;
    border-radius: 10px;
    list-style: none;
}

.svc-branches li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 12px;
    min-height: 60px;
    padding: 7px 14px;
}

.svc-branches li + li {
    border-top: 1px solid #ebe6f0;
}

.svc-branches label {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 44px;
    margin: 0;
    font-size: 15px;
    cursor: pointer;
}

.svc-branches label span {
    min-width: 0;
    overflow-wrap: anywhere;
}

.svc-branches .is-on label span {
    font-weight: 600;
}

.svc-branches input[type="checkbox"] {
    flex: none;
    width: 20px;
    height: 20px;
    accent-color: #74509a;
}

.svc-branches .svc-affix {
    flex: none;
    width: 140px;
}

.svc-branches .svc-error {
    flex-basis: 100%;
    margin: 0 0 6px;
    text-align: right;
}

.svc-off {
    color: #665e70;
    font-size: 14px;
}

.svc-note {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 0;
    padding: 14px;
    border-radius: 10px;
    background: #f7f4fa;
    font-size: 14px;
}

.svc-switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin: 0;
    cursor: pointer;
}

.svc-switch strong {
    display: block;
    font-size: 15px;
}

.svc-switch small {
    color: #665e70;
    font-size: 13px;
}

.svc-switch input {
    position: relative;
    flex: none;
    width: 46px;
    height: 26px;
    margin: 0;
    border-radius: 13px;
    background: #918a9a;
    appearance: none;
    cursor: pointer;
    transition: background 0.15s;
}

.svc-switch input::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s;
}

.svc-switch input:checked {
    background: #74509a;
}

.svc-switch input:checked::after {
    transform: translateX(20px);
}

.svc-button {
    min-height: 42px;
    padding: 0 16px;
    border: 1px solid #cfc7d8;
    border-radius: 8px;
    background: #fff;
    color: #4d3569;
    font-size: 14px;
    font-weight: 600;
}

.svc-button:hover {
    background: #f7f4fa;
}

.svc-dialog :is(button, input[type="checkbox"]):focus-visible {
    outline: 2px solid #74509a;
    outline-offset: 2px;
}

.svc-error {
    margin: 6px 0 0;
    color: #b3261e;
    font-size: 13px;
}

.svc-dialog footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 24px;
    border-top: 1px solid #ebe6f0;
}

.svc-dialog footer .svc-error {
    flex: 1 1 100%;
    margin: 0;
}

.svc-dialog footer .btn-primary {
    min-height: 42px;
    border-color: #74509a;
    background: #74509a;
}

@media (max-width: 520px) {
    .svc-dialog header,
    .svc-dialog footer {
        padding-right: 16px;
        padding-left: 16px;
    }

    .svc-body {
        padding: 0 16px;
    }

    .svc-pair {
        grid-template-columns: minmax(0, 1fr);
    }

    .svc-branches .svc-affix {
        width: 116px;
    }

    .svc-dialog footer > button {
        flex: 1;
    }
}

@media (prefers-reduced-motion: reduce) {
    .svc-switch input,
    .svc-switch input::after {
        transition: none;
    }
}
</style>
