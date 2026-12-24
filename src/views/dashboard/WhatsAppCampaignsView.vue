<script setup>
/**
 * Advertisements → WhatsApp Campaigns (super admins): the campaigns sent to
 * pending customers, newest first.
 */
import '../../assets/css/campaigns.css'
import Vue3EasyDataTable from 'vue3-easy-data-table'
import 'vue3-easy-data-table/dist/style.css'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import ReportCell from '../../components/customers/ReportCell.vue'
import StatusPill from '../../components/customers/StatusPill.vue'
import { getCampaigns } from '../../services/whatsAppCampaignService'
import { formatDate, formatTime } from '../../helpers/activityLog'
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'

const { t, locale } = useI18n()
const router = useRouter()

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const serverOptions = ref({ page: 1, rowsPerPage: 25 })

const headers = computed(() => [
    { text: t('wc_campaign'), value: 'name' },
    { text: t('wc_created'), value: 'created_at' },
    { text: t('cm_status'), value: 'status' },
    { text: t('wc_recipients'), value: 'total_recipients' },
    { text: t('wc_progress'), value: 'progress' },
])

/** Messages that are no longer queued (sent, failed or not sent). */
const done = (campaign) => campaign.total_recipients - campaign.counts.queued
const percent = (campaign) => (campaign.total_recipients ? Math.round((done(campaign) / campaign.total_recipients) * 100) : 0)

let latestRequest = 0

const load = async () => {
    const request = ++latestRequest
    loading.value = true
    try {
        const { data } = await getCampaigns({ page: serverOptions.value.page, per_page: serverOptions.value.rowsPerPage })
        if (request !== latestRequest) return
        rows.value = data.data
        total.value = data.pagination.total
    } catch (error) {
        if (request === latestRequest) showErrorAlert(handleApiError(error, t))
    } finally {
        if (request === latestRequest) loading.value = false
    }
}

watch(serverOptions, load, { deep: true })
onMounted(load)
</script>

<template>
    <div class="wc-page">
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
                <h3 class="page-title">{{ $t('wc_whatsapp_campaigns') }}</h3>
                <p class="page-subtitle">{{ $t('wc_subtitle') }}</p>
            </div>
            <div class="d-flex align-items-center" style="gap: 8px">
                <button type="button" class="toolbar-button" :disabled="loading" @click="load">{{ $t('activity_refresh') }}</button>
                <router-link to="/whatsapp-campaigns/new" class="toolbar-button is-primary">{{ $t('wc_new_campaign') }}</router-link>
            </div>
        </div>

        <div class="wc-card" style="overflow: hidden">
            <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="total" :headers="headers"
                :items="rows" :loading="loading" :rows-items="[10, 25, 50, 100]" buttons-pagination
                :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
                :empty-message="$t('wc_no_campaigns')" theme-color="#9A77BC" table-class-name="rm-table"
                body-row-class-name="campaign-row" @click-row="(item) => router.push(`/whatsapp-campaigns/${item.id}`)">
                <template #item-name="item">
                    <ReportCell :primary="item.name" :secondary="item.created_by" />
                </template>
                <template #item-created_at="item">
                    <ReportCell :primary="formatDate(item.created_at, locale)" :secondary="formatTime(item.created_at, locale)" />
                </template>
                <template #item-status="item">
                    <StatusPill :status="item.status" />
                </template>
                <template #item-total_recipients="item">{{ item.total_recipients.toLocaleString(locale) }}</template>
                <template #item-progress="item">
                    <div class="campaign-progress">
                        <div class="wc-progress" role="progressbar" :aria-valuenow="percent(item)" aria-valuemin="0" aria-valuemax="100">
                            <span :style="{ width: `${percent(item)}%` }" />
                        </div>
                        <span class="wc-progress-label">
                            {{ $t('wc_progress_summary', { sent: item.counts.sent, failed: item.counts.failed, skipped: item.counts.skipped }) }}
                        </span>
                    </div>
                </template>
            </Vue3EasyDataTable>
        </div>
    </div>
</template>

<style scoped>
.campaign-progress {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 180px;
    padding: 6px 0;
}

:deep(.campaign-row) {
    cursor: pointer;
}
</style>
