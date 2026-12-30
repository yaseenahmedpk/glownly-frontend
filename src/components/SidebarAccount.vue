<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import AppIcon from './common/AppIcon.vue'
import malFlag from '../assets/images/mal-flag.png'
import usaFlag from '../assets/images/usaFlag.png'
import zhBadge from '../assets/images/zh-badge.svg'
import { useUiStore } from '../stores/ui'
import { useAuthStore } from '../stores/authStore'
import { useLanguageStore } from '../stores/languageStore'
import { getEcho } from '../services/echo'
import { getNotifications, markAsRead, markAllAsRead } from '../services/notificationService'
import { notificationContent, useUserNotifications } from '../helpers/userNotifications'
import { useToast } from '../helpers/useToast'
import { dateLocale } from '../helpers/staffSelf'

const LANGUAGES = [
    { code: 'en', short: 'EN', name: 'English', flag: usaFlag },
    { code: 'ms', short: 'BM', name: 'Bahasa Melayu', flag: malFlag },
    { code: 'zh', short: '中文', name: '中文', flag: zhBadge },
]

const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { toast } = useToast()
const authStore = useAuthStore()
const languageStore = useLanguageStore()
const { user, company } = storeToRefs(authStore)
const { locale } = storeToRefs(languageStore)

const root = ref(null)
const openMenu = ref(null)
const notifications = ref([])
const selectedNotification = ref(null)
const notificationItems = computed(() => notifications.value.map((item) => ({ ...item, ...notificationContent(item, t) })))

const companyName = computed(() => company.value?.name || company.value?.business_name || '')
const currentLanguage = computed(() => LANGUAGES.find((language) => language.code === locale.value) || LANGUAGES[0])
const initials = computed(() => (user.value?.full_name || '')
    .split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('') || '?')

const formatTime = (value) => new Date(value).toLocaleString(locale.value === 'zh' ? 'zh-CN' : dateLocale(locale.value), {
    dateStyle: 'medium', timeStyle: 'short',
})
const toggle = (menu) => {
    openMenu.value = openMenu.value === menu ? null : menu
}
const closeMenu = () => {
    openMenu.value = null
}
const closeOnOutsideClick = (event) => {
    if (!root.value?.contains(event.target)) closeMenu()
}

const changeLanguage = (code) => {
    languageStore.setLanguage(code)
    closeMenu()
}

const loadNotifications = async () => {
    try {
        const response = await getNotifications()
        notifications.value = response.data.notifications || []
    } catch {
        notifications.value = []
    }
}

const openNotification = async (notification) => {
    if (notification.to) router.push(notification.to)
    else selectedNotification.value = notification
    closeMenu()
    try {
        await markAsRead(notification.id, notification.type)
        notifications.value = notifications.value.filter((item) => item.id !== notification.id)
    } catch (error) {
        console.error('Failed to mark notification as read:', error)
    }
}

const readAll = async () => {
    try {
        await markAllAsRead()
        notifications.value = []
    } catch (error) {
        console.error('Failed to mark all notifications as read:', error)
    }
}

const addNotification = (notification) => {
    notifications.value.unshift(notification)
}

useUserNotifications((notification) => {
    if (notifications.value.some((item) => item.id === notification.id && item.type === notification.type)) return
    addNotification(notification)
    const { summary, tone } = notificationContent(notification, t)
    if (summary) toast(summary, tone, 6000)
})

watch(() => notifications.value.length, (count) => {
    ui.unreadNotifications = count
})
watch(() => route.fullPath, closeMenu)

let channel = null
onMounted(() => {
    document.addEventListener('mousedown', closeOnOutsideClick)
    loadNotifications()
    if (user.value) {
        channel = getEcho()?.private('system_all')
        channel?.listen('.system.notification', addNotification)
    }
})
onUnmounted(() => {
    document.removeEventListener('mousedown', closeOnOutsideClick)
    channel?.stopListening('.system.notification', addNotification)
})
</script>

