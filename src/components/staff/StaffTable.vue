<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table'
import 'vue3-easy-data-table/dist/style.css'

defineProps({
    headers: { type: Array, required: true },
    items: { type: Array, required: true },
    emptyMessage: { type: String, required: true },
})
</script>

<template>
    <div class="sf-table">
        <Vue3EasyDataTable :headers="headers" :items="items" :rows-per-page="10" :rows-items="[10, 25, 50]"
            buttons-pagination :hide-footer="items.length <= 10"
            :rows-per-page-message="$t('activity_rows_per_page')" :rows-of-page-separator-message="$t('activity_of')"
            :empty-message="emptyMessage" theme-color="#9A77BC" table-class-name="rm-table">
            <template v-for="(_, name) in $slots" :key="name" #[name]="item">
                <slot :name="name" v-bind="item" />
            </template>
        </Vue3EasyDataTable>
    </div>
</template>
