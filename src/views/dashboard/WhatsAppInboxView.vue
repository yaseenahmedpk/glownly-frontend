<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { getEcho, initEcho } from '../../services/echo';
import {
    WHATSAPP_EVENTS, WHATSAPP_INBOX_CHANNEL, getWhatsAppConversations, getWhatsAppMessageMedia, getWhatsAppMessages,
    markWhatsAppConversationRead,
} from '../../services/whatsAppInboxService';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const PER_PAGE = 30;
const MESSAGE_LIMIT = 40;

// ── Conversation list ────────────────────────────────────────────────────
const conversations = ref([]);
const page = ref(1);
const hasMore = ref(false);
const unreadConversations = ref(0);
const search = ref('');
const unreadOnly = ref(false);
const loadingList = ref(true);
const loadingMoreList = ref(false);
const listError = ref(false);
let listRequest = 0;
let searchTimer = null;

// ── Open thread ──────────────────────────────────────────────────────────
const selectedId = ref(Number(route.query.conversation) || null);
const messages = ref([]);
const hasOlder = ref(false);
const loadingThread = ref(false);
const loadingOlder = ref(false);
const threadError = ref(false);
const thread = ref(null);
let threadRequest = 0;

const selected = computed(() => conversations.value.find((item) => item.id === selectedId.value) || null);
const selectedHeader = ref(null);
const header = computed(() => selected.value || selectedHeader.value);

const listParams = (pageNumber) => ({
    page: pageNumber,
    per_page: PER_PAGE,
    ...(search.value ? { search: search.value } : {}),
    ...(unreadOnly.value ? { unread: 1 } : {}),
});

const loadConversations = async ({ silent = false } = {}) => {
    const request = ++listRequest;
    if (!silent) loadingList.value = true;

    try {
        const { data } = await getWhatsAppConversations(listParams(1));
        if (request !== listRequest) return;
        conversations.value = data.data;
        unreadConversations.value = data.unread_conversations ?? 0;
        hasMore.value = !!data.pagination?.has_more;
        page.value = 1;
        listError.value = false;
    } catch {
        if (request === listRequest) listError.value = true;
    } finally {
        if (request === listRequest) loadingList.value = false;
    }
};

const loadMoreConversations = async () => {
    if (loadingMoreList.value || !hasMore.value) return;
    const request = listRequest;
    loadingMoreList.value = true;

    try {
        const { data } = await getWhatsAppConversations(listParams(page.value + 1));
        if (request !== listRequest) return;
        const known = new Set(conversations.value.map((item) => item.id));
        conversations.value.push(...data.data.filter((item) => !known.has(item.id)));
        hasMore.value = !!data.pagination?.has_more;
        page.value += 1;
    } catch {
        // The button stays; the next click retries.
    } finally {
        loadingMoreList.value = false;
    }
};

watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadConversations(), 350);
});
watch(unreadOnly, () => loadConversations());

// ── Thread ───────────────────────────────────────────────────────────────
const isNearBottom = () => {
    const el = thread.value;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
};

const scrollToBottom = async () => {
    await nextTick();
    if (thread.value) thread.value.scrollTop = thread.value.scrollHeight;
};

const loadThread = async (id, { silent = false } = {}) => {
    const request = ++threadRequest;
    if (!silent) {
        loadingThread.value = true;
        messages.value = [];
    }

    try {
        const { data } = await getWhatsAppMessages(id, { limit: MESSAGE_LIMIT });
        if (request !== threadRequest) return;
        messages.value = data.data.messages;
        hasOlder.value = data.data.has_more;
        selectedHeader.value = data.data.conversation;
        threadError.value = false;
        await scrollToBottom();
        markRead(id);
    } catch {
        if (request === threadRequest) threadError.value = true;
    } finally {
        if (request === threadRequest) loadingThread.value = false;
    }
};

