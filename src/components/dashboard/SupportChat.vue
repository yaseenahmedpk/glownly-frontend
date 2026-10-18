<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../helpers/useToast'
import { useAuthStore } from '../../stores/authStore'
import { getSupportConversations, getConversationMessages, sendMessage, markAsRead } from '../../services/supportService'
import { handleApiError } from '../../helpers/handleApiError'
import defaultLogo from '../../assets/images/remaken_admin.png'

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
  return conversations.value.filter(c => c.has_unread).length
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

// Actions
const fetchConversations = async () => {
  try {
    isLoading.value = true
    const response = await getSupportConversations()
    let data = []
    if (Array.isArray(response.data)) {
      data = response.data
    } else if (response.data && Array.isArray(response.data.data)) {
      data = response.data.data
    } else if (response.data && Array.isArray(response.data.conversations)) {
      data = response.data.conversations
    } else if (response.data && typeof response.data === 'object') {
      // Assume it's a single conversation
      data = [response.data]
    } else {
      data = []
    }
    conversations.value = data
  } catch (error) {
    toast(handleApiError(error, t), 'error')
  } finally {
    isLoading.value = false
  }
}

const fetchMessages = async (conversationId) => {
  if (!conversationId) return
  try {
    isLoadingMessages.value = true
    const response = await getConversationMessages(conversationId)
    let data = []
    if (Array.isArray(response.data)) {
      data = response.data
    } else if (response.data && Array.isArray(response.data.messages)) {
      data = response.data.messages
    } else if (response.data && typeof response.data === 'object') {
      // Assume it's a single message or fallback
      data = [response.data]
    } else {
      data = []
    }
    messages.value = data
    
    // Mark as read when viewing
    if (selectedConversation.value && selectedConversation.value.has_unread) {
      await markAsRead(conversationId)
      selectedConversation.value.has_unread = false
    }
  } catch (error) {
    toast(handleApiError(error, t), 'error')
  } finally {
    isLoadingMessages.value = false
  }
}

const selectConversation = async (conversation) => {
  selectedConversation.value = conversation
  messages.value = []
  await fetchMessages(conversation.id)
}

