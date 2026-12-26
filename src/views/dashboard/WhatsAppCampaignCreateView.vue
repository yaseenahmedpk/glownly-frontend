<script setup>
/**
 * New WhatsApp campaign (super admins): choose the pending customers, see how
 * many it reaches and what they will read, then send. One message per
 * customer per business, about their last visit there.
 */
import '../../assets/css/campaigns.css'
import Swal from 'sweetalert2'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import StatusPill from '../../components/customers/StatusPill.vue'
import { WHATSAPP_STATUSES } from '../../helpers/customerReport'
import { createCampaign, getCampaignOptions, previewCampaign } from '../../services/whatsAppCampaignService'
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import { useToast } from '../../helpers/useToast'

const { t, locale } = useI18n()
const router = useRouter()
const { toast } = useToast()

const DEFAULT_EXCLUDE_DAYS = 30

const name = ref('')
const filters = reactive({ business_id: '', branch_id: '', from: '', to: '', exclude_contacted_days: DEFAULT_EXCLUDE_DAYS, whatsapp_statuses: [] })
const options = ref({ template: null, businesses: [], branches: [], max_recipients: 0 })
const preview = ref(null)
const previewing = ref(false)
const sending = ref(false)

const branches = computed(() =>
    filters.business_id ? options.value.branches.filter((branch) => branch.business_id === filters.business_id) : []
)
const templateReady = computed(() => !!options.value.template?.configured)
const tooMany = computed(() => !!preview.value && preview.value.total > preview.value.max_recipients)
const canSend = computed(() =>
    templateReady.value && !!name.value.trim() && !!preview.value?.total && !tooMany.value && !previewing.value && !sending.value
)
// The first customer's message, else the template text with its placeholders.
const sampleMessage = computed(() => preview.value?.sample?.[0]?.message || options.value.template?.body || '')

const payload = () => ({
    business_id: filters.business_id || null,
    branch_id: filters.branch_id || null,
    from: filters.from || null,
    to: filters.to || null,
    timezone: filters.from || filters.to ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
    exclude_contacted_days: Number(filters.exclude_contacted_days) || 0,
    whatsapp_statuses: filters.whatsapp_statuses,
})

let latestPreview = 0
let previewTimer = null

const loadPreview = async () => {
    const request = ++latestPreview
    previewing.value = true
    try {
        const { data } = await previewCampaign(payload())
        if (request === latestPreview) preview.value = data.data
    } catch (error) {
        if (request === latestPreview) {
            preview.value = null
            showErrorAlert(handleApiError(error, t))
        }
    } finally {
        if (request === latestPreview) previewing.value = false
    }
}

const loadOptions = async () => {
    try {
        const { data } = await getCampaignOptions()
        options.value = data.data
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    }
}

