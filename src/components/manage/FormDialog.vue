<script setup>
import { toRef } from 'vue'
import FormFields from './FormFields.vue'
import StaffDialog from '../staff/StaffDialog.vue'
import { useFieldForm } from './useFieldForm'

const props = defineProps({
    title: { type: String, required: true },
    fields: { type: Array, required: true },
    values: { type: Object, default: () => ({}) },
    /** Gets the form's values; a rejected request is shown in the dialog. */
    save: { type: Function, required: true },
    submitLabel: { type: String, default: '' },
    danger: Boolean,
})
const emit = defineEmits(['close', 'saved'])

const { form, visible, saving, formError, submit } = useFieldForm(toRef(props, 'fields'), props.values, props.save)
const onSubmit = async () => {
    if (await submit()) emit('saved')
}
</script>

<template>
    <StaffDialog :title="title" @close="emit('close')">
        <form class="sf-form" novalidate @submit.prevent="onSubmit">
            <slot />
            <FormFields :model-value="form" :fields="visible" />
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="button" class="btn btn-light" @click="emit('close')">{{ $t('cancel') }}</button>
                <button type="submit" class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" :disabled="saving">
                    {{ submitLabel || $t('save') }}
                </button>
            </div>
        </form>
    </StaffDialog>
</template>
