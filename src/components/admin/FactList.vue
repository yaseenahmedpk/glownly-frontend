<script setup>
/** Label and value pairs; an empty value shows as a dash. */
defineProps({ facts: { type: Array, required: true } })
</script>

<template>
    <dl class="sf-facts">
        <div v-for="fact in facts" :key="fact.label">
            <dt>{{ fact.label }}</dt>
            <dd>{{ fact.value || fact.value === 0 ? fact.value : '—' }}</dd>
        </div>
    </dl>
</template>
