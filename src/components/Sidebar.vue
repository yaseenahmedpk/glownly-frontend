<script setup>
import { computed, reactive, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './common/AppIcon.vue'
import SidebarAccount from './SidebarAccount.vue'
import { useUiStore } from '../stores/ui'
import { menuEntries } from '../helpers/navigation'
import logo from '../assets/images/remaken_logo.png'
import logoMark from '../assets/images/remaken_admin.png'

const ui = useUiStore()
const route = useRoute()

const isActive = (item) => item.routes.includes(route.name)

const entries = computed(menuEntries)
const groups = computed(() => entries.value.filter((entry) => entry.items))
const inGroup = (group) => group.items.some(isActive)
const openGroups = reactive({})

const openActiveGroup = () => groups.value.filter(inGroup).forEach((group) => { openGroups[group.key] = true })
openActiveGroup()

const toggleGroup = (key) => {
    // Collapsed to icons on a desktop: make room for the labels first.
    if (ui.sidebarOpen && !ui.isSmallScreen()) {
        ui.closeSidebar()
        openGroups[key] = true
        return
    }
    openGroups[key] = !openGroups[key]
}

watch(() => route.name, () => {
    openActiveGroup()
    if (ui.isSmallScreen()) ui.closeSidebar()
})
</script>

<template>
    <aside class="rm-sidebar">
        <div class="rm-sidebar-head">
            <RouterLink to="/dashboard" class="rm-logo" aria-label="Remaken">
                <img :src="logo" alt="" class="rm-logo-full" />
                <img :src="logoMark" alt="" class="rm-logo-mark" />
            </RouterLink>
            <button type="button" class="rm-icon-button rm-sidebar-close" :aria-label="$t('close')"
                @click="ui.closeSidebar()">
                <AppIcon name="close" />
            </button>
        </div>

        <nav class="rm-nav" :aria-label="$t('main_menu')">
            <template v-for="entry in entries" :key="entry.key || entry.to">
                <RouterLink v-if="!entry.items" :to="entry.to" class="rm-nav-item"
                    :class="{ 'is-active': isActive(entry) }" :title="$t(entry.label)"
                    :aria-current="isActive(entry) ? 'page' : undefined">
                    <AppIcon :name="entry.icon" />
                    <span>{{ $t(entry.label) }}</span>
                </RouterLink>
                <template v-else>
                    <button type="button" class="rm-nav-item" :class="{ 'is-active': inGroup(entry) && !openGroups[entry.key] }"
                        :title="$t(entry.key)" :aria-expanded="!!openGroups[entry.key]" @click="toggleGroup(entry.key)">
                        <AppIcon :name="entry.icon" />
                        <span>{{ $t(entry.key) }}</span>
                        <AppIcon name="chevron" :size="16" class="rm-nav-chevron" />
                    </button>
                    <div v-show="openGroups[entry.key]" class="rm-subnav">
                        <RouterLink v-for="item in entry.items" :key="item.to" :to="item.to" class="rm-nav-item"
                            :class="{ 'is-active': isActive(item) }" :title="$t(item.label)" :aria-current="isActive(item) ? 'page' : undefined">
                            <span>{{ $t(item.label) }}</span>
                        </RouterLink>
                    </div>
                </template>
            </template>
        </nav>

        <SidebarAccount />
    </aside>
</template>
