<script setup>
defineProps({
    businesses: { type: Array, required: true },
    modelValue: { type: Number, default: null },
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
    <div class="sf-field">
        <label for="sa-business">{{ $t('business_name') }}</label>
        <select id="sa-business" :value="modelValue" class="sf-control" :disabled="!businesses.length"
            @change="emit('update:modelValue', Number($event.target.value))">
            <option v-for="business in businesses" :key="business.id" :value="business.id">{{ business.business_name }}</option>
        </select>
    </div>
</template>
