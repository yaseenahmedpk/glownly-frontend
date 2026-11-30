<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../helpers/useToast'
import { useAuthStore } from '../../stores/authStore'
import { getSupportConversations, getConversationMessages, sendMessage, markAsRead } from '../../services/supportService'
import { getEcho, initEcho } from '../../services/echo'
import {
  CHAT_EVENTS,
  conversationChannel,
  normalizeDeletedMessage,
  normalizeReadReceipt,
  normalizeRealtimeMessage,
} from '../../services/chatRealtime'
import { handleApiError } from '../../helpers/handleApiError'
import defaultLogo from '../../assets/images/remaken_admin.png'
import { Modal } from 'bootstrap'

const { t } = useI18n()
const { toast } = useToast()
const authStore = useAuthStore()

// State
const conversations = ref([])
const selectedConversation = ref(null)
const messages = ref([])
const newMessage = ref('')
const isLoading = ref(false)
const isLoadingMessages = ref(false)
const isSending = ref(false)
const searchQuery = ref('')
const messagesContainer = ref(null)
const activeConversationId = ref(null)

// User / business details modal (data already comes with the conversation list)
const detailsModalEl = ref(null)
const detailsModalInstance = ref(null)
const detailsConversation = ref(null)

// Realtime (Reverb) — see src/services/chatRealtime.js
const subscribedConversationIds = new Set()
const realtimeUnreadIds = ref(new Set())
const INBOX_POLL_INTERVAL_MS = 30000
let silentRefreshTimer = null
let inboxPollTimer = null

const currentUserId = computed(() => Number(authStore.user?.id) || null)

/**
 * Normalize a response payload into an array of records.
 *
 * The messages endpoint returns `data.data` as a JSON object with numeric keys
 * (e.g. `{"2": {...}, "1": {...}, "0": {...}}`) whenever the backend reverses a
 * paginated collection without re-indexing it. `Array.isArray()` therefore fails
 * even though the payload is a list, so numeric-keyed objects must be converted.
 */
const normalizeList = (value) => {
  if (Array.isArray(value)) return [...value]
  if (!value || typeof value !== 'object') return []

  const keys = Object.keys(value)
  if (keys.length === 0 || !keys.every((key) => /^\d+$/.test(key))) return []

  return keys
    .sort((a, b) => Number(a) - Number(b))
    .map((key) => value[key])
    .filter((item) => item && typeof item === 'object')
}

/** Pull the first list-like collection out of the known response wrappers. */
const extractCollection = (payload, extraKeys = []) => {
  const candidates = [
    payload,
    payload?.data,
    payload?.data?.data,
    ...extraKeys.map((key) => payload?.[key]),
    ...extraKeys.map((key) => payload?.data?.[key]),
  ]

  for (const candidate of candidates) {
    const list = normalizeList(candidate)
    if (list.length > 0) return list
  }

  return []
}

/** Messages are paginated newest-first by the API; the UI needs oldest-first. */
const sortMessages = (list) => {
  return [...list].sort((a, b) => {
    const aTime = new Date(a.created_at || a.timestamp || 0).getTime() || 0
    const bTime = new Date(b.created_at || b.timestamp || 0).getTime() || 0
    if (aTime !== bTime) return aTime - bTime
    return (Number(a.id) || 0) - (Number(b.id) || 0)
  })
}

const isOwnMessage = (message) => {
  const senderId = Number(message?.sender_id)
  return Boolean(currentUserId.value) && senderId === currentUserId.value
}

// Computed
const filteredConversations = computed(() => {
  if (!searchQuery.value) return conversations.value
  const query = searchQuery.value.toLowerCase()
  return conversations.value.filter(conv => 
    getUserName(conv)?.toLowerCase().includes(query) ||
    (conv.title || '').toLowerCase().includes(query) ||
    getLastMessage(conv)?.toLowerCase().includes(query)
  )
})

const unreadCount = computed(() => {
  return conversations.value.filter(isUnread).length
})

// Format helpers
const formatTime = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const formatDate = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const today = new Date()
  
  if (date.toDateString() === today.toDateString()) {
    return t('today')
  }
  
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  
  if (date.toDateString() === yesterday.toDateString()) {
    return t('yesterday')
  }
  
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

const groupedMessages = computed(() => {
  const groups = []
  let currentGroup = null
  
  messages.value.forEach((message, index) => {
    if (index === 0) {
      currentGroup = {
        date: formatDate(message.created_at || message.timestamp),
        messages: [message]
      }
      groups.push(currentGroup)
      return
    }
    
    const prevMessage = messages.value[index - 1]
    const currentDate = formatDate(message.created_at || message.timestamp)
    const prevDate = formatDate(prevMessage.created_at || prevMessage.timestamp)
    
    if (currentDate !== prevDate) {
      currentGroup = {
        date: currentDate,
        messages: [message]
      }
      groups.push(currentGroup)
    } else {
      currentGroup.messages.push(message)
    }
  })
  
  return groups
})

/**
 * Load the inbox.
 *
 * `silent` keeps the sidebar list on screen (no spinner) — used by the
 * background refresh and when a realtime event names a conversation the agent
 * has not loaded yet.
 */
const fetchConversations = async ({ silent = false } = {}) => {
  try {
    if (!silent) isLoading.value = true
    const response = await getSupportConversations()
    conversations.value = extractCollection(response.data, ['conversations'])

    // Keep the open thread's sidebar row pointing at the refreshed record.
    if (selectedConversation.value) {
      const refreshed = findConversationById(selectedConversation.value.id)
      if (refreshed) selectedConversation.value = refreshed
    }

    syncRealtimeSubscriptions()
  } catch (error) {
    // Background refreshes must not spam the user with toasts.
    if (!silent) toast(handleApiError(error, t), 'error')
  } finally {
    if (!silent) isLoading.value = false
  }
}

