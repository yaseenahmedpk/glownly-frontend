<script setup>
/**
 * One WhatsApp campaign (super admins): how far it got and each recipient's
 * status. Refreshes on its own while the campaign is sending.
 */
import '../../assets/css/campaigns.css'
import Swal from 'sweetalert2'
import Vue3EasyDataTable from 'vue3-easy-data-table'
import 'vue3-easy-data-table/dist/style.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ReportCell from '../../components/customers/ReportCell.vue'
import StatusPill from '../../components/customers/StatusPill.vue'
import { cancelCampaign, getCampaign, getCampaignRecipients } from '../../services/whatsAppCampaignService'
import { WHATSAPP_STATUSES } from '../../helpers/customerReport'
import { formatDate, formatDateTime, formatTime } from '../../helpers/activityLog'
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import { useToast } from '../../helpers/useToast'

const REFRESH_MS = 5000

const { t, locale } = useI18n()
const route = useRoute()
const { toast } = useToast()

const campaign = ref(null)
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const cancelling = ref(false)
const filters = reactive({ status: '', search: '' })
const serverOptions = ref({ page: 1, rowsPerPage: 25 })

const headers = computed(() => [
    { text: t('wc_mobile_number'), value: 'mobile_number' },
    { text: t('business_name'), value: 'business_name' },
    { text: t('wc_last_visit'), value: 'visit_date' },
    { text: t('wc_points'), value: 'points' },
    { text: t('cm_status'), value: 'status' },
    { text: t('wc_sent_at'), value: 'sent_at' },
])

const stats = computed(() => {
    const counts = campaign.value?.counts || {}
    return [
        { key: 'wc_recipients', value: campaign.value?.total_recipients ?? 0 },
        { key: 'cr_status_queued', value: counts.queued ?? 0 },
        { key: 'wc_accepted', value: counts.sent ?? 0 },
        { key: 'cr_status_delivered', value: counts.delivered ?? 0 },
        { key: 'cr_status_read', value: counts.read ?? 0 },
        { key: 'wc_failed_or_skipped', value: (counts.failed ?? 0) + (counts.skipped ?? 0) },
    ]
})
const percent = computed(() => {
    const value = campaign.value
    return value?.total_recipients ? Math.round(((value.total_recipients - value.counts.queued) / value.total_recipients) * 100) : 0
})
const isSending = computed(() => campaign.value?.status === 'sending')

const reasonText = (item) => {
    if (item.status === 'skipped' && item.skip_reason) return t(`wc_skip_${item.skip_reason}`)
    return item.error || ''
}

let latestRequest = 0
let searchTimer = null
let refreshTimer = null

const loadCampaign = async () => {
    try {
        const { data } = await getCampaign(route.params.id)
        campaign.value = data.data
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    }
}

const loadRecipients = async () => {
    const request = ++latestRequest
    loading.value = true
    try {
        const { data } = await getCampaignRecipients(route.params.id, {
            status: filters.status || undefined,
            search: filters.search || undefined,
            page: serverOptions.value.page,
            per_page: serverOptions.value.rowsPerPage,
        })
        if (request !== latestRequest) return
        rows.value = data.data
        total.value = data.pagination.total
    } catch (error) {
        if (request === latestRequest) showErrorAlert(handleApiError(error, t))
    } finally {
        if (request === latestRequest) loading.value = false
    }
}

const refresh = () => Promise.all([loadCampaign(), loadRecipients()])

const applyFilters = () => {
    clearTimeout(searchTimer)
    if (serverOptions.value.page === 1) loadRecipients()
    else serverOptions.value = { ...serverOptions.value, page: 1 }
}

const cancel = async () => {
    const { isConfirmed } = await Swal.fire({
        title: t('wc_cancel_title'),
        text: t('wc_cancel_text', { count: campaign.value.counts.queued }),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: t('wc_cancel_yes'),
        cancelButtonText: t('wc_keep_sending'),
    })
    if (!isConfirmed) return

    cancelling.value = true
    try {
        const { data } = await cancelCampaign(route.params.id)
        campaign.value = data.data
        toast(t('wc_cancelled_toast'))
        loadRecipients()
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    } finally {
        cancelling.value = false
    }
}