const sendNewMessage = async () => {
  if (!newMessage.value.trim() || !selectedConversation.value) return
  
  const messageText = newMessage.value.trim()
  newMessage.value = ''
  
  try {
    isSending.value = true
    await sendMessage(selectedConversation.value.id, { message: messageText })
    // Refresh messages
    await fetchMessages(selectedConversation.value.id)
  } catch (error) {
    toast(handleApiError(error, t), 'error')
    newMessage.value = messageText // Restore on error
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

const getAvatar = (conv) => {
  return conv.last_message?.sender?.profile_pic || conv.participants?.[0]?.user?.profile_pic || defaultLogo
}

const getUserName = (conv) => {
  return conv.last_message?.sender?.full_name || conv.last_message?.sender?.first_name || conv.participants?.[0]?.user?.full_name || 'Unknown User'
}

const getLastMessage = (conv) => {
  if (conv.last_message?.message) return conv.last_message.message
  if (conv.last_message?.text) return conv.last_message.text
  if (conv.messages && conv.messages.length > 0) {
    return conv.messages[conv.messages.length - 1].message || conv.messages[conv.messages.length - 1].text || ''
  }
  return ''
}

const getConversationTime = (conv) => {
  return conv.last_message_at || conv.updated_at || conv.created_at
}

onMounted(() => {
  fetchConversations()
})

onUnmounted(() => {
  // Cleanup if needed
})
</script>

<template>
  <div class="support-chat-container">
    <!-- Left Sidebar - Conversations List -->
    <div class="support-sidebar">
      <div class="sidebar-header d-flex align-items-center justify-content-between">
        <div class="d-flex align-items-center">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="text-primary">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 18 0Z" />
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
              <span class="input-group-text bg-white border-right-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0110.607 10.607z" />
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
              <path stroke-linecap="round" stroke-linejoin="round" d="M8.625 12a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0V9.75a.75.75 0 0 1 1.5 0v2.25zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25M21 12c0 4.556-4.03 8.25-9 8.25A8.25 8.25 0 0 1 3.75 12 8.25 8.25 0 0 1 12 3.75a8.25 8.25 0 0 1 9 8.25z" />
            </svg>
            <p class="text-muted mt-2 mb-0">{{ $t('no_conversations') }}</p>
          </div>
          
          <div v-else class="conversation-items">
            <div 
              v-for="conversation in filteredConversations" 
              :key="conversation.id" 
              class="conversation-item"
              :class="{ active: selectedConversation?.id === conversation.id, unread: conversation.has_unread }"
              @click="selectConversation(conversation)"
            >
              <img :src="getAvatar(conversation)" :alt="getUserName(conversation)" class="conversation-avatar" />
              <div class="conversation-info">
                <div class="conversation-header d-flex justify-content-between">
                  <h6 class="conversation-name mb-0">{{ getUserName(conversation) }}</h6>
                  <small class="conversation-time text-muted">{{ formatTime(getConversationTime(conversation) || conversation.updated_at || conversation.created_at) }}</small>
                </div>
                <div class="conversation-preview d-flex justify-content-between align-items-center">
                  <p class="conversation-last-message mb-0 text-truncate">{{ getLastMessage(conversation) }}</p>
                  <span v-if="conversation.has_unread" class="unread-badge badge badge-primary badge-pill">{{ $t('unread') }}</span>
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
            <img :src="getAvatar(selectedConversation)" :alt="getUserName(selectedConversation)" class="chat-header-avatar" />
            <div class="chat-header-info">
              <h6 class="chat-header-name mb-0">{{ getUserName(selectedConversation) }}</h6>
              <small class="text-muted">{{ $t('support_conversations') }}</small>
            </div>
          </div>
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
              <p class="empty-state-text text-muted">{{ $t('no_conversations') }}</p>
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
                  <div :class="['message-item', `message-${message.sender_type || message.sender}`]">
                    <div class="message-bubble">
                      <div class="message-text">{{ message.message || message.text }}</div>
                      <div class="message-time">{{ formatTime(message.created_at || message.timestamp) }}</div>
                    </div>
                    <img :src="message.sender_type === 'user' ? getAvatar(selectedConversation) : (authStore.user?.profile_pic || defaultLogo)" 
                         :alt="message.sender_type === 'user' ? getUserName(selectedConversation) : 'Agent'" 
                         class="message-avatar" />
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
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.269 3.126A59.124 59.124 0 0121.485 12 59.124 59.124 0 013.27 20.876L5.29 12M6 12H18" />
              </svg>
            </button>
          </div>
        </div>
      </template>
      
      <template v-else>
        <div class="no-conversation-selected-content">
          <div class="no-conversation-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="64" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8.625 12a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0V9.75a.75.75 0 0 1 1.5 0v2.25zm0 0H8.25m4.875 0a.75.75 0 0 1-1.5 0v-2.25a.75.75 0 0 1 1.5 0V12zm0 0H8.25M21 12c0 4.556-4.03 8.25-9 8.25A8.25 8.25 0 0 1 3.75 12 8.25 8.25 0 0 1 12 3.75a8.25 8.25 0 0 1 9 8.25z" />
            </svg>
          </div>
          <h5 class="no-conversation-title">{{ $t('select_conversation') }}</h5>
          <p class="no-conversation-text text-muted">{{ $t('no_conversations') }}</p>
        </div>
      </template>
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

.conversation-name {
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.conversation-time {
  font-size: 11px;
  flex-shrink: 0;
  margin-left: 8px;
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
  border: 1px solid #dee2e6;
  border-radius: 22px;
  font-size: 14px;
  transition: all 0.2s;
  flex: 1;
}

.message-input:focus {
  outline: none;
  border-color: #2196f3;
  box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
}

.message-input:disabled {
  background: #f8f9fa;
}

.send-button {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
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