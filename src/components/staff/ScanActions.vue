<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../common/AppIcon.vue'
import { SCAN_PAGES } from '../../helpers/navigation'
import { hasPermission } from '../../helpers/authHelper'
import '../../assets/css/staff-self.css'

const actions = computed(() => SCAN_PAGES.filter((page) => page.needs.every(hasPermission) && page.when()))
</script>

<template>
    <div v-if="actions.length" class="sf-actions">
        <RouterLink v-for="action in actions" :key="action.to" :to="action.to" class="sf-action">
            <AppIcon :name="action.icon" :size="32" />
            <div>
                <strong>{{ $t(action.label) }}</strong>
                <span>{{ $t(`${action.label}_subtitle`) }}</span>
            </div>
        </RouterLink>
    </div>
</template>
