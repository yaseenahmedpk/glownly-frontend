<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { groupByModule } from '../../helpers/permissionModules'

const props = defineProps({
    rolePermissions: { type: Array, default: () => [] },
    saving: Boolean,
    readOnly: Boolean,
})
const emit = defineEmits(['savePermissions', 'dirtyChange'])
const { t } = useI18n()

const selected = ref(new Set())
const search = ref('')

const granted = computed(() => new Set(props.rolePermissions.filter((p) => Number(p.status) === 1).map((p) => p.id)))
const reset = () => {
    selected.value = new Set(granted.value)
}
watch(granted, reset, { immediate: true })

const changes = computed(() =>
    props.rolePermissions.filter((p) => selected.value.has(p.id) !== granted.value.has(p.id)).length)
watch(changes, (count) => emit('dirtyChange', count > 0))

const countSelected = (permissions) => permissions.filter((p) => selected.value.has(p.id)).length

const modules = computed(() =>
    groupByModule(props.rolePermissions).map((module) => ({ ...module, title: t(`rp_module_${module.key}`) })))

// A match on the module's name keeps all of its permissions.
const visibleModules = computed(() => {
    const term = search.value.trim().toLowerCase()
    return modules.value
        .map((module) => ({
            ...module,
            shown: !term || module.title.toLowerCase().includes(term)
                ? module.permissions
                : module.permissions.filter((p) => p.label.toLowerCase().includes(term) || p.name.includes(term)),
        }))
        .filter((module) => module.shown.length)
        .map((module) => {
            const shownSelected = countSelected(module.shown)
            return {
                ...module,
                selectedCount: countSelected(module.permissions),
                allSelected: shownSelected === module.shown.length,
                someSelected: shownSelected > 0 && shownSelected < module.shown.length,
            }
        })
})

const setSelected = (permissions, checked) => {
    const next = new Set(selected.value)
    permissions.forEach((p) => (checked ? next.add(p.id) : next.delete(p.id)))
    selected.value = next
}

const save = () => emit('savePermissions', [...selected.value])
</script>

<template>
    <div class="rp-toolbar">
        <input v-model="search" type="search" class="form-control rp-search" :placeholder="$t('rp_search')"
            :aria-label="$t('rp_search')" />
        <span class="rp-total">
            {{ $t('rp_granted_count', { granted: selected.size, total: rolePermissions.length }) }}
        </span>
    </div>

    <p v-if="readOnly" class="rp-notice" role="status">{{ $t('rp_read_only') }}</p>

    <div v-if="!visibleModules.length" class="db-card db-empty">
        <p class="mb-0">{{ $t('no_data_found') }}</p>
    </div>

    <section v-for="module in visibleModules" :key="module.key" class="db-card rp-module"
        :aria-labelledby="`rp-${module.key}`">
        <header class="rp-module-head">
            <span class="rp-icon"><AppIcon :name="module.icon" /></span>
            <h2 :id="`rp-${module.key}`">{{ module.title }}</h2>
            <span class="rp-count">{{ module.selectedCount }} / {{ module.permissions.length }}</span>
            <label v-if="!readOnly" class="rp-all">
                <input type="checkbox" :checked="module.allSelected" :indeterminate="module.someSelected"
                    :disabled="saving" :aria-label="`${$t('rp_select_all')}: ${module.title}`"
                    @change="setSelected(module.shown, $event.target.checked)" />
                {{ $t('rp_select_all') }}
            </label>
        </header>
        <div class="rp-grid">
            <label v-for="permission in module.shown" :key="permission.id" class="rp-item"
                :class="{ 'is-on': selected.has(permission.id), 'is-locked': readOnly }">
                <input type="checkbox" :checked="selected.has(permission.id)" :disabled="readOnly || saving"
                    @change="setSelected([permission], $event.target.checked)" />
                <span>
                    {{ permission.label }}
                    <small>{{ permission.name }}</small>
                </span>
            </label>
        </div>
    </section>

    <div v-if="changes && !readOnly" class="rp-savebar">
        <span role="status">
            {{ selected.size ? $t('rp_unsaved', { count: changes }) : $t('rp_need_one') }}
        </span>
        <button type="button" class="btn btn-outline-primary" :disabled="saving" @click="reset">
            {{ $t('rp_discard') }}
        </button>
        <!-- The API refuses an empty list. -->
        <button type="button" class="btn btn-primary" :disabled="saving || !selected.size" @click="save">
            {{ saving ? $t('saving') : $t('save') }}
        </button>
    </div>
</template>

<style scoped>
.rp-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
    margin-bottom: 16px;
}

.rp-search {
    flex: 1 1 260px;
    max-width: 420px;
    background: #fff;
}

.rp-total {
    margin-left: auto;
    color: #665e70;
    font-size: 14px;
}

.rp-notice {
    margin-bottom: 16px;
    padding: 12px 16px;
    border-radius: 10px;
    background: #ece5f5;
    color: #4d3569;
}

.rp-module {
    margin-bottom: 16px;
}

.rp-module-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-bottom: 14px;
}

.rp-module-head h2 {
    margin: 0;
    color: inherit;
    font-size: 16px;
    font-weight: 700;
}

.rp-icon {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: #ece5f5;
    color: #74509a;
}

.rp-count {
    color: #665e70;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
}

.rp-all {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 0 auto;
    font-size: 14px;
    cursor: pointer;
}

.rp-all input,
.rp-item input {
    flex: none;
    width: 18px;
    height: 18px;
    accent-color: #74509a;
}

.rp-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
    gap: 10px;
}

.rp-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-width: 0;
    margin: 0;
    padding: 10px 12px;
    border: 1px solid #ebe6f0;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
}

.rp-item:hover {
    border-color: #c9b8dc;
}

.rp-item.is-on {
    border-color: #c9b8dc;
    background: #faf8fc;
}

.rp-item.is-locked {
    cursor: default;
}

.rp-item input {
    margin-top: 2px;
}

.rp-item span {
    min-width: 0;
}

.rp-item small {
    display: block;
    color: #665e70;
    font-size: 12px;
    font-weight: 400;
    overflow-wrap: anywhere;
}

.rp-savebar {
    position: sticky;
    bottom: 16px;
    z-index: 10;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    border: 1px solid #ded7e6;
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(34, 27, 43, 0.14);
}

.rp-savebar span {
    flex: 1 1 180px;
    font-weight: 600;
}

@media (max-width: 575px) {
    .rp-savebar span {
        flex-basis: 100%;
    }

    .rp-savebar .btn {
        flex: 1;
    }
}
</style>

<style>
/* The theme's overflow: hidden would keep the save bar from sticking. */
.content-page:has(.rp-savebar) {
    overflow: clip;
}
</style>
