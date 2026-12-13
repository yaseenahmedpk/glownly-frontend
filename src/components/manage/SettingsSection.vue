<script setup>
import { toRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FormFields from './FormFields.vue'
import { useFieldForm } from './useFieldForm'
import { useLoader } from '../staff/useLoader'
import { useToast } from '../../helpers/useToast'

const props = defineProps({
    fields: { type: Array, required: true },
    /** Resolves to the saved settings. */
    fetchValues: { type: Function, required: true },
    save: { type: Function, required: true },
})
const { t } = useI18n()
const { toast } = useToast()

const { data, loading, error, load } = useLoader(props.fetchValues, null)
const { form, visible, saving, formError, reset, submit } = useFieldForm(toRef(props, 'fields'), {}, props.save)
watch(data, reset)

const onSubmit = async () => {
    if (await submit()) toast(t('mg_settings_saved'))
}
</script>

<template>
    <section class="db-card sf-settings">
        <p v-if="loading" class="mb-0" role="status">{{ $t('loading') }}</p>
        <div v-else-if="error" class="db-empty" role="alert">
            <p>{{ $t('sf_load_failed') }}</p>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="load">{{ $t('retry') }}</button>
        </div>
        <form v-else class="sf-form" novalidate @submit.prevent="onSubmit">
            <FormFields :model-value="form" :fields="visible" />
            <p v-if="formError" class="sf-error" role="alert">{{ formError }}</p>
            <div class="sf-form-actions">
                <button type="submit" class="btn btn-primary" :disabled="saving">{{ $t('save') }}</button>
            </div>
        </form>
    </section>
</template>