const scrollToBottom = async () => {
  await nextTick()
  const container = messagesContainer.value
  if (container) container.scrollTop = container.scrollHeight
}

const getMyParticipant = (conversation) => {
  return (conversation?.participants || []).find(
    (participant) => Number(participant?.user_id) === currentUserId.value
  )
}

/**
 * Persist the read position for the current user.
 * `POST /v1/conversations/{id}/read` requires `last_read_message_id`.
 * The paginated payload already exposes `is_read_by_me`, so skip the request
 * entirely when everything on screen is already read.
 */
const markConversationRead = async (conversationId, loadedMessages) => {
  // Optimistic rows use `pending-{uuid}` ids, so walk back to the last row the
  // API actually persisted before picking the read position.
  const lastMessage = [...loadedMessages]
    .reverse()
    .find((message) => Number.isInteger(Number(message?.id)) && Number(message.id) > 0)
  if (!lastMessage) return

  const lastReadId = Number(lastMessage.id)
  const hasUnread = loadedMessages.some((message) => message.is_read_by_me === false)
  if (!hasUnread) return

  const readAt = new Date().toISOString()

  try {
    await markAsRead(conversationId, { last_read_message_id: lastReadId })
  } catch (error) {
    // Read receipts are non-critical; never block the chat on them.
    return
  }

  const conversation = conversations.value.find(
    (item) => Number(item.id) === Number(conversationId)
  )
  if (!conversation) return

  const myParticipant = getMyParticipant(conversation)
  if (myParticipant) {
    myParticipant.last_read_message_id = lastReadId
    myParticipant.last_read_at = readAt
  }

  // Keep the sidebar badge in sync for agents without a participant row.
  normalizeList(conversation.messages).forEach((message) => {
    if (Number(message.id) > lastReadId) return
    if (!Array.isArray(message.reads)) return
    if (message.reads.some((read) => Number(read?.user_id) === currentUserId.value)) return

    message.reads.push({ user_id: currentUserId.value, read_at: readAt })
  })
}

const fetchMessages = async (conversationId) => {
  const id = Number(conversationId)
  if (!id) return

  try {
    isLoadingMessages.value = true
    const response = await getConversationMessages(id)
    if (activeConversationId.value !== id) return

    const data = sortMessages(extractCollection(response.data, ['messages']))
    messages.value = data
    // Stop the spinner as soon as the messages render; the read receipt
    // below is fire-and-forget and must not keep the loader on screen.
    isLoadingMessages.value = false
    await scrollToBottom()
    await markConversationRead(id, data)
  } catch (error) {
    if (activeConversationId.value === id) {
      toast(handleApiError(error, t), 'error')
    }
  } finally {
    if (activeConversationId.value === id) {
      isLoadingMessages.value = false
    }
  }
}

const selectConversation = async (conversation) => {
  const id = Number(conversation?.id)
  if (!id) return

  clearConversationUnreadLocally(id)
  subscribeToConversationChannel(id)

  // Clicking the row that is already open must not reload (and flash) the thread.
  if (activeConversationId.value === id && messages.value.length > 0) {
    await scrollToBottom()
    return
  }

  selectedConversation.value = conversation
  activeConversationId.value = id
  messages.value = []
  await fetchMessages(id)
}

/** UUID v4 used as `client_message_id`, which makes the POST idempotent. */
const createClientMessageId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

/** Row rendered immediately while the POST is still in flight. */
const buildPendingMessage = (conversationId, text, clientMessageId) => ({
  id: `pending-${clientMessageId}`,
  conversation_id: conversationId,
  sender_id: currentUserId.value,
  sender: authStore.user,
  message: text,
  client_message_id: clientMessageId,
  created_at: new Date().toISOString(),
  is_pending: true,
})

/** Swap the optimistic row for the server row (or just drop its pending flag). */
const settlePendingMessage = (clientMessageId, savedMessage = null) => {
  const index = messages.value.findIndex(
    (message) => message.client_message_id === clientMessageId
  )
  if (index === -1) return

  const pendingMessage = messages.value[index]
  messages.value.splice(index, 1, {
    ...pendingMessage,
    ...(savedMessage || {}),
    is_pending: false,
  })
}

const removePendingMessage = (clientMessageId) => {
  messages.value = messages.value.filter(
    (message) => message.client_message_id !== clientMessageId
  )
}

/**
 * Update the conversation list in place after a send.
 *
 * Refetching the list toggles `isLoading`, which replaces the whole sidebar
 * list with a spinner on every sent message, so the preview, timestamp and
 * ordering are patched locally instead.
 */
const syncConversationPreview = (conversationId, sentMessage) => {
  const index = conversations.value.findIndex(
    (item) => Number(item.id) === Number(conversationId)
  )
  if (index === -1) return

  const conversation = conversations.value[index]
  const sentAt = sentMessage?.created_at || new Date().toISOString()

  conversation.last_message = {
    ...(conversation.last_message || {}),
    id: sentMessage?.id,
    message: sentMessage?.message || sentMessage?.text || '',
    sender_id: sentMessage?.sender_id ?? currentUserId.value,
    created_at: sentAt,
  }
  conversation.last_message_at = sentAt
  conversation.updated_at = sentAt

  // The API orders conversations by last activity; mirror that move.
  if (index > 0) {
    conversations.value = [
      conversation,
      ...conversations.value.filter((_, position) => position !== index),
    ]
  }
}

/**
 * Realtime chat (Reverb).
 *
 * Every conversation in the inbox is watched on `private-conversation.{id}` —
 * the same channel the Flutter reference app subscribes to. Events patch the
 * thread and the sidebar in place, so nothing is refetched (and no spinner
 * flashes) when a message arrives.
 */
const findConversationById = (conversationId) =>
  conversations.value.find((item) => Number(item.id) === Number(conversationId)) || null

const isDocumentVisible = () =>
  typeof document === 'undefined' || document.visibilityState === 'visible'

