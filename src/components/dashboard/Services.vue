<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table';
import 'vue3-easy-data-table/dist/style.css';
import { computed, ref } from 'vue';
import { onBeforeRouteLeave } from "vue-router";
import { useI18n } from 'vue-i18n';
import AppIcon from '../common/AppIcon.vue';
import { hasPermission } from '../../helpers/authHelper';

const { t } = useI18n();

defineProps({
    services: {
        type: Array,
        default: () => [],
    },
    loading: Boolean,
});
onBeforeRouteLeave(() => {
    document.querySelectorAll(".tooltip").forEach(el => el.remove());
});
const emit = defineEmits(['serviceData', 'deleteService'])

const search = ref('');
// The table reads the search as a regular expression.
const searchValue = computed(() => search.value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const selectService = (service) => emit('serviceData', service);

const money = (value) => Number(value).toFixed(2).replace(/\.00$/, '');
const priceText = (service) => {
    const prices = (service.branch_services || []).map((row) => Number(row.price));
    if (!prices.length) return '';
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    return low === high ? `RM ${money(low)}` : `RM ${money(low)} – ${money(high)}`;
};

const deleteService = (service) => {
    emit('deleteService', service.id);
}

const headers = computed(() => {
    return [
        { text: t('id'), value: 'id', sortable: true },
        { text: t('name'), value: 'name', sortable: true },
        { text: t('image'), value: 'image_url', sortable: false },
        { text: t('category'), value: 'category_name', sortable: true },
        { text: t('price'), value: 'price', sortable: false },
        { text: t('duration_minutes'), value: 'duration_minutes', sortable: true },
        { text: t('is_active'), value: 'is_active', sortable: false },
        { text: t('action'), value: 'action', sortable: false },
    ];
});
</script>
<template>
    <input v-model="search" type="search" class="form-control svc-search" :placeholder="$t('svc_search')"
        :aria-label="$t('svc_search')" />
    <Vue3EasyDataTable :headers="headers" :items="services" :loading="loading" :search-field="['name', 'category.name']"
        :search-value="searchValue" :sort-by="'id'" :sort-type="'asc'" :rows-per-page="10"
        :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
        :empty-message="$t('no_data_found')" :buttons-pagination="true" theme-color="#9A77BC"
        table-class-name="rm-table" :hide-footer="services.length <= 10">
        <template #item-name="item">
            <span class="rm-cell-main">{{ item.name }}</span>
        </template>
        <template #item-category_name="item">
            <span>{{ item.category?.name || '-' }}</span>
        </template>
        <template #item-image_url="item">
            <img v-if="item.image_url" :src="item.image_url" alt="Service" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;" />
            <span v-else class="svc-thumb-empty"><AppIcon name="image" :size="24" /></span>
        </template>
        <template #item-price="item">
            <span v-if="priceText(item)" class="svc-price">{{ priceText(item) }}</span>
            <span v-else class="rm-pill is-warning">{{ $t('svc_no_price') }}</span>
        </template>
        <template #item-duration_minutes="item">
            <span>{{ item.duration_minutes ? item.duration_minutes + ' min' : '-' }}</span>
        </template>
        <template #item-is_active="item">
            <span class="rm-pill" :class="item.is_active ? 'is-success' : 'is-danger'">
                {{ item.is_active ? t('active') : t('inactive') }}
            </span>
        </template>
        <template #item-action="item">
            <div class="rm-actions">
                <svg v-if="hasPermission('can_edit_service')"
                    xmlns="http://www.w3.org/2000/svg" width="18" style="color:green;cursor: pointer;"
                    @click="selectService(item)" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                    class="size-6" v-tooltip="{ text: $t('edit'), placement: 'left' }">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                </svg>
                <svg v-if="hasPermission('can_delete_service')"
                    xmlns="http://www.w3.org/2000/svg" width="18" style="color:red;cursor: pointer;"
                    @click="deleteService(item)" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                    class="size-6 ml-2" v-tooltip="{ text: $t('delete'), placement: 'top' }">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                </svg>
            </div>
        </template>
    </Vue3EasyDataTable>
</template>

<style scoped>
.svc-search {
    max-width: 360px;
    margin-bottom: 16px;
}

.svc-thumb-empty {
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    border-radius: 8px;
    background: #ece5f5;
    color: #74509a;
}

.svc-price {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
</style>