const loadOlder = async () => {
    if (loadingOlder.value || !hasOlder.value || !messages.value.length) return;
    const id = selectedId.value;
    const el = thread.value;
    const previousHeight = el?.scrollHeight ?? 0;
    loadingOlder.value = true;

    try {
        const { data } = await getWhatsAppMessages(id, { limit: MESSAGE_LIMIT, before_id: messages.value[0].id });
        if (id !== selectedId.value) return;
        messages.value = [...data.data.messages, ...messages.value];
        hasOlder.value = data.data.has_more;
        // Keep the message the user was reading in place.
        await nextTick();
        if (el) el.scrollTop = el.scrollHeight - previousHeight;
    } catch {
        // The button stays; the next click retries.
    } finally {
        loadingOlder.value = false;
    }
};

const setUnread = (id, count) => {
    const item = conversations.value.find((conversation) => conversation.id === id);
    if (!item) return;
    if (item.unread_count > 0 && count === 0) unreadConversations.value = Math.max(0, unreadConversations.value - 1);
    if (item.unread_count === 0 && count > 0) unreadConversations.value += 1;
    item.unread_count = count;
};

const markRead = async (id) => {
    // Only what the admin can actually see counts as read.
    if (document.visibilityState !== 'visible') return;
    const item = conversations.value.find((conversation) => conversation.id === id);
    if (item && item.unread_count === 0) return;

    setUnread(id, 0);
    try {
        await markWhatsAppConversationRead(id);
    } catch {
        // Stays read locally; the next list load shows the server's count.
    }
};

const openConversation = (id) => {
    if (selectedId.value === id) return;
    selectedId.value = id;
    router.replace({ query: { ...route.query, conversation: id } });
};

const closeConversation = () => {
    selectedId.value = null;
    const { conversation, ...query } = route.query;
    router.replace({ query });
};

// A desktop notification opens its conversation while the inbox is already open.
watch(() => route.query.conversation, (value) => {
    const id = Number(value) || null;
    if (id && id !== selectedId.value) selectedId.value = id;
});

watch(selectedId, (id) => {
    if (id) loadThread(id);
    else {
        messages.value = [];
        selectedHeader.value = null;
    }
});

// ── Realtime (private-super-admin.whatsapp) ──────────────────────────────
const matchesFilters = (conversation) => {
    if (unreadOnly.value && conversation.unread_count === 0) return false;
    if (!search.value) return true;
    const term = search.value.toLowerCase();
    const digits = term.replace(/\D+/g, '');
    return (conversation.contact_name || '').toLowerCase().includes(term)
        || (digits !== '' && conversation.wa_id.includes(digits));
};

const onMessageReceived = async ({ conversation, message }) => {
    if (!conversation || !message) return;

    const existing = conversations.value.find((item) => item.id === conversation.id);
    if (!existing && conversation.unread_count > 0) unreadConversations.value += 1;
    if (existing && existing.unread_count === 0 && conversation.unread_count > 0) unreadConversations.value += 1;

    conversations.value = conversations.value.filter((item) => item.id !== conversation.id);
    if (existing || matchesFilters(conversation)) conversations.value.unshift(conversation);

    if (conversation.id !== selectedId.value || messages.value.some((item) => item.id === message.id)) return;

    const stickToBottom = isNearBottom();
    messages.value.push(message);
    if (stickToBottom) await scrollToBottom();
    markRead(conversation.id);
};

const onConversationRead = ({ conversation_id: id }) => setUnread(id, 0);

let channel = null;
let connection = null;
let connectedBefore = false;

// After a dropped socket, load what arrived meanwhile.
const onConnected = () => {
    if (connectedBefore) {
        loadConversations({ silent: true });
        if (selectedId.value) loadThread(selectedId.value, { silent: true });
    }
    connectedBefore = true;
};

const subscribe = () => {
    const echo = getEcho() || (authStore.token ? initEcho(authStore.token) : null);
    if (!echo) return;

    channel = echo.private(WHATSAPP_INBOX_CHANNEL)
        .listen(WHATSAPP_EVENTS.MESSAGE_RECEIVED, onMessageReceived)
        .listen(WHATSAPP_EVENTS.CONVERSATION_READ, onConversationRead);

    connection = echo.connector?.pusher?.connection ?? null;
    connectedBefore = connection?.state === 'connected';
    connection?.bind('connected', onConnected);
};

