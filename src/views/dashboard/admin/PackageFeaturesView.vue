<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EntityList from '../../../components/manage/EntityList.vue'
import { deleteFeature, getFeatures, saveFeature } from '../../../services/superAdminService'

const KEY_PATTERN = /^[a-z][a-z0-9_]*$/

const { t } = useI18n()

const headers = computed(() => [
    { text: t('pk_feature'), value: 'name' },
    { text: t('pk_packages'), value: 'packages_count' },
    { text: t('pk_business_overrides'), value: 'overrides_count' },
    { text: t('status'), value: 'is_active' },
])
const fields = (row) => [
    { key: 'name', label: t('name'), type: 'text', required: true },
    {
        key: 'key', label: t('pk_feature_key'), hint: t('pk_feature_key_hint'), type: 'text', required: true,
        show: () => !row, check: (value) => (KEY_PATTERN.test(value) ? '' : t('pk_feature_key_invalid')),
    },
    { key: 'description', label: t('description'), type: 'textarea' },
    { key: 'is_active', label: t('active'), hint: t('pk_feature_active_hint'), type: 'switch', fallback: 1 },
]
const fetchRows = async () => (await getFeatures()).data.data
const save = (id, payload) => {
    const body = { ...payload }
    if (id) delete body.key
    return saveFeature(id, body)
}
</script>

<template>
    <EntityList :title="$t('pk_features')" :subtitle="$t('pk_features_subtitle')" :add-label="$t('pk_add_feature')"
        :empty-message="$t('pk_no_features')" :delete-confirm="$t('pk_delete_feature_confirm')" :headers="headers"
        :fields="fields" :name-of="(row) => row.name" :fetch-rows="fetchRows" :save="save" :remove="deleteFeature">
        <template #item-name="item">
            <span class="rm-cell-main">{{ item.name }}</span>
            <span class="sf-sub"><code>{{ item.key }}</code></span>
            <span v-if="item.description" class="sf-sub">{{ item.description }}</span>
        </template>
        <template #item-is_active="item">
            <span class="rm-pill" :class="item.is_active ? 'is-success' : 'is-danger'">
                {{ $t(item.is_active ? 'active' : 'inactive') }}
            </span>
        </template>
    </EntityList>
</template>
