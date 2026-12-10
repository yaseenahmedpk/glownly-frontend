<script setup>
import { useI18n } from 'vue-i18n';
import { actionLabel, actionTone } from '../../helpers/activityLog';

defineProps({
    action: {
        type: String,
        required: true,
    },
});

const { t, te } = useI18n();
</script>

<template>
    <span class="action-badge" :class="`tone-${actionTone(action)}`">{{ actionLabel(t, te, action) }}</span>
</template>

<style scoped>
.action-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    white-space: nowrap;
}

.action-badge::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

.tone-success { color: #067647; background: #ecfdf3; }
.tone-info { color: #175cd3; background: #eff8ff; }
.tone-danger { color: #b42318; background: #fef3f2; }
.tone-warning { color: #b54708; background: #fffaeb; }
.tone-teal { color: #0e7090; background: #ecfdff; }
.tone-neutral { color: #475467; background: #f2f4f7; }
</style>