const unsubscribe = () => {
    channel?.stopListening(WHATSAPP_EVENTS.MESSAGE_RECEIVED, onMessageReceived);
    channel?.stopListening(WHATSAPP_EVENTS.CONVERSATION_READ, onConversationRead);
    // No leave(): the desktop notifications listen on this channel too.
    connection?.unbind('connected', onConnected);
    channel = null;
    connection = null;
};

const onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && selectedId.value) markRead(selectedId.value);
};

onMounted(() => {
    subscribe();
    loadConversations();
    if (selectedId.value) loadThread(selectedId.value);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
    clearTimeout(searchTimer);
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeydown);
});

// ── Display helpers ──────────────────────────────────────────────────────
const displayName = (conversation) => conversation?.contact_name || conversation?.phone || '';

const initials = (conversation) => {
    const name = conversation?.contact_name?.trim();
    if (!name) return '#';
    return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
};

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

const listTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    return sameDay(date, new Date())
        ? date.toLocaleTimeString(locale.value, { hour: 'numeric', minute: '2-digit' })
        : date.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });
};

const messageTime = (message) =>
    new Date(message.sent_at || message.created_at).toLocaleTimeString(locale.value, { hour: 'numeric', minute: '2-digit' });

const dayLabel = (value) => {
    const date = new Date(value);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (sameDay(date, new Date())) return t('wa_today');
    if (sameDay(date, yesterday)) return t('wa_yesterday');
    return date.toLocaleDateString(locale.value, { dateStyle: 'medium' });
};

const timeline = computed(() => {
    const rows = [];
    let lastDay = null;
    for (const message of messages.value) {
        const at = message.sent_at || message.created_at;
        const day = new Date(at).toDateString();
        if (day !== lastDay) {
            rows.push({ key: `day-${day}`, day: dayLabel(at) });
            lastDay = day;
        }
        rows.push({ key: `message-${message.id}`, message });
    }
    return rows;
});

const KNOWN_TYPES = ['text', 'image', 'video', 'audio', 'document', 'sticker', 'location', 'contacts', 'reaction', 'button', 'interactive'];

// What a non-text message is, shown above its caption / text.
const typeLabel = (message) => {
    if (message.type === 'text' || message.type === 'button' || message.type === 'interactive') return null;
    if (message.type === 'audio' && message.media?.voice) return t('wa_type_voice');
    if (message.type === 'document' && message.media?.filename) return `${t('wa_type_document')}: ${message.media.filename}`;
    return KNOWN_TYPES.includes(message.type) ? t(`wa_type_${message.type}`) : t('wa_type_unsupported');
};

// ── Attachments ──────────────────────────────────────────────────────────
// Loaded through the API as blobs (the endpoint needs the bearer token) and
// kept as object URLs for the life of the page. Photos and stickers load by
// themselves, a few at a time; videos, audio and documents on a click.
const AUTO_MEDIA_TYPES = ['image', 'sticker'];
const MEDIA_CONCURRENCY = 3;
const media = ref({});
const mediaQueue = [];
let mediaActive = 0;
const lightbox = ref(null);

const hasMedia = (message) => message.has_media ?? Boolean(message.media?.id);

const pumpMedia = () => {
    while (mediaActive < MEDIA_CONCURRENCY && mediaQueue.length) {
        const { id, resolve } = mediaQueue.shift();
        mediaActive += 1;
        getWhatsAppMessageMedia(id)
            .then(({ data }) => {
                media.value[id] = { status: 'ready', url: URL.createObjectURL(data) };
            })
            .catch(() => {
                media.value[id] = { status: 'error' };
            })
            .finally(() => {
                mediaActive -= 1;
                resolve();
                pumpMedia();
            });
    }
};

