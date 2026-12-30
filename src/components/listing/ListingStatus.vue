<script setup>
defineProps({
    status: { type: String, required: true },
    recheck: Boolean,
})
const TONES = { pending: 'is-warning', live: 'is-success', changes_requested: 'is-danger' }
</script>

<template>
    <span>
        <span class="rm-pill" :class="TONES[status]">{{ $t(`bl_status_${status}`) }}</span>
        <span v-if="recheck" class="rm-pill is-warning ml-1">{{ $t('lr_recheck') }}</span>
    </span>
</template>
