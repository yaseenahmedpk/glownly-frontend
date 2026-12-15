<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CONTACT_STATUSES, updateContactMessageStatus } from '../../services/contactMessageService';
import { handleApiError } from '../../helpers/handleApiError';
import { showErrorAlert } from '../../helpers/swal';
import { formatDateTime } from '../../helpers/activityLog';
import { contactStatusTone } from '../../helpers/contactMessages';

const { t, locale } = useI18n();

const props = defineProps({
    message: { type: Object, required: true },
});

const emit = defineEmits(['close', 'updated']);

const closeButton = ref(null);
const saving = ref(false);

const details = computed(() => [
    { key: 'cm_email', value: props.message.email, href: `mailto:${props.message.email}` },
    { key: 'cm_phone', value: props.message.phone, href: props.message.phone ? `tel:${props.message.phone.replace(/[^\d+]/g, '')}` : null },
    { key: 'cm_business_name', value: props.message.business_name },
    { key: 'cm_business_type', value: props.message.business_type },
    { key: 'cm_topic', value: t(`cm_topic_${props.message.topic}`) },
].filter((item) => item.value));

const replyLink = computed(() => {
    const subject = encodeURIComponent(`Re: ${t(`cm_topic_${props.message.topic}`)} - Remaken`);
    return `mailto:${props.message.email}?subject=${subject}`;
});

// Plain digits for wa.me (no "+", spaces or dashes).
const whatsAppLink = computed(() => {
    const digits = (props.message.phone || '').replace(/\D+/g, '');
    return digits.length >= 7 ? `https://wa.me/${digits}` : null;
});

const setStatus = async (status) => {
    if (saving.value || status === props.message.status) return;
    saving.value = true;

    try {
        const { data } = await updateContactMessageStatus(props.message.id, status);
        emit('updated', data.data);
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        saving.value = false;
    }
};

const onKeydown = (event) => {
    if (event.key === 'Escape') emit('close');
};

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
    closeButton.value.focus();
    // Opening a new message is reading it.
    if (props.message.status === 'new') setStatus('read');
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
    <Teleport to="body">
        <div class="drawer-backdrop" @click.self="emit('close')">
            <aside class="drawer" role="dialog" aria-modal="true" :aria-label="$t('cm_message_details')">
                <header class="drawer-header">
                    <div class="heading">
                        <span class="rm-pill" :class="contactStatusTone(message.status)">{{ $t(`cm_status_${message.status}`) }}</span>
                        <h5>{{ message.full_name }}</h5>
                        <p>{{ formatDateTime(message.created_at, locale) }}</p>
                    </div>
                    <button ref="closeButton" type="button" class="close-button" :aria-label="$t('activity_close')"
                        @click="emit('close')">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24"
                            stroke-width="2" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                    </button>
                </header>

                <div class="drawer-body">
                    <section>
                        <h6>{{ $t('cm_message') }}</h6>
                        <!-- Plain text only: the message comes from the public website. -->
                        <p class="message-text">{{ message.message }}</p>
                    </section>

                    <section>
                        <h6>{{ $t('cm_contact_details') }}</h6>
                        <dl class="panel">
                            <div v-for="item in details" :key="item.key" class="line">
                                <dt>{{ $t(item.key) }}</dt>
                                <dd>
                                    <a v-if="item.href" :href="item.href">{{ item.value }}</a>
                                    <template v-else>{{ item.value }}</template>
                                </dd>
                            </div>
                        </dl>
                    </section>

                    <section>
                        <h6>{{ $t('cm_reply') }}</h6>
                        <div class="actions">
                            <a class="action-button is-primary" :href="replyLink">{{ $t('cm_reply_email') }}</a>
                            <a v-if="whatsAppLink" class="action-button" :href="whatsAppLink" target="_blank"
                                rel="noopener noreferrer">{{ $t('cm_reply_whatsapp') }}</a>
                        </div>
                    </section>

                    <section>
                        <h6>{{ $t('cm_status') }}</h6>
                        <div class="status-options" role="group" :aria-label="$t('cm_status')">
                            <button v-for="status in CONTACT_STATUSES" :key="status" type="button" class="status-option"
                                :class="{ 'is-selected': status === message.status }" :disabled="saving"
                                :aria-pressed="status === message.status" @click="setStatus(status)">
                                {{ $t(`cm_status_${status}`) }}
                            </button>
                        </div>
                    </section>
                </div>
            </aside>
        </div>
    </Teleport>
</template>

<style scoped>
.drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1060;
    display: flex;
    justify-content: flex-end;
    background: rgba(16, 24, 40, 0.45);
}

.drawer {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 520px;
    height: 100%;
    background: #fff;
    box-shadow: -12px 0 32px rgba(16, 24, 40, 0.18);
    animation: slide-in 0.2s ease-out;
}

@keyframes slide-in {
    from { transform: translateX(40px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
    .drawer { animation: none; }
}

.drawer-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding: 20px 24px;
    border-bottom: 1px solid #eaecf0;
}

.heading {
    min-width: 0;
}

.heading h5 {
    margin: 10px 0 2px;
    font-size: 18px;
    font-weight: 700;
    color: #101828;
    overflow-wrap: anywhere;
}

.heading p {
    margin: 0;
    font-size: 13px;
    color: #667085;
}

.close-button {
    display: inline-flex;
    padding: 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #667085;
    cursor: pointer;
}

.close-button:hover {
    background: #f2f4f7;
}

.drawer-body {
    flex: 1;
    overflow-y: auto;
    padding: 20px 24px;
}

section + section {
    margin-top: 22px;
}

h6 {
    margin-bottom: 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #667085;
}

.message-text {
    margin: 0;
    padding: 14px;
    border-radius: 10px;
    background: #f9fafb;
    color: #101828;
    font-size: 14px;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.panel {
    margin: 0;
    border: 1px solid #eaecf0;
    border-radius: 10px;
}

.line {
    display: flex;
    gap: 16px;
    padding: 10px 14px;
    font-size: 13px;
}

.line + .line {
    border-top: 1px solid #f2f4f7;
}

dt {
    flex: 0 0 120px;
    font-weight: 500;
    color: #667085;
}

dd {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: #101828;
    overflow-wrap: anywhere;
}

.actions,
.status-options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.action-button,
.status-option {
    padding: 7px 14px;
    border: 1px solid #d0d5dd;
    border-radius: 8px;
    background: #fff;
    color: #344054;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
}

.action-button:hover,
.status-option:hover:not(:disabled) {
    background: #f9fafb;
}

.action-button.is-primary {
    border-color: var(--rm-brand, #74509a);
    background: var(--rm-brand, #74509a);
    color: #fff;
}

.status-option.is-selected {
    border-color: var(--rm-brand, #74509a);
    background: var(--rm-tint, #ece5f5);
    color: var(--rm-brand-dark, #5d3f7d);
}

.status-option:disabled {
    cursor: wait;
}
</style>
