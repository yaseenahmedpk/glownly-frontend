/**
 * Reverb (Laravel Echo) contract for the chat screens.
 *
 * The backend (`BarberWebApp-backend`) broadcasts all three chat events on one
 * private channel, exactly like the Flutter reference app
 * (`ReverbService.conversationChannel` → `private-conversation.{id}`):
 *
 * | Event class          | broadcastAs()     | Payload                                                        |
 * | -------------------- | ----------------- | -------------------------------------------------------------- |
 * | NewMessageEvent      | `message.created` | message_id, sender_id, message, conversation_id                |
 * | MessageReadEvent     | `message.read`    | user_id, last_read_message_id, read_message_ids, sender_ids, … |
 * | MessageDeletedEvent  | `message.deleted` | message_id, deleted_by, conversation_id                        |
 *
 * Laravel strips the `private-` prefix before Echo sees the name, so
 * `echo.private(conversationChannel(id))` subscribes to
 * `private-conversation.{id}`.
 */

export const CHAT_EVENTS = Object.freeze({
  MESSAGE_CREATED: '.message.created',
  MESSAGE_READ: '.message.read',
  MESSAGE_DELETED: '.message.deleted',
})

/**
 * `ChatMessageNotificationEvent`: the same message, sent on each receiver's own
 * `private-user.{id}` channel (participants and support agents), so a page
 * that watches no conversation still hears about it.
 * Payload: conversation_id, conversation_type, message_id, sender_id, sender_name, message.
 */
export const CHAT_NOTIFICATION_EVENT = '.chat.message.notification'

export const userChannel = (userId) => `user.${userId}`

/** Echo adds the `private-` prefix itself. */
export const conversationChannel = (conversationId) =>
  `conversation.${conversationId}`

const toId = (value) => {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

/** `message.created` is broadcast flat — turn it into a thread row. */
export const normalizeRealtimeMessage = (payload) => {
  if (!payload || typeof payload !== 'object') return null

  const id = toId(payload.message_id ?? payload.id)
  const senderId = toId(payload.sender_id)
  const text = payload.message ?? payload.text

  if (!id || !senderId || typeof text !== 'string') return null

  return {
    id,
    conversation_id: toId(payload.conversation_id),
    sender_id: senderId,
    message: text,
    type: payload.type || 'text',
    created_at: payload.created_at || new Date().toISOString(),
  }
}

/** Read receipt of another participant (the backend skips the reader's socket). */
export const normalizeReadReceipt = (payload) => {
  if (!payload || typeof payload !== 'object') return null

  const userId = toId(payload.user_id)
  const lastReadMessageId = toId(payload.last_read_message_id)
  if (!userId || !lastReadMessageId) return null

  return {
    conversation_id: toId(payload.conversation_id),
    user_id: userId,
    last_read_message_id: lastReadMessageId,
    read_message_ids: Array.isArray(payload.read_message_ids)
      ? payload.read_message_ids.map(Number).filter(Boolean)
      : [],
    read_at: payload.read_at || null,
  }
}

/** `message.deleted` → ids the thread and the sidebar preview work with. */
export const normalizeDeletedMessage = (payload) => {
  if (!payload || typeof payload !== 'object') return null

  const messageId = toId(payload.message_id ?? payload.id)
  if (!messageId) return null

  return {
    conversation_id: toId(payload.conversation_id),
    message_id: messageId,
    deleted_by: toId(payload.deleted_by),
  }
}
