<script setup>
defineProps({
    primary: { type: [String, Number], default: '' },
    secondary: { type: [String, Number], default: '' },
})
</script>

<template>
    <div class="report-cell">
        <div class="text-nowrap font-weight-bold">{{ primary || '—' }}</div>
        <div v-if="secondary" class="report-cell-secondary">{{ secondary }}</div>
    </div>
</template>

<style scoped>
.report-cell {
    line-height: 1.4;
}

.report-cell-secondary {
    color: #667085;
    font-size: 12px;
}
</style>