<template>
    <div ref="root" class="rm-account" @keydown.esc="closeMenu">
        <div v-if="openMenu === 'notifications'" class="rm-menu rm-menu-wide">
            <div class="rm-menu-head">
                <strong>{{ $t('notifications') }}</strong>
                <button v-if="notifications.length" type="button" class="rm-text-button" @click="readAll">
                    {{ $t('mark_all_as_read') }}
                </button>
            </div>
            <div class="rm-notifications">
                <button v-for="notification in notificationItems" :key="`${notification.type}-${notification.id}`" type="button"
                    @click="openNotification(notification)">
                    <span class="rm-notification-icon"><AppIcon name="bell" :size="16" /></span>
                    <span>
                        <strong>{{ notification.title }}</strong>
                        <span>{{ notification.message }}</span>
                        <small v-if="notification.created_at">{{ formatTime(notification.created_at) }}</small>
                    </span>
                </button>
                <p v-if="!notifications.length" class="rm-menu-empty">{{ $t('no_notifications') }}</p>
            </div>
        </div>

        <div v-else-if="openMenu === 'language'" class="rm-menu">
            <button v-for="language in LANGUAGES" :key="language.code" type="button" class="rm-menu-item"
                :lang="language.code" :aria-pressed="locale === language.code" @click="changeLanguage(language.code)">
                <img :src="language.flag" alt="" />
                {{ language.name }}
                <AppIcon v-if="locale === language.code" name="check" :size="17" class="rm-menu-check" />
            </button>
        </div>

        <div v-else-if="openMenu === 'profile'" class="rm-menu">
            <RouterLink to="/profile" class="rm-menu-item" @click="closeMenu">
                <AppIcon name="staff" :size="18" /> {{ $t('my_profile') }}
            </RouterLink>
            <RouterLink to="/edit-profile" class="rm-menu-item" @click="closeMenu">
                <AppIcon name="settings" :size="18" /> {{ $t('edit_profile') }}
            </RouterLink>
            <button type="button" class="rm-menu-item" @click="authStore.logout()">
                <AppIcon name="logout" :size="18" /> {{ $t('logout') }}
            </button>
        </div>

        <div class="rm-account-tools">
            <button type="button" :title="$t('notifications')" :aria-expanded="openMenu === 'notifications'"
                @click="toggle('notifications')">
                <AppIcon name="bell" :size="19" />
                <span class="rm-account-label">{{ $t('notifications') }}</span>
                <span v-if="notifications.length" class="rm-badge">
                    {{ notifications.length > 9 ? '9+' : notifications.length }}
                </span>
            </button>
            <button type="button" :title="$t('language')" :aria-label="`${$t('language')}: ${currentLanguage.name}`"
                :aria-expanded="openMenu === 'language'" @click="toggle('language')">
                <AppIcon name="globe" :size="19" />
                <span class="rm-account-label">{{ currentLanguage.short }}</span>
            </button>
        </div>

        <button type="button" class="rm-account-card" :title="user?.full_name" :aria-expanded="openMenu === 'profile'"
            @click="toggle('profile')">
            <span class="rm-avatar">
                <img v-if="user?.profile_pic" :src="user.profile_pic" alt="" />
                <template v-else>{{ initials }}</template>
            </span>
            <span class="rm-account-name">
                <strong>{{ user?.full_name || $t('my_profile') }}</strong>
                <small v-if="companyName">{{ companyName }}</small>
            </span>
            <AppIcon name="chevron" :size="16" class="rm-account-chevron" />
        </button>

        <Teleport defer to=".rm-shell">
            <div v-if="selectedNotification" class="rm-modal" role="dialog" aria-modal="true"
                :aria-label="selectedNotification.title" @click.self="selectedNotification = null">
                <div>
                    <h3>{{ selectedNotification.title }}</h3>
                    <p>{{ selectedNotification.message }}</p>
                    <small v-if="selectedNotification.created_at">{{ formatTime(selectedNotification.created_at) }}</small>
                    <button type="button" class="btn btn-primary" @click="selectedNotification = null">
                        {{ $t('close') }}
                    </button>
                </div>
            </div>
        </Teleport>
    </div>
</template>