const isScrollPinnedToBottom = () => {
  const container = messagesContainer.value
  if (!container) return true

  return container.scrollHeight - container.scrollTop - container.clientHeight < 120
}

const markConversationUnreadLocally = (conversationId) => {
  const id = Number(conversationId)
  if (!id || realtimeUnreadIds.value.has(id)) return

  const next = new Set(realtimeUnreadIds.value)
  next.add(id)
  realtimeUnreadIds.value = next
}

const clearConversationUnreadLocally = (conversationId) => {
  const id = Number(conversationId)
  if (!realtimeUnreadIds.value.has(id)) return

  const next = new Set(realtimeUnreadIds.value)
  next.delete(id)
  realtimeUnreadIds.value = next
}

/** `message.created` only carries `sender_id`; the bubble renders a profile. */
const resolveMessageSender = (conversation, senderId) => {
  const participants = Array.isArray(conversation?.participants) ? conversation.participants : []
  const participant = participants.find(
    (row) => Number(row?.user_id) === Number(senderId)
  )
  if (participant?.user) return participant.user

  const lastSender = conversation?.last_message?.sender
  return Number(lastSender?.id) === Number(senderId) ? lastSender : null
}

const handleRealtimeMessage = (conversationId, payload) => {
  const incoming = normalizeRealtimeMessage(payload)
  if (!incoming) return

  const id = Number(conversationId)
  const conversation = findConversationById(id)
  if (!conversation) {
    // A support thread opened after the inbox loaded: refresh the sidebar
    // without the loader so the row (and its channel) exists.
    scheduleSilentRefresh()
    return
  }

  const isOwn = incoming.sender_id === currentUserId.value

  if (activeConversationId.value === id) {
    // `NewMessageEvent::dontBroadcastToCurrentUser()` keeps the sending tab out,
    // the id check keeps a second tab / retry from doubling the row.
    if (messages.value.some((message) => Number(message.id) === incoming.id)) return

    const pinnedToBottom = isScrollPinnedToBottom()

    messages.value = sortMessages([
      ...messages.value,
      {
        ...incoming,
        sender: resolveMessageSender(conversation, incoming.sender_id),
        is_read_by_me: false,
      },
    ])

    if (pinnedToBottom) scrollToBottom()
    if (isDocumentVisible()) markConversationRead(id, messages.value)
  } else if (!isOwn) {
    markConversationUnreadLocally(id)
  }

  syncConversationPreview(id, incoming)
}

const handleRealtimeRead = (conversationId, payload) => {
  const receipt = normalizeReadReceipt(payload)
  if (!receipt) return

  // The backend already skips the reader's own socket; keep a guard anyway.
  if (receipt.user_id === currentUserId.value) return

  const id = Number(conversationId)
  if (activeConversationId.value !== id) return

  messages.value = messages.value.map((message) => {
    if (!isOwnMessage(message)) return message
    if (Number(message.id) > receipt.last_read_message_id) return message
    if (message.is_read) return message

    return {
      ...message,
      is_read: true,
      read_at: receipt.read_at || message.read_at,
    }
  })
}

const handleRealtimeDeleted = (conversationId, payload) => {
  const deleted = normalizeDeletedMessage(payload)
  if (!deleted) return

  const id = Number(conversationId)

  if (activeConversationId.value === id) {
    messages.value = messages.value.filter(
      (message) => Number(message.id) !== deleted.message_id
    )
  }

  const conversation = findConversationById(id)
  if (!conversation) return
  if (Number(conversation.last_message?.id) !== deleted.message_id) return

  const remaining = normalizeList(conversation.messages).filter(
    (message) => Number(message.id) !== deleted.message_id
  )
  const lastMessage = remaining[remaining.length - 1] || null

  conversation.last_message = lastMessage
  conversation.last_message_at = lastMessage?.created_at || conversation.last_message_at
  conversation.updated_at = lastMessage?.created_at || conversation.updated_at
}

/**
 * Subscribe to one conversation channel. The name is unprefixed — Echo adds
 * `private-`, i.e. `private-conversation.{id}` on the wire.
 */
const subscribeToConversationChannel = (conversationId) => {
  const id = Number(conversationId)
  if (!id || subscribedConversationIds.has(id)) return

  const echo = getEcho() || (authStore.token ? initEcho(authStore.token) : null)
  if (!echo) return

  subscribedConversationIds.add(id)

  echo.private(conversationChannel(id))
    .listen(CHAT_EVENTS.MESSAGE_CREATED, (payload) => handleRealtimeMessage(id, payload))
    .listen(CHAT_EVENTS.MESSAGE_READ, (payload) => handleRealtimeRead(id, payload))
    .listen(CHAT_EVENTS.MESSAGE_DELETED, (payload) => handleRealtimeDeleted(id, payload))
    .error(() => {
      // A refused subscription must not break the HTTP flow; the next list
      // sync retries it.
      subscribedConversationIds.delete(id)
      const currentEcho = getEcho()
      if (currentEcho) currentEcho.leave(conversationChannel(id))
    })
}

/** Keeps the watched channels equal to the inbox rows. */
const syncRealtimeSubscriptions = () => {
  const liveIds = new Set(
    conversations.value
      .map((conversation) => Number(conversation?.id))
      .filter((id) => Number.isInteger(id) && id > 0)
  )

  liveIds.forEach(subscribeToConversationChannel)

  const echo = getEcho()
  subscribedConversationIds.forEach((id) => {
    if (liveIds.has(id)) return

    if (echo) echo.leave(conversationChannel(id))
    subscribedConversationIds.delete(id)
    clearConversationUnreadLocally(id)
  })
}

/** Coalesced inbox refresh that never toggles the sidebar loader. */
const scheduleSilentRefresh = () => {
  if (silentRefreshTimer) return

  silentRefreshTimer = setTimeout(() => {
    silentRefreshTimer = null
    fetchConversations({ silent: true })
  }, 400)
}

