<script setup>
defineProps({ stats: { type: Array, required: true } })
</script>

<template>
    <dl class="sf-stats">
        <div v-for="stat in stats" :key="stat.label" class="db-card">
            <dt>{{ stat.label }}</dt>
            <dd>{{ stat.value }}</dd>
        </div>
    </dl>
</template>