const loadMedia = (message) => {
    const state = media.value[message.id];
    if (state && state.status !== 'error') return Promise.resolve();
    media.value[message.id] = { status: 'loading' };
    return new Promise((resolve) => {
        mediaQueue.push({ id: message.id, resolve });
        pumpMedia();
    });
};

// A copy so a pushed (live) message triggers it too.
watch(() => messages.value.slice(), (list) => {
    list.filter((message) => AUTO_MEDIA_TYPES.includes(message.type) && hasMedia(message) && !media.value[message.id])
        .forEach(loadMedia);
});

const downloadDocument = async (message) => {
    await loadMedia(message);
    const state = media.value[message.id];
    if (state?.status !== 'ready') return;
    const link = document.createElement('a');
    link.href = state.url;
    link.download = message.media?.filename || `whatsapp-${message.id}`;
    link.click();
};

const openLightbox = (message) => {
    const state = media.value[message.id];
    if (state?.status === 'ready') lightbox.value = { url: state.url, caption: message.body };
};

const onKeydown = (event) => {
    if (event.key === 'Escape') lightbox.value = null;
};

// The photo itself says what it is: no "Photo" label once it is on screen.
const showTypeLabel = (message) =>
    typeLabel(message) && !(AUTO_MEDIA_TYPES.includes(message.type) && media.value[message.id]?.status === 'ready');

onBeforeUnmount(() => {
    mediaQueue.length = 0;
    Object.values(media.value).forEach((state) => state.url && URL.revokeObjectURL(state.url));
});

const previewText = (conversation) => {
    if (conversation.last_message_preview) return conversation.last_message_preview;
    return conversation.last_message_type
        ? typeLabel({ type: conversation.last_message_type }) || ''
        : '';
};
</script>