/**
 * Safety net for threads created after this inbox loaded: they have no channel
 * yet, so the list is re-read quietly while the tab is visible.
 */
const startInboxPolling = () => {
  stopInboxPolling()

  inboxPollTimer = setInterval(() => {
    if (!isDocumentVisible()) return
    fetchConversations({ silent: true })
  }, INBOX_POLL_INTERVAL_MS)
}

const stopInboxPolling = () => {
  if (!inboxPollTimer) return

  clearInterval(inboxPollTimer)
  inboxPollTimer = null
}

const sendNewMessage = async () => {
  if (!newMessage.value.trim() || !selectedConversation.value || isSending.value) return

  const conversationId = Number(selectedConversation.value.id)
  const messageText = newMessage.value.trim()
  const clientMessageId = createClientMessageId()

  // Render the message right away; the POST result only reconciles its id.
  newMessage.value = ''
  messages.value = [
    ...messages.value,
    buildPendingMessage(conversationId, messageText, clientMessageId),
  ]
  await scrollToBottom()

  try {
    isSending.value = true
    const response = await sendMessage(conversationId, {
      message: messageText,
      client_message_id: clientMessageId,
    })

    const payload = response?.data?.data
    const savedMessage = payload && typeof payload === 'object' && payload.id ? payload : null

    if (activeConversationId.value === conversationId) {
      settlePendingMessage(clientMessageId, savedMessage)
    }

    syncConversationPreview(
      conversationId,
      savedMessage || {
        message: messageText,
        sender_id: currentUserId.value,
        created_at: new Date().toISOString(),
      }
    )

    await scrollToBottom()
  } catch (error) {
    if (activeConversationId.value === conversationId) {
      removePendingMessage(clientMessageId)
      newMessage.value = messageText // Restore on error
    }
    toast(handleApiError(error, t), 'error')
  } finally {
    isSending.value = false
  }
}

const handleKeyPress = (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    sendNewMessage()
  }
}

const getCounterpart = (conv) => {
  const participants = Array.isArray(conv?.participants) ? conv.participants : []
  const otherParticipant = participants.find(
    (participant) =>
      Number(participant?.user_id) !== currentUserId.value && participant?.user
  )

  return otherParticipant?.user || conv?.last_message?.sender || participants[0]?.user || null
}

const getAvatar = (conv) => {
  const counterpart = getCounterpart(conv)
  return counterpart?.profile_pic || conv?.business?.business_logo_url || defaultLogo
}

const handleAvatarError = (event) => {
  const img = event.target
  if (!img || img.dataset.fallbackApplied) return
  img.dataset.fallbackApplied = 'true'
  img.src = defaultLogo
}

const getUserName = (conv) => {
  const counterpart = getCounterpart(conv)
  const fullName = counterpart?.full_name ||
    [counterpart?.first_name, counterpart?.last_name].filter(Boolean).join(' ')

  return fullName || conv?.title || 'Unknown User'
}

const getLastMessage = (conv) => {
  if (conv.last_message?.message) return conv.last_message.message
  if (conv.last_message?.text) return conv.last_message.text

  const conversationMessages = normalizeList(conv?.messages)
  const lastMessage = conversationMessages[conversationMessages.length - 1]
  return lastMessage?.message || lastMessage?.text || ''
}

const getConversationTime = (conv) => {
  return conv.last_message_at || conv.updated_at || conv.created_at
}

/**
 * The support inbox mixes threads opened by customers and by business users.
 * `ConversationService::getOrCreateSupportConversation()` stores the requester's
 * `getBusinessId()` (staff member business or owner's `user_business` row) on the
 * conversation, so a missing business id means the requester has no business
 * attached — i.e. a customer.
 */
const getConversationBusinessId = (conv) => conv?.business_id ?? conv?.business?.id ?? null

const isStaffConversation = (conv) => Boolean(getConversationBusinessId(conv))

const getConversationPartyLabel = (conv) =>
  isStaffConversation(conv) ? t('staff') : t('customer')

/* -------------------------------------------------------------------------
 * User / business details
 * The agent conversation endpoint eager-loads `participants.user` (the full
 * user record) and `business`, so the modal needs no extra request.
 * ---------------------------------------------------------------------- */
const formatLongDate = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
}

const formatDateTime = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The person on the other side of the thread (for support chats: the customer). */
const detailsUser = computed(() => getCounterpart(detailsConversation.value))

const detailsBusiness = computed(() => detailsConversation.value?.business || null)

const detailsMessageCount = computed(() => normalizeList(detailsConversation.value?.messages).length)

const detailsParticipantCount = computed(
  () => normalizeList(detailsConversation.value?.participants).length
)

const detailsFullAddress = computed(() => {
  const business = detailsBusiness.value
  if (!business) return ''
  return [business.address, business.city].filter(Boolean).join(', ')
})

const detailsWebsiteUrl = computed(() => {
  const website = detailsBusiness.value?.website
  if (!website) return ''
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
})

const isBusinessActive = computed(() => Number(detailsBusiness.value?.status) === 1)

const openConversationDetails = (conversation) => {
  if (!conversation) return
  detailsConversation.value = conversation
  nextTick(() => detailsModalInstance.value?.show())
}

const closeConversationDetails = () => {
  detailsModalInstance.value?.hide()
}

/**
 * Unread state comes from the last inbound message.
 * Support agents are not always conversation participants, so fall back to the
 * per-message read receipts that the agent list eager-loads (`messages[].reads`).
 */
