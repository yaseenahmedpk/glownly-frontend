<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Vue3EasyDataTable from 'vue3-easy-data-table'
import 'vue3-easy-data-table/dist/style.css'
import ReportCell from '../../../components/customers/ReportCell.vue'
import ListingStatus from '../../../components/listing/ListingStatus.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { formatDate, formatTime } from '../../../helpers/activityLog'
import { isListingSubmission, useUserNotifications } from '../../../helpers/userNotifications'
import { getListingReviews } from '../../../services/listingReviewService'

const FILTERS = ['review', 'live', 'changes_requested', 'paused']

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const filter = ref(FILTERS.includes(route.query.filter) ? route.query.filter : 'review')
const search = ref('')
const serverOptions = ref({ page: 1, rowsPerPage: 25 })

const { data, loading, error, load } = useLoader(async () => (await getListingReviews({
    filter: filter.value,
    search: search.value || undefined,
    page: serverOptions.value.page,
    per_page: serverOptions.value.rowsPerPage,
})).data, null)

const headers = computed(() => [
    { text: t('business'), value: 'business_name' },
    { text: t('city'), value: 'city' },
    { text: t('lr_sent'), value: 'submitted_at' },
    { text: t('status'), value: 'status' },
    { text: '', value: 'open' },
])

useUserNotifications((notification) => {
    if (isListingSubmission(notification)) load()
})

let timer = null
const fromFirstPage = () => {
    clearTimeout(timer)
    if (serverOptions.value.page === 1) load()
    else serverOptions.value = { ...serverOptions.value, page: 1 }
}
watch(serverOptions, load)
watch(filter, (value) => {
    router.replace({ query: value === 'review' ? {} : { filter: value } })
    fromFirstPage()
})
watch(search, () => {
    clearTimeout(timer)
    timer = setTimeout(fromFirstPage, 400)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
    <StaffPage :title="$t('lr_title')" :subtitle="$t('lr_subtitle')" :loading="loading && !data" :failed="Boolean(error)"
        @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <div class="sf-tabs">
                    <button v-for="item in FILTERS" :key="item" type="button" :aria-pressed="filter === item"
                        @click="filter = item">
                        {{ $t(item === 'review' ? 'lr_to_review' : `bl_status_${item}`) }}
                        <template v-if="data">({{ data.counts[item] }})</template>
                    </button>
                </div>
                <div class="sf-field is-end lr-search">
                    <label for="lr-search">{{ $t('search') }}</label>
                    <input id="lr-search" v-model.trim="search" type="search" class="sf-control" maxlength="100"
                        :placeholder="$t('lr_search')" />
                </div>
            </div>
        </template>

        <div class="sf-table">
            <Vue3EasyDataTable v-model:server-options="serverOptions" :server-items-length="data.pagination.total"
                :headers="headers" :items="data.data" :loading="loading" :rows-items="[10, 25, 50]" buttons-pagination
                :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
                :empty-message="$t(filter === 'review' && !search ? 'lr_empty' : 'no_data_found')" theme-color="#9A77BC"
                table-class-name="rm-table" :hide-footer="data.pagination.total <= 10">
                <template #item-business_name="item">
                    <div class="lr-shop">
                        <img v-if="item.photo_url" :src="item.photo_url" alt="" />
                        <ReportCell :primary="item.business_name" :secondary="`${item.branch_name} · ${item.branch_code || '—'}`" />
                    </div>
                </template>
                <template #item-submitted_at="item">
                    <ReportCell v-if="item.submitted_at" :primary="formatDate(item.submitted_at, locale)"
                        :secondary="formatTime(item.submitted_at, locale)" />
                </template>
                <template #item-status="item">
                    <ListingStatus :status="item.status" :recheck="item.needs_recheck" />
                </template>
                <template #item-open="item">
                    <RouterLink :to="{ name: 'ListingReviewDetails', params: { id: item.id } }"
                        class="btn btn-sm btn-outline-primary" :aria-label="`${$t('lr_open')}: ${item.business_name}`">
                        {{ $t('lr_open') }}
                    </RouterLink>
                </template>
            </Vue3EasyDataTable>
        </div>
    </StaffPage>
</template>

<style scoped>
.lr-search {
    width: min(280px, 100%);
}

.lr-shop {
    display: flex;
    align-items: center;
    gap: 12px;
}

.lr-shop img {
    flex: none;
    width: 64px;
    height: 44px;
    border-radius: 8px;
    object-fit: cover;
}
</style>
