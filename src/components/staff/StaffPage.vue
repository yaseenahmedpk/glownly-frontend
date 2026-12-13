<script setup>
import '../../assets/css/dashboard-overview.css'
import '../../assets/css/staff-self.css'

defineProps({
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    loading: Boolean,
    failed: Boolean,
})
defineEmits(['retry'])
</script>

<template>
    <Teleport defer to="#topbar-slot">
        <div class="db-heading">
            <div>
                <h1>{{ title }}</h1>
                <p v-if="subtitle">{{ subtitle }}</p>
            </div>
        </div>
    </Teleport>

    <div class="sf-page">
        <slot name="toolbar" />

        <div v-if="failed" class="db-card db-empty" role="alert">
            <p>{{ $t('sf_load_failed') }}</p>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="$emit('retry')">{{ $t('retry') }}</button>
        </div>
        <div v-else-if="loading" class="db-loading">
            <div class="spinner-border" role="status"><span class="sr-only">{{ $t('loading') }}</span></div>
        </div>
        <slot v-else />
    </div>
</template>