const isUnread = (conv) => {
  // A realtime message arrived while this thread was closed; the read receipt
  // below only exists after the thread is opened.
  if (realtimeUnreadIds.value.has(Number(conv?.id))) return true

  const inboundMessages = normalizeList(conv?.messages).filter(
    (message) => Number(message?.sender_id) !== currentUserId.value
  )
  const lastInbound = inboundMessages[inboundMessages.length - 1]

  if (!lastInbound) return Boolean(conv?.has_unread)

  const myParticipant = getMyParticipant(conv)
  if (myParticipant?.last_read_message_id) {
    return Number(lastInbound.id) > Number(myParticipant.last_read_message_id)
  }

  if (Array.isArray(lastInbound.reads)) {
    return !lastInbound.reads.some(
      (read) => Number(read?.user_id) === currentUserId.value
    )
  }

  return Boolean(conv?.has_unread)
}

const handleDocumentVisibility = () => {
  if (!isDocumentVisible()) return

  const id = activeConversationId.value
  if (!id || messages.value.length === 0) return

  // Messages that arrived while the tab was hidden are on screen now.
  markConversationRead(id, messages.value)
}

onMounted(() => {
  if (detailsModalEl.value) {
    detailsModalInstance.value = new Modal(detailsModalEl.value)
  }

  fetchConversations()
  startInboxPolling()
  document.addEventListener('visibilitychange', handleDocumentVisibility)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleDocumentVisibility)
  stopInboxPolling()

  detailsModalInstance.value?.dispose()
  detailsModalInstance.value = null

  if (silentRefreshTimer) {
    clearTimeout(silentRefreshTimer)
    silentRefreshTimer = null
  }

  const echo = getEcho()
  subscribedConversationIds.forEach((conversationId) => {
    if (echo) echo.leave(conversationChannel(conversationId))
  })
  subscribedConversationIds.clear()
})
</script>

