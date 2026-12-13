<script setup>
import { useI18n } from 'vue-i18n'
import { staffTone } from '../../helpers/staffSelf'
import { humanize } from '../../helpers/activityLog'

defineProps({ status: { type: String, default: '' } })
const { t, te } = useI18n()
const label = (status) => (te(`sf_status_${status}`) ? t(`sf_status_${status}`) : humanize(status))
</script>

<template>
    <span v-if="status" class="rm-pill" :class="staffTone(status)">{{ label(status) }}</span>
    <span v-else>—</span>
</template>
