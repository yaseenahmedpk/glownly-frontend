<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import StatusPill from './StatusPill.vue';
import { getPendingVisitWhatsAppLogs } from '../../services/customerReportService';
import { formatDateTime } from '../../helpers/activityLog';

const { locale } = useI18n();

const props = defineProps({
    // A row of the pending-customer-visits list.
    visit: {
        type: Object,
        required: true,
    },
});

const emit = defineEmits(['close']);

const closeButton = ref(null);
const loading = ref(true);
const loadFailed = ref(false);
const logs = ref([]);

const loadLogs = async () => {
    loading.value = true;
    loadFailed.value = false;

    try {
        const { data } = await getPendingVisitWhatsAppLogs(props.visit.id);
        logs.value = data?.data?.logs || [];
    } catch {
        loadFailed.value = true;
    } finally {
        loading.value = false;
    }
};

const details = (log) => [
    { key: 'cr_whatsapp_recipient', value: log.recipient },
    { key: 'cr_whatsapp_error_code', value: log.error_code },
    { key: 'cr_whatsapp_http_status', value: log.http_status },
    { key: 'cr_whatsapp_message_id', value: log.whatsapp_message_id },
].filter((item) => item.value !== null && item.value !== undefined && item.value !== '');

const onKeydown = (event) => {
    if (event.key === 'Escape') {
        emit('close');
    }
};

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
    closeButton.value.focus();
    loadLogs();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
    <Teleport to="body">
        <div class="drawer-backdrop" @click.self="emit('close')">
            <aside class="drawer" role="dialog" aria-modal="true" :aria-label="$t('cr_whatsapp_log')">
                <header class="drawer-header">
                    <div class="heading">
                        <StatusPill :status="visit.whatsapp_status" />
                        <h5>{{ $t('cr_whatsapp_log') }}</h5>
                        <p>{{ visit.mobile_number || '—' }} · {{ formatDateTime(visit.started_at, locale) }}</p>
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
                    <section v-if="visit.whatsapp_error" class="last-error">
                        <h6>{{ $t('cr_whatsapp_last_error') }}</h6>
                        <p>{{ visit.whatsapp_error }}</p>
                    </section>

                    <div v-if="loading" class="state">
                        <span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                    </div>
                    <p v-else-if="loadFailed" class="state is-error">{{ $t('cr_whatsapp_log_load_failed') }}</p>
                    <p v-else-if="!logs.length" class="state">{{ $t('cr_whatsapp_log_empty') }}</p>

                    <ol v-else class="timeline">
                        <li v-for="log in logs" :key="log.id" class="entry">
                            <div class="entry-head">
                                <StatusPill :status="log.status" />
                                <span class="event">{{ $t(`cr_whatsapp_event_${log.event}`) }}</span>
                                <time>{{ formatDateTime(log.created_at, locale) }}</time>
                            </div>
                            <p v-if="log.error_message" class="error-message">{{ log.error_message }}</p>
                            <dl v-if="details(log).length" class="panel">
                                <div v-for="item in details(log)" :key="item.key" class="line">
                                    <dt>{{ $t(item.key) }}</dt>
                                    <dd>{{ item.value }}</dd>
                                </div>
                            </dl>
                            <details v-if="log.response" class="response">
                                <summary>{{ $t('cr_whatsapp_response') }}</summary>
                                <pre>{{ JSON.stringify(log.response, null, 2) }}</pre>
                            </details>
                        </li>
                    </ol>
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
    max-width: 480px;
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

h6 {
    margin-bottom: 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #667085;
}

.last-error {
    margin-bottom: 20px;
    padding: 12px 14px;
    border: 1px solid #fecdca;
    border-radius: 10px;
    background: #fef3f2;
}

.last-error h6 {
    color: #b42318;
}

.last-error p {
    margin: 0;
    font-size: 13px;
    color: #912018;
    overflow-wrap: anywhere;
}

.state {
    padding: 24px 0;
    text-align: center;
    font-size: 13px;
    color: #667085;
}

.state.is-error {
    color: #b42318;
}

.timeline {
    margin: 0;
    padding: 0;
    list-style: none;
}

.entry {
    padding: 14px 0;
}

.entry + .entry {
    border-top: 1px solid #f2f4f7;
}

.entry-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.event {
    font-size: 13px;
    font-weight: 600;
    color: #344054;
}

.entry-head time {
    margin-left: auto;
    font-size: 12px;
    color: #667085;
}

.error-message {
    margin: 8px 0 0;
    font-size: 13px;
    color: #b42318;
    overflow-wrap: anywhere;
}

.panel {
    margin: 10px 0 0;
    border: 1px solid #eaecf0;
    border-radius: 10px;
}

.line {
    display: flex;
    gap: 16px;
    padding: 8px 14px;
    font-size: 13px;
}

.line + .line {
    border-top: 1px solid #f2f4f7;
}

dt {
    flex: 0 0 110px;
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

.response {
    margin-top: 10px;
    font-size: 13px;
}

.response summary {
    cursor: pointer;
    color: #344054;
    font-weight: 500;
}

pre {
    margin: 8px 0 0;
    padding: 10px 12px;
    max-height: 240px;
    overflow: auto;
    border-radius: 8px;
    background: #f9fafb;
    font-size: 12px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}
</style>
