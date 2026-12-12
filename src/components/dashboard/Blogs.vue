<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table';
import 'vue3-easy-data-table/dist/style.css';
import { computed, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { hasPermission } from '../../helpers/authHelper';

const { t, locale } = useI18n();

const props = defineProps({
    blogs: {
        type: Array,
        default: () => [],
    },
    loading: Boolean,
});

const emit = defineEmits(['edit', 'delete', 'toggleStatus']);

const search = ref('');

onBeforeRouteLeave(() => {
    document.querySelectorAll('.tooltip').forEach((el) => el.remove());
});

const getDisplayStatus = (blog) => {
    if (blog.status !== 'published') {
        return 'draft';
    }
    return new Date(blog.published_at) > new Date() ? 'scheduled' : 'published';
};

const statusClasses = {
    draft: '',
    scheduled: 'is-warning',
    published: 'is-success',
};

const rows = computed(() =>
    props.blogs.map((blog) => ({ ...blog, display_status: getDisplayStatus(blog) }))
);

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleDateString(locale.value, { year: 'numeric', month: 'short', day: 'numeric' })
        : '-';

const headers = computed(() => [
    { text: t('id'), value: 'id', sortable: true },
    { text: t('title'), value: 'title', sortable: true },
    { text: t('category'), value: 'category', sortable: true },
    { text: t('slug'), value: 'slug', sortable: true },
    { text: t('publish_date'), value: 'published_at', sortable: true },
    { text: t('status'), value: 'display_status', sortable: true },
    { text: t('action'), value: 'action', sortable: false },
]);
</script>

<template>
    <input v-model="search" type="search" class="form-control blog-search mb-3" :placeholder="$t('search')"
        :aria-label="$t('search')" />
    <Vue3EasyDataTable :headers="headers" :items="rows" :loading="loading" :search-field="['title', 'slug', 'category']"
        :search-value="search" sort-by="id" sort-type="desc" :rows-per-page="10"
        :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
        :empty-message="$t('no_data_found')" buttons-pagination theme-color="#9A77BC"
        table-class-name="rm-table" :hide-footer="rows.length <= 10">
        <template #item-title="item">
            <span class="rm-cell-main">{{ item.title }}</span>
        </template>
        <template #item-category="item">
            <span>{{ item.category || '-' }}</span>
        </template>
        <template #item-published_at="item">
            <span>{{ formatDate(item.published_at) }}</span>
        </template>
        <template #item-display_status="item">
            <span class="rm-pill" :class="statusClasses[item.display_status]">{{ $t(item.display_status) }}</span>
        </template>
        <template #item-action="item">
            <div class="rm-actions">
                <button v-if="hasPermission('can_edit_blog')" type="button" class="blog-action text-success"
                    :aria-label="$t('edit')" v-tooltip="{ text: $t('edit'), placement: 'left' }"
                    @click="emit('edit', item)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                        stroke-width="1.5" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round"
                            d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                    </svg>
                </button>
                <button v-if="hasPermission('can_delete_blog')" type="button" class="blog-action text-danger ml-2"
                    :aria-label="$t('delete')" v-tooltip="{ text: $t('delete'), placement: 'top' }"
                    @click="emit('delete', item)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                        stroke-width="1.5" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round"
                            d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                    </svg>
                </button>
                <button v-if="hasPermission('can_edit_blog')" type="button" class="blog-action ml-2"
                    :class="item.status === 'published' ? 'text-warning' : 'text-primary'"
                    :aria-label="item.status === 'published' ? $t('unpublish') : $t('publish')"
                    v-tooltip="{ text: item.status === 'published' ? $t('unpublish') : $t('publish'), placement: 'top' }"
                    @click="emit('toggleStatus', item)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                        stroke-width="1.5" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round"
                            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
                    </svg>
                </button>
            </div>
        </template>
    </Vue3EasyDataTable>
</template>

<style scoped>
.blog-search {
    max-width: 320px;
}

.blog-action {
    background: none;
    border: 0;
    padding: 0;
    line-height: 1;
    cursor: pointer;
}
</style>
