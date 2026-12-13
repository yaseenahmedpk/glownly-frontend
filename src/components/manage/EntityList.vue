<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import FormDialog from './FormDialog.vue'
import StaffPage from '../staff/StaffPage.vue'
import StaffTable from '../staff/StaffTable.vue'
import { useLoader } from '../staff/useLoader'
import { handleApiError } from '../../helpers/handleApiError'
import { useToast } from '../../helpers/useToast'

/** A list with add, edit and delete. `fields(row)` describes the form; row is null for a new one. */
const props = defineProps({
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    addLabel: { type: String, required: true },
    emptyMessage: { type: String, required: true },
    deleteConfirm: { type: String, required: true },
    headers: { type: Array, required: true },
    fields: { type: Function, required: true },
    nameOf: { type: Function, required: true },
    fetchRows: { type: Function, required: true },
    save: { type: Function, required: true },
    remove: { type: Function, required: true },
})
const { t } = useI18n()
const { toast } = useToast()
const editing = ref(null)

const { data: rows, loading, error, load } = useLoader(props.fetchRows, [])

const onSaved = () => {
    editing.value = null
    toast(t('mg_saved'))
    load()
}

const removeRow = async (row) => {
    const { isConfirmed } = await Swal.fire({
        title: t('mg_delete_title', { name: props.nameOf(row) }),
        text: props.deleteConfirm,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: t('delete'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return
    try {
        await props.remove(row.id)
        toast(t('mg_deleted'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error', 5000)
    }
    load()
}
</script>

<template>
    <StaffPage :title="title" :subtitle="subtitle" :loading="loading && !rows.length" :failed="!!error" @retry="load">
        <div class="sf-toolbar">
            <button type="button" class="btn btn-primary is-end" @click="editing = { row: null }">{{ addLabel }}</button>
        </div>
        <StaffTable :headers="[...headers, { text: '', value: 'actions' }]" :items="rows" :empty-message="emptyMessage">
            <template v-for="(_, name) in $slots" :key="name" #[name]="item"><slot :name="name" v-bind="item" /></template>
            <template #item-actions="item">
                <div class="sf-row-actions">
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="editing = { row: { ...item } }">{{ $t('edit') }}</button>
                    <button type="button" class="sf-link-danger" @click="removeRow(item)">{{ $t('delete') }}</button>
                </div>
            </template>
        </StaffTable>
        <FormDialog v-if="editing" :title="editing.row ? nameOf(editing.row) : addLabel" :fields="fields(editing.row)"
            :values="editing.row ?? {}" :save="(payload) => save(editing.row?.id, payload)" @close="editing = null"
            @saved="onSaved" />
    </StaffPage>
</template>