// Poll while sending; stop once it completed or was cancelled.
watch(isSending, (sending) => {
    clearInterval(refreshTimer)
    if (sending) refreshTimer = setInterval(refresh, REFRESH_MS)
})
watch(serverOptions, loadRecipients, { deep: true })
watch(() => filters.status, applyFilters)
watch(() => filters.search, () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(applyFilters, 400)
})

onMounted(refresh)
onBeforeUnmount(() => {
    clearInterval(refreshTimer)
    clearTimeout(searchTimer)
})
</script>

<template>
    <div class="wc-page">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3" style="gap: 8px">
            <div>
                <div class="d-flex align-items-center" style="gap: 10px">
                    <h3 class="page-title">{{ campaign?.name || $t('wc_campaign') }}</h3>
                    <StatusPill v-if="campaign" :status="campaign.status" />
                </div>
                <p v-if="campaign" class="page-subtitle">
                    {{ $t('wc_created_by', { name: campaign.created_by || '—', date: formatDateTime(campaign.created_at, locale) }) }}
                </p>
            </div>
            <div class="d-flex align-items-center" style="gap: 8px">
                <router-link to="/whatsapp-campaigns" class="toolbar-button">{{ $t('wc_back_to_campaigns') }}</router-link>
                <button type="button" class="toolbar-button" :disabled="loading" @click="refresh">{{ $t('activity_refresh') }}</button>
                <button v-if="isSending" type="button" class="toolbar-button is-danger" :disabled="cancelling" @click="cancel">
                    {{ $t('wc_cancel_campaign') }}
                </button>
            </div>
        </div>

        <section v-if="campaign" class="wc-card">
            <div class="wc-card-body">
                <dl class="wc-stats mb-3">
                    <div v-for="stat in stats" :key="stat.key" class="wc-stat">
                        <dt>{{ $t(stat.key) }}</dt>
                        <dd>{{ stat.value.toLocaleString(locale) }}</dd>
                    </div>
                </dl>
                <div class="wc-progress" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
                    <span :style="{ width: `${percent}%` }" />
                </div>
                <p class="wc-progress-label mt-2 mb-0">
                    {{ isSending ? $t('wc_progress_sending', { percent }) : $t('wc_progress_done', { percent }) }}
                    · {{ $t('wc_template_used', { name: campaign.template_name, language: campaign.template_language }) }}
                </p>
            </div>
        </section>

        <section class="wc-card" style="overflow: hidden">
            <div class="wc-card-body">
                <div class="wc-filters">
                    <div class="wc-filter wc-filter-wide">
                        <label for="wc-search">{{ $t('search') }}</label>
                        <input id="wc-search" v-model.trim="filters.search" type="search" class="wc-control" maxlength="100"
                            :placeholder="$t('wc_search_placeholder')" />
                    </div>
                    <div class="wc-filter">
                        <label for="wc-status">{{ $t('cm_status') }}</label>
                        <select id="wc-status" v-model="filters.status" class="wc-control">
                            <option value="">{{ $t('activity_all') }}</option>
                            <option v-for="status in WHATSAPP_STATUSES" :key="status" :value="status">{{ $t(`cr_status_${status}`) }}</option>
                        </select>
                    </div>
                </div>
            </div>

            <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="total" :headers="headers"
                :items="rows" :loading="loading" :rows-items="[10, 25, 50, 100]" buttons-pagination
                :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
                :empty-message="$t('no_data_found')" theme-color="#9A77BC" table-class-name="rm-table">
                <template #item-business_name="item">
                    <ReportCell :primary="item.business_name" :secondary="item.branch_name" />
                </template>
                <template #item-status="item">
                    <div class="status-cell">
                        <StatusPill :status="item.status" />
                        <small v-if="reasonText(item)" class="reason" :title="reasonText(item)">{{ reasonText(item) }}</small>
                    </div>
                </template>
                <template #item-sent_at="item">
                    <ReportCell v-if="item.sent_at" :primary="formatDate(item.sent_at, locale)" :secondary="formatTime(item.sent_at, locale)" />
                    <span v-else>—</span>
                </template>
            </Vue3EasyDataTable>
        </section>
    </div>
</template>

<style scoped>
.wc-card + .wc-card {
    margin-top: 16px;
}

.status-cell {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 4px 0;
}

.reason {
    max-width: 260px;
    overflow: hidden;
    color: #667085;
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