<template>
    <div class="container-fluid">
        <div class="mb-3">
            <h3 class="page-title">{{ $t('wa_inbox_title') }}</h3>
            <p class="page-subtitle mb-0">{{ $t('wa_inbox_subtitle') }}</p>
        </div>

        <div class="inbox" :class="{ 'has-selection': selectedId }">
            <!-- Conversation list -->
            <section class="list-pane" :aria-label="$t('wa_conversations')">
                <div class="list-head">
                    <input v-model.trim="search" type="search" class="search" :placeholder="$t('wa_search')"
                        :aria-label="$t('wa_search')" />
                    <div class="list-tools">
                        <label class="unread-toggle">
                            <input v-model="unreadOnly" type="checkbox" />
                            <span>{{ $t('wa_unread_only') }}</span>
                        </label>
                        <span v-if="unreadConversations" class="unread-total">
                            {{ $t('wa_unread_conversations', { count: unreadConversations }) }}
                        </span>
                    </div>
                </div>

                <div class="list-body">
                    <div v-if="loadingList" class="state"><span class="spinner-border spinner-border-sm" role="status"></span></div>
                    <div v-else-if="listError" class="state">
                        <p>{{ $t('wa_load_failed') }}</p>
                        <button type="button" class="btn btn-sm btn-outline-secondary" @click="loadConversations()">{{ $t('retry') }}</button>
                    </div>
                    <p v-else-if="!conversations.length" class="state">{{ $t('wa_no_conversations') }}</p>

                    <template v-else>
                        <button v-for="conversation in conversations" :key="conversation.id" type="button" class="conversation"
                            :class="{ 'is-active': conversation.id === selectedId, 'is-unread': conversation.unread_count > 0 }"
                            @click="openConversation(conversation.id)">
                            <span class="avatar" aria-hidden="true">{{ initials(conversation) }}</span>
                            <span class="conversation-main">
                                <span class="conversation-top">
                                    <span class="name">{{ displayName(conversation) }}</span>
                                    <time class="time">{{ listTime(conversation.last_message_at) }}</time>
                                </span>
                                <span class="conversation-bottom">
                                    <span class="preview">{{ previewText(conversation) }}</span>
                                    <span v-if="conversation.unread_count" class="badge-count"
                                        :aria-label="$t('wa_unread_messages', { count: conversation.unread_count })">
                                        {{ conversation.unread_count > 99 ? '99+' : conversation.unread_count }}
                                    </span>
                                </span>
                            </span>
                        </button>
                        <div v-if="hasMore" class="load-more">
                            <button type="button" class="btn btn-sm btn-link" :disabled="loadingMoreList" @click="loadMoreConversations">
                                {{ $t('wa_load_more') }}
                            </button>
                        </div>
                    </template>
                </div>
            </section>

            <!-- Thread -->
            <section class="thread-pane" :aria-label="$t('wa_messages')">
                <div v-if="!selectedId" class="empty-thread">
                    <p>{{ $t('wa_select_conversation') }}</p>
                </div>

                <template v-else>
                    <header class="thread-head">
                        <button type="button" class="back" :aria-label="$t('wa_back')" @click="closeConversation">‹</button>
                        <span class="avatar" aria-hidden="true">{{ initials(header) }}</span>
                        <div class="thread-title">
                            <strong>{{ displayName(header) }}</strong>
                            <span v-if="header?.contact_name">{{ header.phone }}</span>
                        </div>
                    </header>

                    <div ref="thread" class="messages" aria-live="polite">
                        <div v-if="loadingThread" class="state"><span class="spinner-border spinner-border-sm" role="status"></span></div>
                        <div v-else-if="threadError" class="state">
                            <p>{{ $t('wa_load_failed') }}</p>
                            <button type="button" class="btn btn-sm btn-outline-secondary" @click="loadThread(selectedId)">{{ $t('retry') }}</button>
                        </div>
                        <template v-else>
                            <div v-if="hasOlder" class="load-more">
                                <button type="button" class="btn btn-sm btn-link" :disabled="loadingOlder" @click="loadOlder">
                                    {{ $t('wa_load_older') }}
                                </button>
                            </div>
                            <template v-for="row in timeline" :key="row.key">
                                <div v-if="row.day" class="day"><span>{{ row.day }}</span></div>
                                <div v-else class="bubble" :class="{ 'has-media': hasMedia(row.message) }">
                                    <span v-if="showTypeLabel(row.message)" class="type">{{ typeLabel(row.message) }}</span>

                                    <!-- Attachment -->
                                    <div v-if="hasMedia(row.message)" class="media">
                                        <template v-if="media[row.message.id]?.status === 'ready'">
                                            <button v-if="row.message.type === 'image' || row.message.type === 'sticker'" type="button"
                                                class="media-image" :class="{ 'is-sticker': row.message.type === 'sticker' }"
                                                :aria-label="$t('wa_media_view')" @click="openLightbox(row.message)">
                                                <img :src="media[row.message.id].url" :alt="row.message.body || typeLabel(row.message)" loading="lazy" />
                                            </button>
                                            <video v-else-if="row.message.type === 'video'" :src="media[row.message.id].url" controls
                                                preload="metadata" class="media-video"></video>
                                            <audio v-else-if="row.message.type === 'audio'" :src="media[row.message.id].url" controls
                                                class="media-audio"></audio>
                                            <button v-else type="button" class="media-action" @click="downloadDocument(row.message)">
                                                {{ $t('wa_media_download') }}
                                            </button>
                                        </template>
                                        <div v-else-if="media[row.message.id]?.status === 'loading'" class="media-placeholder">
                                            <span class="spinner-border spinner-border-sm" role="status"
                                                :aria-label="$t('wa_media_loading')"></span>
                                        </div>
                                        <div v-else-if="media[row.message.id]?.status === 'error'" class="media-placeholder is-error">
                                            <span>{{ $t('wa_media_unavailable') }}</span>
                                            <button type="button" class="media-action" @click="loadMedia(row.message)">{{ $t('retry') }}</button>
                                        </div>
                                        <button v-else-if="row.message.type === 'document'" type="button" class="media-action"
                                            @click="downloadDocument(row.message)">
                                            {{ $t('wa_media_download') }}
                                        </button>
                                        <button v-else type="button" class="media-action" @click="loadMedia(row.message)">
                                            {{ $t('wa_media_load') }}
                                        </button>
                                    </div>

                                    <!-- Plain text only: message bodies come from the public. -->
                                    <p v-if="row.message.body" class="body">{{ row.message.body }}</p>
                                    <time class="time">{{ messageTime(row.message) }}</time>
                                </div>
                            </template>
                        </template>
                    </div>

                    <footer class="thread-foot">{{ $t('wa_read_only_notice') }}</footer>
                </template>
            </section>
        </div>

        <!-- Full-size photo -->
        <div v-if="lightbox" class="lightbox" role="dialog" aria-modal="true" @click.self="lightbox = null">
            <button type="button" class="lightbox-close" :aria-label="$t('wa_media_close')" @click="lightbox = null">×</button>
            <img :src="lightbox.url" :alt="lightbox.caption || ''" />
            <p v-if="lightbox.caption" class="lightbox-caption">{{ lightbox.caption }}</p>
        </div>
    </div>
