<script setup>
import AppIcon from './common/AppIcon.vue'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
</script>

<template>
    <header class="rm-topbar">
        <button type="button" class="rm-icon-button" :aria-label="$t('toggle_menu')" @click="ui.toggleSidebar()">
            <AppIcon name="menu" :size="22" />
            <span v-if="ui.unreadNotifications" class="rm-menu-dot"></span>
        </button>

        <!-- Screens can place their heading here with <Teleport>. -->
        <div id="topbar-slot" class="rm-topbar-slot"></div>
    </header>
</template>
