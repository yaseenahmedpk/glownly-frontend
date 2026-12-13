<script setup>
import { useId } from 'vue'

/**
 * Draws a form from a list of fields:
 * { key, label, type: text | number | time | textarea | select | switch | checks | date | url, hint?, options?, required?, min?, max?, step?, show? }
 */
defineProps({ fields: { type: Array, required: true } })
const form = defineModel({ type: Object, required: true })
const id = useId()
</script>

<template>
    <template v-for="field in fields" :key="field.key">
        <label v-if="field.type === 'switch'" class="sf-switch">
            <input v-model="form[field.key]" type="checkbox" />
            <span>
                {{ field.label }}
                <small v-if="field.hint">{{ field.hint }}</small>
            </span>
        </label>
        <fieldset v-else-if="field.type === 'checks'" class="sf-checks">
            <legend>{{ field.label }}</legend>
            <label v-for="option in field.options" :key="option.value" class="sf-switch">
                <input v-model="form[field.key]" type="checkbox" :value="option.value" />
                <span>{{ option.label }}</span>
            </label>
        </fieldset>
        <div v-else class="sf-field">
            <label :for="`${id}-${field.key}`">{{ field.label }}</label>
            <select v-if="field.type === 'select'" :id="`${id}-${field.key}`" v-model="form[field.key]" class="sf-control">
                <option v-for="option in field.options" :key="String(option.value)" :value="option.value">{{ option.label }}</option>
            </select>
            <textarea v-else-if="field.type === 'textarea'" :id="`${id}-${field.key}`" v-model="form[field.key]"
                class="sf-control" rows="3" maxlength="1000"></textarea>
            <input v-else :id="`${id}-${field.key}`" v-model="form[field.key]" :type="field.type" :min="field.min"
                :max="field.max" :step="field.step" class="sf-control" maxlength="255" />
            <span v-if="field.hint" class="sf-sub mt-1">{{ field.hint }}</span>
        </div>
    </template>
</template>