</template>

<style scoped>
.inbox {
    display: grid;
    grid-template-columns: minmax(260px, 340px) 1fr;
    height: calc(100vh - 200px);
    min-height: 480px;
    overflow: hidden;
    border: 1px solid var(--rm-line, #ebe6f0);
    border-radius: 14px;
    background: #fff;
}

.list-pane {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--rm-line, #ebe6f0);
}

.list-head {
    padding: 14px;
    border-bottom: 1px solid var(--rm-line, #ebe6f0);
}

.search {
    width: 100%;
    padding: 8px 12px;
    border: 1px solid #d0d5dd;
    border-radius: 8px;
    font-size: 14px;
}

.list-tools {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    font-size: 13px;
    color: var(--rm-muted, #665e70);
}

.unread-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    cursor: pointer;
}

.unread-total {
    font-weight: 600;
    color: var(--rm-brand, #74509a);
}

.list-body {
    flex: 1;
    overflow-y: auto;
}

.conversation {
    display: flex;
    gap: 12px;
    width: 100%;
    padding: 12px 14px;
    border: 0;
    border-bottom: 1px solid #f4f1f7;
    background: transparent;
    text-align: left;
    cursor: pointer;
}

.conversation:hover {
    background: var(--rm-bg, #faf8fc);
}

.conversation.is-active {
    background: var(--rm-tint, #ece5f5);
}

.avatar {
    display: inline-flex;
    flex: 0 0 40px;
    justify-content: center;
    align-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #dcf8c6;
    color: #128c7e;
    font-size: 14px;
    font-weight: 700;
}

.conversation-main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
}

.conversation-top,
.conversation-bottom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
}

.name {
    overflow: hidden;
    color: var(--rm-ink, #221b2b);
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.time {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--rm-muted, #665e70);
}

.preview {
    overflow: hidden;
    font-size: 13px;
    color: var(--rm-muted, #665e70);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.is-unread .preview {
    color: var(--rm-ink, #221b2b);
    font-weight: 600;
}

.is-unread .time {
    color: #128c7e;
    font-weight: 600;
}

.badge-count {
    flex-shrink: 0;
    min-width: 20px;
    padding: 1px 6px;
    border-radius: 10px;
    background: #25d366;
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    text-align: center;
}

.thread-pane {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    background: #efeae2;
}

.empty-thread {
    display: flex;
    flex: 1;
    justify-content: center;
    align-items: center;
    color: var(--rm-muted, #665e70);
}

.thread-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--rm-line, #ebe6f0);
    background: #fff;
}

.thread-title {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.thread-title strong {
    overflow: hidden;
    color: var(--rm-ink, #221b2b);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.thread-title span {
    font-size: 12px;
    color: var(--rm-muted, #665e70);
}

.back {
    display: none;
    padding: 0 6px;
    border: 0;
    background: transparent;
    font-size: 26px;
    line-height: 1;
    cursor: pointer;
}

.messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px 6%;
}

.day {
    margin: 12px 0;
    text-align: center;
}

.day span {
    padding: 4px 10px;
    border-radius: 8px;
    background: #fff;
    font-size: 12px;
    color: var(--rm-muted, #665e70);
    box-shadow: 0 1px 1px rgba(0, 0, 0, 0.05);
}

.bubble {
    width: fit-content;
    max-width: min(75%, 560px);
    margin-bottom: 6px;
    padding: 6px 10px 4px;
    border-radius: 0 10px 10px 10px;
    background: #fff;
    box-shadow: 0 1px 1px rgba(0, 0, 0, 0.08);
}

.type {
    display: block;
    font-size: 12px;
    font-weight: 600;
    font-style: italic;
    color: #128c7e;
}

.body {
    margin: 0;
    color: #111b21;
    font-size: 14px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.bubble .time {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    text-align: right;
}

.bubble.has-media {
    padding: 4px 4px 4px;
}

.bubble.has-media .type,
.bubble.has-media .body,
.bubble.has-media .time {
    padding: 0 6px;
}

.media {
    margin-bottom: 4px;
}

.media-image {
    display: block;
    padding: 0;
    border: 0;
    border-radius: 8px;
    overflow: hidden;
    background: #f0f2f5;
    cursor: zoom-in;
}

.media-image img {
    display: block;
    max-width: min(320px, 100%);
    max-height: 340px;
    object-fit: cover;
}

.media-image.is-sticker {
    background: transparent;
}

.media-image.is-sticker img {
    max-width: 160px;
    max-height: 160px;
}

.media-video {
    display: block;
    max-width: min(320px, 100%);
    max-height: 340px;
    border-radius: 8px;
    background: #000;
}

.media-audio {
    display: block;
    width: 260px;
    max-width: 100%;
}

.media-placeholder {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 6px;
    width: 240px;
    max-width: 100%;
    height: 160px;
    border-radius: 8px;
    background: #f0f2f5;
    color: var(--rm-muted, #665e70);
    font-size: 13px;
}

.media-placeholder.is-error {
    height: auto;
    padding: 16px;
}

.media-action {
    margin: 2px 6px;
    padding: 4px 12px;
    border: 1px solid #d0d5dd;
    border-radius: 16px;
    background: #fff;
    color: #128c7e;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.media-action:hover {
    background: #f0f2f5;
}

.lightbox {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 12px;
    padding: 48px 24px 24px;
    background: rgba(11, 20, 26, 0.92);
}

.lightbox img {
    max-width: 100%;
    max-height: calc(100vh - 140px);
    object-fit: contain;
    border-radius: 4px;
}

.lightbox-caption {
    max-width: 720px;
    margin: 0;
    color: #e9edef;
    font-size: 14px;
    text-align: center;
    white-space: pre-wrap;
}

.lightbox-close {
    position: absolute;
    top: 12px;
    right: 20px;
    border: 0;
    background: transparent;
    color: #fff;
    font-size: 34px;
    line-height: 1;
    cursor: pointer;
}

.thread-foot {
    padding: 10px 16px;
    border-top: 1px solid var(--rm-line, #ebe6f0);
    background: #f7f7f7;
    font-size: 12px;
    color: var(--rm-muted, #665e70);
    text-align: center;
}

.state {
    padding: 32px 16px;
    text-align: center;
    color: var(--rm-muted, #665e70);
}

.load-more {
    padding: 8px;
    text-align: center;
}

@media (max-width: 767.98px) {
    .inbox {
        grid-template-columns: 1fr;
    }

    .inbox.has-selection .list-pane,
    .inbox:not(.has-selection) .thread-pane {
        display: none;
    }

    .list-pane {
        border-right: 0;
    }

    .back {
        display: inline-block;
    }

    .messages {
        padding: 12px;
    }
}
</style>