<template>
  <div class="support-chat-container">
    <!-- Left Sidebar - Conversations List -->
    <div class="support-sidebar">
      <div class="sidebar-header d-flex align-items-center justify-content-between">
        <div class="d-flex align-items-center">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="text-primary">
            <path stroke-linecap="round" stroke-linejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
          </svg>
          <h5 class="mb-0 ml-2">{{ $t('support_conversations') }}</h5>
          <span v-if="unreadCount > 0" class="badge badge-pill badge-primary ml-2">{{ unreadCount }}</span>
        </div>
        <div v-if="isLoading" class="spinner-border spinner-border-sm text-primary" role="status">
          <span class="sr-only">Loading...</span>
        </div>
      </div>
      
      <div class="sidebar-content">
        <!-- Search -->
        <div class="search-box mb-3">
          <div class="input-group">
            <div class="input-group-prepend">
              <span class="input-group-text">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                </svg>
              </span>
            </div>
            <input 
              v-model="searchQuery" 
              type="text" 
              class="form-control border-left-0" 
              :placeholder="$t('user_search_placeholder')" 
            />
          </div>
        </div>
        
        <!-- Conversations List -->
        <div class="conversations-list">
          <div v-if="isLoading" class="text-center py-4">
            <div class="spinner-border text-primary" role="status">
              <span class="sr-only">{{ $t('loading') }}</span>
            </div>
          </div>
          
          <div v-else-if="filteredConversations.length === 0" class="no-conversations text-center py-4">
            <svg xmlns="http://www.w3.org/2000/svg" width="48" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="text-muted">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
            <p class="text-muted mt-2 mb-0">{{ $t('no_conversations') }}</p>
          </div>
          
          <div v-else class="conversation-items">
            <div 
              v-for="conversation in filteredConversations" 
              :key="conversation.id" 
              class="conversation-item"
              :class="{ active: Number(selectedConversation?.id) === Number(conversation.id), unread: isUnread(conversation) }"
              @click="selectConversation(conversation)"
            >
              <img :src="getAvatar(conversation)" :alt="getUserName(conversation)" class="conversation-avatar" @error="handleAvatarError" />
              <div class="conversation-info">
                <div class="conversation-header d-flex justify-content-between align-items-center">
                  <div class="conversation-name-wrapper">
                    <h6 class="conversation-name mb-0">{{ getUserName(conversation) }}</h6>
                    <button
                      type="button"
                      class="details-icon-btn"
                      :title="$t('view_user_details')"
                      :aria-label="$t('view_user_details')"
                      @click.stop="openConversationDetails(conversation)"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                      </svg>
                    </button>
                  </div>
                  <div class="conversation-meta">
                    <span
                      class="conversation-role-badge"
                      :class="isStaffConversation(conversation) ? 'is-staff' : 'is-customer'"
                    >
                      {{ getConversationPartyLabel(conversation) }}
                    </span>
                    <small class="conversation-time text-muted">{{ formatTime(getConversationTime(conversation) || conversation.updated_at || conversation.created_at) }}</small>
                  </div>
                </div>
                <div class="conversation-preview d-flex justify-content-between align-items-center">
                  <p class="conversation-last-message mb-0 text-truncate">{{ getLastMessage(conversation) }}</p>
                  <span v-if="isUnread(conversation)" class="unread-badge badge badge-primary badge-pill">{{ $t('unread') }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Right Main Chat Area -->
    <div class="chat-main-area" :class="{ 'no-conversation-selected': !selectedConversation }">
      <template v-if="selectedConversation">
        <!-- Chat Header -->
        <div class="chat-header">
          <div class="d-flex align-items-center">
            <img :src="getAvatar(selectedConversation)" :alt="getUserName(selectedConversation)" class="chat-header-avatar" @error="handleAvatarError" />
            <div class="chat-header-info">
              <h6 class="chat-header-name mb-0">{{ getUserName(selectedConversation) }}</h6>
              <small class="text-muted">{{ $t('support_conversations') }}</small>
            </div>
          </div>
          <button
            type="button"
            class="details-icon-btn details-icon-btn-outlined"
            :title="$t('view_user_details')"
            :aria-label="$t('view_user_details')"
            @click="openConversationDetails(selectedConversation)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
            </svg>
          </button>
        </div>
        
        <!-- Messages Area -->
        <div class="messages-container" ref="messagesContainer">
          <div class="messages-wrapper">
            <div v-if="messages.length === 0 && !isLoadingMessages" class="empty-state">
              <div class="empty-state-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8.625 12a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0V9.75a.75.75 0 0 1 1.5 0v2.25zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25M21 12c0 4.556-4.03 8.25-9 8.25A8.25 8.25 0 0 1 3.75 12 8.25 8.25 0 0 1 12 3.75a8.25 8.25 0 0 1 9 8.25z" />
                </svg>
              </div>
              <h6 class="empty-state-title">{{ $t('conversation') }}</h6>
              <p class="empty-state-text text-muted">{{ $t('no_messages') }}</p>
            </div>
            
            <div v-else-if="isLoadingMessages" class="text-center py-5">
              <div class="spinner-border text-primary" role="status">
                <span class="sr-only">{{ $t('loading') }}</span>
              </div>
            </div>
            
            <div v-else class="messages-content">
              <div v-for="(group, groupIndex) in groupedMessages" :key="groupIndex" class="message-group">
                <div class="message-group-date">{{ group.date }}</div>
                
                <div v-for="(message, msgIndex) in group.messages" :key="message.id || msgIndex" class="message-wrapper">
                  <div 
                    :class="[ 
                      'message-item', 
                      isOwnMessage(message) ? 'message-agent' : 'message-user',
                      { 'message-pending': message.is_pending }
                    ]"
                  >
                    <img 
                      :src="isOwnMessage(message) ? (authStore.user?.profile_pic || defaultLogo) : (message.sender?.profile_pic || defaultLogo)" 
                      :alt="isOwnMessage(message) ? 'Agent' : (message.sender?.full_name || message.sender?.first_name || 'User')"
                      class="message-avatar"
                      @error="handleAvatarError"
                    />
                    <div class="message-bubble">
                      <div class="message-text">{{ message.message }}</div>
                      <div class="message-time">
                        {{ formatTime(message.created_at) }}
                        <span v-if="isOwnMessage(message) && message.is_pending" class="message-status">· {{ $t('sending') }}</span>
                        <span v-else-if="isOwnMessage(message) && message.is_read" class="message-status is-read">· {{ $t('message_read') }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Message Input -->
        <div class="message-input-container">
          <div class="message-input-wrapper">
            <textarea 
              v-model="newMessage" 
              class="form-control message-input" 
              :placeholder="$t('chat_placeholder')" 
              rows="1"
              @keydown="handleKeyPress"
              :disabled="isSending"
            ></textarea>
            <button 
              class="btn btn-primary send-button" 
              :disabled="!newMessage.trim() || isSending"
              @click="sendNewMessage"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
              </svg>
            </button>
          </div>
        </div>
      </template>
      
      <template v-else>
        <div class="no-conversation-selected-content">
          <div class="no-conversation-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="64" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
          </div>
          <h5 class="no-conversation-title">{{ $t('select_conversation') }}</h5>
          <p class="no-conversation-text text-muted">{{ $t('select_conversation_hint') }}</p>
        </div>
      </template>
    </div>
  </div>

  <!-- User & business details modal -->
  <div class="modal fade" ref="detailsModalEl" tabindex="-1" role="dialog" aria-labelledby="userDetailsModalTitle" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable user-details-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 id="userDetailsModalTitle" class="modal-title">{{ $t('user_details') }}</h5>
          <button type="button" class="close" :aria-label="$t('close')" @click="closeConversationDetails">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>

        <div v-if="detailsConversation" class="modal-body">
          <!-- Profile summary -->
          <div class="details-profile">
            <img
              :src="getAvatar(detailsConversation)"
              :alt="getUserName(detailsConversation)"
              class="details-avatar"
              @error="handleAvatarError"
            />
            <div class="details-profile-info">
              <h6 class="details-name mb-1">{{ getUserName(detailsConversation) }}</h6>
              <p class="details-subtitle mb-0 text-muted">
                {{ detailsUser?.email || detailsUser?.mobile_number || '—' }}
              </p>
            </div>
          </div>

          <!-- Customer details -->
          <div class="details-section">
            <h6 class="details-section-title">{{ $t('contact_information') }}</h6>
            <div class="details-list">
              <div class="details-row">
                <span class="details-label">{{ $t('email') }}</span>
                <a
                  v-if="detailsUser?.email"
                  class="details-value details-link"
                  :href="'mailto:' + detailsUser.email"
                >{{ detailsUser.email }}</a>
                <span v-else class="details-value">—</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('mobile_number') }}</span>
                <span class="details-value d-flex align-items-center flex-wrap">
                  <a
                    v-if="detailsUser?.mobile_number"
                    class="details-link"
                    :href="'tel:' + detailsUser.mobile_number"
                  >{{ detailsUser.mobile_number }}</a>
                  <template v-else>—</template>
                  <span v-if="detailsUser?.is_mobile_verified" class="badge badge-success ml-2">
                    {{ $t('verified') }}
                  </span>
                </span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('city') }}</span>
                <span class="details-value">{{ detailsUser?.city || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('state') }}</span>
                <span class="details-value">{{ detailsUser?.state_name || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('country') }}</span>
                <span class="details-value">{{ detailsUser?.country_name || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('language') }}</span>
                <span class="details-value">{{ detailsUser?.language_name || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('timezone') }}</span>
                <span class="details-value">{{ detailsUser?.timezone_name || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('gender') }}</span>
                <span class="details-value text-capitalize">{{ detailsUser?.gender || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('member_since') }}</span>
                <span class="details-value">{{ formatLongDate(detailsUser?.created_at) || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- Business information -->
          <div v-if="detailsBusiness" class="details-section">
            <h6 class="details-section-title">{{ $t('business_details') }}</h6>
            <div class="details-business">
              <img
                v-if="detailsBusiness.business_logo_url"
                :src="detailsBusiness.business_logo_url"
                alt=""
                class="details-business-logo"
                @error="handleAvatarError"
              />
              <div>
                <h6 class="details-business-name mb-1">{{ detailsBusiness.business_name || '—' }}</h6>
                <span
                  v-if="detailsBusiness.status_name"
                  class="badge"
                  :class="isBusinessActive ? 'badge-success' : 'badge-secondary'"
                >{{ isBusinessActive ? $t('active') : $t('inactive') }}</span>
              </div>
            </div>

            <div class="details-list">
              <div class="details-row">
                <span class="details-label">{{ $t('website') }}</span>
                <a
                  v-if="detailsWebsiteUrl"
                  class="details-value details-link"
                  :href="detailsWebsiteUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ detailsBusiness.website }}</a>
                <span v-else class="details-value">—</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('address') }}</span>
                <span class="details-value">{{ detailsFullAddress || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('account_type') }}</span>
                <span class="details-value">{{ detailsBusiness.account_type_name || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('service_type') }}</span>
                <span class="details-value">{{ detailsBusiness.service_type_name || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- Conversation information -->
          <div class="details-section">
            <h6 class="details-section-title">{{ $t('conversation_details') }}</h6>
            <div class="details-list">
              <div class="details-row">
                <span class="details-label">{{ $t('status') }}</span>
                <span class="details-value text-capitalize">{{ detailsConversation.status || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('created_at') }}</span>
                <span class="details-value">{{ formatDateTime(detailsConversation.created_at) || '—' }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('last_activity') }}</span>
                <span class="details-value">
                  {{ formatDateTime(detailsConversation.last_message_at || detailsConversation.updated_at) || '—' }}
                </span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('messages') }}</span>
                <span class="details-value">{{ detailsMessageCount }}</span>
              </div>

              <div class="details-row">
                <span class="details-label">{{ $t('participants') }}</span>
                <span class="details-value">{{ detailsParticipantCount }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="closeConversationDetails">
            {{ $t('close') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.support-chat-container {
  display: flex;
  height: 650px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.support-sidebar {
  width: 350px;
  border-right: 1px solid #e9ecef;
  display: flex;
  flex-direction: column;
  background: #f8f9fa;
}

.sidebar-header {
  padding: 20px;
  border-bottom: 1px solid #e9ecef;
  background: #fff;
}

.sidebar-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.search-box {
  margin-bottom: 20px;
}

/* Keep the icon segment and the input on a single field border.
   Global custom.css forces `.form-control { border: 1px solid #222 !important }`,
   which otherwise draws a dark box next to a light icon segment. */
.search-box .input-group {
  border: 1.5px solid #e5e7eb;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  transition: all 0.2s ease;
}

.search-box .input-group:focus-within {
  border-color: #9a77bc;
  box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.15);
}

.search-box .input-group-text {
  background: #fff;
  border: 0;
  color: #adb5bd;
  padding: 10px 8px 10px 14px;
}

.search-box .form-control {
  border: 0 !important;
  border-radius: 0;
  box-shadow: none;
  padding-left: 4px;
}

.search-box .form-control:focus {
  border: 0;
  box-shadow: none;
}

.conversation-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.conversation-item {
  display: flex;
  align-items: flex-start;
  padding: 12px;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  border: 1px solid transparent;
}

.conversation-item:hover {
  background: #f8f9fa;
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.conversation-item.active {
  background: #e3f2fd;
  border-color: #2196f3;
}

.conversation-item.unread {
  border-left: 3px solid #2196f3;
}

.conversation-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  margin-right: 12px;
  flex-shrink: 0;
}

.conversation-info {
  flex: 1;
  min-width: 0;
}

.conversation-header {
  margin-bottom: 4px;
}

.conversation-name-wrapper {
  display: flex;
  align-items: center;
  min-width: 0;
}

.conversation-name {
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

/* Small "view details" icon shown next to the conversation name */
.details-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-left: 6px;
  padding: 2px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #9a77bc;
  line-height: 1;
  cursor: pointer;
  opacity: 0.75;
  transition: opacity 0.15s ease, background 0.15s ease;
}

.details-icon-btn:hover,
.details-icon-btn:focus-visible {
  opacity: 1;
  background: rgba(154, 119, 188, 0.12);
  outline: none;
}

.details-icon-btn-outlined {
  width: 34px;
  height: 34px;
  border: 1px solid #e9ecef;
  border-radius: 50%;
}

/* Right-hand meta column: role badge stacked above the timestamp */
.conversation-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  margin-left: 8px;
}

.conversation-role-badge {
  font-size: 9px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  padding: 1px 6px;
  border: 1px solid transparent;
  border-radius: 10px;
  white-space: nowrap;
}

/* No business id on the conversation => the requester is a customer */
.conversation-role-badge.is-customer {
  color: #495057;
  background: #eef1f5;
  border-color: #e2e6ea;
}

.conversation-role-badge.is-staff {
  color: #7b5aa6;
  background: #f0e7fa;
  border-color: #e3d3f2;
}

.conversation-time {
  font-size: 11px;
  flex-shrink: 0;
}

.conversation-preview {
  display: flex;
  align-items: center;
  gap: 8px;
}

.conversation-last-message {
  font-size: 12px;
  color: #6c757d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.unread-badge {
  font-size: 10px;
  padding: 2px 6px;
  flex-shrink: 0;
}

.no-conversations {
  padding: 40px 20px;
}

/* Main Chat Area */
.chat-main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
  position: relative;
  min-width: 0;
}

.chat-main-area.no-conversation-selected {
  justify-content: center;
  align-items: center;
}

.chat-header {
  padding: 20px;
  border-bottom: 1px solid #e9ecef;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.chat-header-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  margin-right: 12px;
}

.chat-header-info {
  flex: 1;
  min-width: 0;
}

.chat-header-name {
  font-weight: 600;
  margin-bottom: 4px;
  font-size: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  background: #f9fafb;
}

.messages-wrapper {
  max-width: 900px;
  margin: 0 auto;
  position: relative;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.empty-state-icon {
  color: #adb5bd;
  margin-bottom: 16px;
}

.empty-state-title {
  font-weight: 600;
  margin-bottom: 8px;
}

.messages-content {
  padding-bottom: 20px;
}

.message-group {
  margin-bottom: 20px;
}

.message-group-date {
  text-align: center;
  margin-bottom: 16px;
  font-size: 12px;
  color: #6c757d;
  text-transform: capitalize;
}

.message-wrapper {
  display: flex;
  margin-bottom: 12px;
}

.message-item {
  display: flex;
  max-width: 75%;
  align-items: flex-end;
}

.message-item.message-user {
  flex-direction: row;
}

.message-item.message-agent {
  flex-direction: row-reverse;
  margin-left: auto;
}

.message-bubble {
  padding: 12px 16px;
  border-radius: 16px;
  position: relative;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  max-width: 100%;
}

.message-item.message-user .message-bubble {
  background: #fff;
  color: #333;
  border: 1px solid #e9ecef;
  border-bottom-left-radius: 4px;
}

.message-item.message-agent .message-bubble {
  background: #2196f3;
  color: #fff;
  border-bottom-right-radius: 4px;
}

/* Optimistic row: still waiting for the POST to return. */
.message-item.message-pending .message-bubble {
  opacity: 0.65;
  transition: opacity 0.2s ease;
}

.message-text {
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 4px;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.message-time {
  font-size: 10px;
  opacity: 0.7;
  text-align: right;
}

.message-item.message-user .message-time {
  color: rgba(0, 0, 0, 0.5);
}

.message-item.message-agent .message-time {
  color: rgba(255, 255, 255, 0.8);
}

.message-status {
  margin-left: 4px;
}

.message-item.message-agent .message-status.is-read {
  color: #fff;
  font-weight: 600;
}

.message-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  margin: 0 8px;
  flex-shrink: 0;
}

.message-input-container {
  padding: 20px;
  background: #fff;
  border-top: 1px solid #e9ecef;
}

.message-input-wrapper {
  max-width: 900px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.message-input {
  resize: none;
  min-height: 44px;
  max-height: 120px;
  padding: 12px 16px;
  border: 1.5px solid #e5e7eb !important;
  border-radius: 22px;
  font-size: 14px;
  transition: all 0.2s;
  flex: 1;
}

.message-input:focus {
  outline: none;
  border-color: #9a77bc !important;
  box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.15);
}

.message-input:disabled {
  background: #f8f9fa;
}

.send-button {
  width: 44px;
  height: 44px;
  min-width: 44px;
  padding: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* The global `.btn` padding leaves only a couple of pixels of content box,
   which collapsed the 24x24 viewBox icon to a 2px dot. */
.send-button svg {
  width: 20px;
  height: 20px;
  min-width: 20px;
  flex-shrink: 0;
}

.send-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.no-conversation-selected-content {
  text-align: center;
  max-width: 300px;
  padding: 20px;
}

.no-conversation-icon {
  color: #adb5bd;
  margin-bottom: 20px;
}

.no-conversation-title {
  font-weight: 600;
  margin-bottom: 12px;
}

/* User & business details modal */
.user-details-dialog {
  max-width: 620px;
}

.user-details-dialog .modal-content {
  border: 0;
  border-radius: 12px;
  overflow: hidden;
}

.user-details-dialog .modal-header {
  border-bottom: 1px solid #eef0f3;
  padding: 16px 20px;
}

.user-details-dialog .modal-title {
  font-size: 16px;
  font-weight: 600;
}

.user-details-dialog .modal-body {
  padding: 20px;
}

.user-details-dialog .modal-footer {
  border-top: 1px solid #eef0f3;
  padding: 12px 20px;
}

.details-profile {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  margin-bottom: 20px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(154, 119, 188, 0.12), rgba(154, 119, 188, 0.04));
}

.details-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  flex-shrink: 0;
}

.details-profile-info {
  min-width: 0;
}

.details-name {
  font-size: 17px;
  font-weight: 600;
}

.details-subtitle {
  font-size: 13px;
  word-break: break-word;
}

.details-section {
  margin-bottom: 20px;
}

.details-section:last-child {
  margin-bottom: 0;
}

.details-section-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #6c757d;
  margin-bottom: 10px;
}

