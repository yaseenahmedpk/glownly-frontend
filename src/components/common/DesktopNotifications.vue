<script setup>
/**
 * Turns realtime events into desktop notifications (see the desktop
 * notification settings). Renders nothing; mounted once by the dashboard layout.
 *
 * Other screens listen on the same channels, so this only stops its own
 * listeners and never leaves a shared channel.
 */
import { onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../../stores/authStore'
import { canUseSupportChat, useDesktopNotificationStore } from '../../stores/desktopNotificationStore'
import { getEcho, initEcho } from '../../services/echo'
import { CHAT_NOTIFICATION_EVENT, userChannel } from '../../services/chatRealtime'
import { WHATSAPP_EVENTS, WHATSAPP_INBOX_CHANNEL } from '../../services/whatsAppInboxService'
import { CONTACT_MESSAGE_EVENTS, CONTACT_MESSAGES_CHANNEL } from '../../services/contactMessageService'
import { isListingNotification, notificationContent, notificationData, useUserNotifications } from '../../helpers/userNotifications'

const { t } = useI18n()
const authStore = useAuthStore()
const desktop = useDesktopNotificationStore()

const onChatMessage = (payload) => {
    if (!payload?.conversation_id || !canUseSupportChat()) return
    desktop.notify('chat', {
        title: t('dn_chat_title', { name: payload.sender_name || t('dn_someone') }),
        body: payload.message || '',
        tag: `chat-${payload.conversation_id}`,
        to: '/support-chat',
    })
}

const onWhatsAppMessage = ({ conversation, message } = {}) => {
    if (!conversation || !message) return
    desktop.notify('whatsapp', {
        title: t('dn_whatsapp_title', { name: conversation.contact_name || conversation.phone || t('dn_someone') }),
        body: message.body || t('dn_attachment'),
        tag: `whatsapp-${conversation.id}`,
        to: { path: '/whatsapp-inbox', query: { conversation: conversation.id } },
    })
}

const onContactMessage = ({ contact_message: contact } = {}) => {
    if (!contact) return
    desktop.notify('contact', {
        title: t('dn_contact_title', { name: contact.full_name || contact.email || t('dn_someone') }),
        body: contact.message || '',
        tag: `contact-${contact.id}`,
        to: { path: '/contact-messages', query: { message: contact.id } },
    })
}

const onSystemNotification = (notification) => {
    if (!notification?.title) return
    desktop.notify('system', {
        title: notification.title,
        body: notification.message || '',
        to: '/dashboard',
    })
}

useUserNotifications((notification) => {
    if (!isListingNotification(notification)) return
    const { title, message, to } = notificationContent(notification, t)
    desktop.notify('listing', { title, body: message, tag: `listing-${notificationData(notification).branch_id}`, to })
})

let listeners = []

const listen = (echo, channelName, event, handler) => {
    const channel = echo.private(channelName).listen(event, handler)
    listeners.push(() => channel.stopListening(event, handler))
}

onMounted(() => {
    desktop.load()
    desktop.watchPermission()

    const userId = authStore.user?.id
    const echo = getEcho() || (authStore.token ? initEcho(authStore.token) : null)
    if (!echo || !userId) return

    listen(echo, userChannel(userId), CHAT_NOTIFICATION_EVENT, onChatMessage)
    listen(echo, 'system_all', '.system.notification', onSystemNotification)
    if (authStore.isSuperAdmin) {
        listen(echo, WHATSAPP_INBOX_CHANNEL, WHATSAPP_EVENTS.MESSAGE_RECEIVED, onWhatsAppMessage)
        listen(echo, CONTACT_MESSAGES_CHANNEL, CONTACT_MESSAGE_EVENTS.RECEIVED, onContactMessage)
    }
})

onUnmounted(() => {
    listeners.forEach((stop) => stop())
    listeners = []
})
</script>

<template></template>
