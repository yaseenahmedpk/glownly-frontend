<script setup>
import { statusTone } from '../../helpers/customerReport'

defineProps({
    status: { type: String, default: null },
})
</script>

<template>
    <span v-if="status" class="rm-pill" :class="statusTone(status)">{{ $t(`cr_status_${status}`) }}</span>
    <span v-else>—</span>
</template>