.details-list {
  border: 1px solid #eef0f3;
  border-radius: 10px;
  overflow: hidden;
}

.details-row {
  display: flex;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid #eef0f3;
  font-size: 13px;
}

.details-row:last-child {
  border-bottom: 0;
}

.details-row:nth-child(odd) {
  background: #fbfbfd;
}

.details-label {
  width: 130px;
  flex-shrink: 0;
  color: #6c757d;
}

.details-value {
  flex: 1;
  min-width: 0;
  color: #212529;
  word-break: break-word;
}

.details-link {
  color: #2196f3;
  text-decoration: none;
}

.details-link:hover {
  text-decoration: underline;
}

.details-business {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.details-business-logo {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid #eef0f3;
  background: #fff;
}

.details-business-name {
  font-size: 15px;
  font-weight: 600;
}

/* Responsive adjustments */
@media (max-width: 992px) {
  .support-chat-container {
    flex-direction: column;
    height: auto;
    min-height: 500px;
  }
  
  .support-sidebar {
    width: 100%;
    max-height: 300px;
    border-right: none;
    border-bottom: 1px solid #e9ecef;
  }
  
  .sidebar-content {
    padding: 16px;
  }
  
  .chat-main-area.no-conversation-selected {
    min-height: 300px;
  }
  
  .message-item {
    max-width: 85%;
  }
}
</style>