const send = async () => {
    if (!canSend.value) return
    const { isConfirmed } = await Swal.fire({
        title: t('wc_send_confirm_title'),
        text: t('wc_send_confirm_text', { count: preview.value.total.toLocaleString(locale.value) }),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: t('wc_send_confirm_yes'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return

    sending.value = true
    try {
        const { data } = await createCampaign({ name: name.value.trim(), ...payload() })
        toast(t('wc_campaign_started'))
        router.push(`/whatsapp-campaigns/${data.data.id}`)
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
        loadPreview()
    } finally {
        sending.value = false
    }
}

// A branch belongs to one business.
watch(() => filters.business_id, () => {
    filters.branch_id = ''
})
watch(filters, () => {
    clearTimeout(previewTimer)
    // The count shown is outdated until the new preview arrives: no sending meanwhile.
    latestPreview++
    previewing.value = true
    previewTimer = setTimeout(loadPreview, 400)
})

onMounted(() => {
    loadOptions()
    loadPreview()
})
onBeforeUnmount(() => clearTimeout(previewTimer))
</script>

<template>
    <div class="wc-page">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
                <h3 class="page-title">{{ $t('wc_new_campaign') }}</h3>
                <p class="page-subtitle">{{ $t('wc_new_subtitle') }}</p>
            </div>
            <router-link to="/whatsapp-campaigns" class="toolbar-button">{{ $t('wc_back_to_campaigns') }}</router-link>
        </div>

        <div v-if="options.template && !templateReady" class="alert alert-warning" role="alert">
            {{ $t('wc_template_missing') }}
        </div>

        <div class="create-layout">
            <div>
                <section class="wc-card">
                    <div class="wc-card-body">
                        <h2 class="wc-card-title">{{ $t('wc_campaign') }}</h2>
                        <div class="wc-filter">
                            <label for="wc-name">{{ $t('wc_campaign_name') }}</label>
                            <input id="wc-name" v-model="name" type="text" class="wc-control" maxlength="120"
                                :placeholder="$t('wc_campaign_name_placeholder')" />
                            <small>{{ $t('wc_campaign_name_hint') }}</small>
                        </div>
                    </div>
                </section>

                <section class="wc-card">
                    <div class="wc-card-body">
                        <h2 class="wc-card-title">{{ $t('wc_who_receives') }}</h2>
                        <div class="wc-filters">
                            <div class="wc-filter wc-filter-wide">
                                <label for="wc-business">{{ $t('business_name') }}</label>
                                <select id="wc-business" v-model="filters.business_id" class="wc-control">
                                    <option value="">{{ $t('wc_all_businesses') }}</option>
                                    <option v-for="business in options.businesses" :key="business.id" :value="business.id">{{ business.name }}</option>
                                </select>
                            </div>
                            <div class="wc-filter wc-filter-wide">
                                <label for="wc-branch">{{ $t('wc_branch') }}</label>
                                <select id="wc-branch" v-model="filters.branch_id" class="wc-control" :disabled="!filters.business_id">
                                    <option value="">{{ $t('wc_all_branches') }}</option>
                                    <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
                                </select>
                            </div>
                            <div class="wc-filter">
                                <label for="wc-from">{{ $t('wc_last_visit_from') }}</label>
                                <input id="wc-from" v-model="filters.from" type="date" class="wc-control" :max="filters.to || null" />
                            </div>
                            <div class="wc-filter">
                                <label for="wc-to">{{ $t('wc_last_visit_to') }}</label>
                                <input id="wc-to" v-model="filters.to" type="date" class="wc-control" :min="filters.from || null" />
                            </div>
                            <div class="wc-filter wc-filter-wide">
                                <label for="wc-exclude">{{ $t('wc_exclude_days') }}</label>
                                <input id="wc-exclude" v-model.number="filters.exclude_contacted_days" type="number" min="0" max="365"
                                    class="wc-control" />
                                <small>{{ $t('wc_exclude_days_hint') }}</small>
                            </div>
                        </div>
                        <fieldset class="statuses">
                            <legend>{{ $t('wc_message_status') }}</legend>
                            <div class="status-chips">
                                <label class="status-chip" :class="{ 'is-active': !filters.whatsapp_statuses.length }">
                                    <input type="checkbox" :checked="!filters.whatsapp_statuses.length"
                                        @change="filters.whatsapp_statuses = []; $event.target.checked = true" />
                                    {{ $t('activity_all') }}
                                </label>
                                <label v-for="status in WHATSAPP_STATUSES" :key="status" class="status-chip"
                                    :class="{ 'is-active': filters.whatsapp_statuses.includes(status) }">
                                    <input v-model="filters.whatsapp_statuses" type="checkbox" :value="status" />
                                    {{ $t(`cr_status_${status}`) }}
                                    <span v-if="preview?.status_counts" class="status-count">{{ (preview.status_counts[status] ?? 0).toLocaleString(locale) }}</span>
                                </label>
                            </div>
                            <small>{{ $t('wc_message_status_hint') }}</small>
                        </fieldset>
                        <p class="rules">{{ $t('wc_audience_rules') }}</p>
                    </div>
                </section>

                <section v-if="preview?.sample?.length" class="wc-card" style="overflow: hidden">
                    <div class="wc-card-body pb-0">
                        <h2 class="wc-card-title">{{ $t('wc_sample_recipients') }}</h2>
                    </div>
                    <div class="table-responsive">
                        <table class="table sample-table mb-0">
                            <thead>
                                <tr>
                                    <th>{{ $t('wc_mobile_number') }}</th>
                                    <th>{{ $t('business_name') }}</th>
                                    <th>{{ $t('wc_last_visit') }}</th>
                                    <th>{{ $t('wc_message_status') }}</th>
                                    <th class="text-right">{{ $t('wc_points') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in preview.sample" :key="`${row.pending_customer_id}-${row.business_id}`">
                                    <td>{{ row.mobile_number }}</td>
                                    <td>{{ row.business_name }}<small v-if="row.branch_name" class="d-block text-muted">{{ row.branch_name }}</small></td>
                                    <td>{{ row.visit_date }}</td>
                                    <td><StatusPill :status="row.whatsapp_status" /></td>
                                    <td class="text-right">{{ row.points }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            <aside class="summary">
                <section class="wc-card">
                    <div class="wc-card-body">
                        <h2 class="wc-card-title">{{ $t('wc_recipients') }}</h2>
                        <p class="audience-count" aria-live="polite">
                            <template v-if="preview">{{ preview.total.toLocaleString(locale) }}</template>
                            <template v-else>—</template>
                        </p>
                        <p class="audience-label">
                            {{ previewing ? $t('wc_counting') : $t('wc_messages_to_send') }}
                        </p>
                        <p v-if="tooMany" class="text-danger small" role="alert">
                            {{ $t('wc_too_many', { max: preview.max_recipients.toLocaleString(locale) }) }}
                        </p>
                        <p v-else-if="preview && !preview.total && !previewing" class="text-muted small">{{ $t('wc_no_recipients') }}</p>

                        <button type="button" class="toolbar-button is-primary w-100 justify-content-center mt-2" :disabled="!canSend" @click="send">
                            {{ sending ? $t('wc_sending') : $t('wc_send_campaign') }}
                        </button>
                        <p v-if="templateReady && !name.trim()" class="text-muted small mt-2 mb-0">{{ $t('wc_name_required') }}</p>
                        <p class="text-muted small mt-2 mb-0">{{ $t('wc_not_from_quota') }}</p>
                    </div>
                </section>

                <section class="wc-card">
                    <div class="wc-card-body">
                        <h2 class="wc-card-title">{{ $t('wc_message_preview') }}</h2>
                        <div class="wc-chat">
                            <div class="wc-bubble">{{ sampleMessage }}</div>
                        </div>
                        <p v-if="options.template?.name" class="text-muted small mt-2 mb-0">
                            {{ $t('wc_template_used', { name: options.template.name, language: options.template.language }) }}
                        </p>
                    </div>
                </section>
            </aside>
        </div>
    </div>
</template>

<style scoped>
.create-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 16px;
    align-items: start;
}

.create-layout > div > .wc-card + .wc-card,
.summary > .wc-card + .wc-card {
    margin-top: 16px;
}

.summary {
    position: sticky;
    top: 16px;
}

.statuses {
    min-width: 0;
    margin: 14px 0 0;
    padding: 0;
    border: 0;
}

.statuses legend {
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #475467;
}

.statuses small {
    display: block;
    margin-top: 6px;
    font-size: 11px;
    color: #667085;
}

.status-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.status-chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: 6px 12px;
    border: 1px solid #d0d5dd;
    border-radius: 999px;
    background: #fff;
    font-size: 13px;
    color: #344054;
    cursor: pointer;
}

.status-chip input {
    position: absolute;
    opacity: 0;
}

.status-chip:focus-within {
    box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.3);
}

.status-chip.is-active {
    border-color: #9a77bc;
    background: #efe7f6;
    font-weight: 600;
    color: #5b3a7d;
}

.status-count {
    font-size: 12px;
    font-weight: 600;
    color: #667085;
}

.rules {
    margin: 14px 0 0;
    font-size: 12px;
    color: #667085;
}

.audience-count {
    margin: 0;
    font-size: 34px;
    font-weight: 700;
    line-height: 1.1;
    color: #101828;
}

.audience-label {
    margin: 2px 0 8px;
    font-size: 13px;
    color: #667085;
}

.sample-table {
    font-size: 13px;
}

.sample-table th {
    font-size: 12px;
    font-weight: 600;
    color: #475467;
    border-top: 0;
}

@media (max-width: 991px) {
    .create-layout {
        grid-template-columns: minmax(0, 1fr);
    }

    .summary {
        position: static;
    }
}
</style>
