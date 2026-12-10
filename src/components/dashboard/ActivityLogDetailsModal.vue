<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ActivityActionBadge from './ActivityActionBadge.vue';
import {
    formatDateTime, humanize, logSummary, recordName, sourceLabel, subjectTypeLabel,
} from '../../helpers/activityLog';

const { t, te, locale } = useI18n();

const props = defineProps({
    log: {
        type: Object,
        required: true,
    },
});

const emit = defineEmits(['close']);

const closeButton = ref(null);
const copied = ref(false);

const title = computed(() =>
    recordName(props.log) || logSummary(props.log) || t('activity_log_details')
);

const row = (label, value) => ({ label: t(label), value });

const sections = computed(() => {
    const log = props.log;

    return [
        {
            title: t('activity_user'),
            rows: [
                row('activity_name', log.causer ? log.causer.name : t('activity_system')),
                row('activity_email', log.causer?.email),
                row('activity_phone', log.causer?.mobile_number),
                row('activity_roles', log.causer?.roles?.join(', ')),
            ],
        },
        {
            title: t('activity_record'),
            rows: [
                row('activity_record_type', log.subject && subjectTypeLabel(t, te, log.subject.type)),
                row('activity_name', log.subject?.label),
                row('activity_record_id', log.subject?.id && `#${log.subject.id}`),
                row('business_name', log.business?.name),
                row('branch', log.branch?.name),
                row('activity_description', logSummary(log)),
            ],
        },
        {
            title: t('activity_technical'),
            rows: [
                row('activity_source', sourceLabel(t, log)),
                row('activity_platform', [log.platform, log.app_version].filter(Boolean).join(' ')),
                row('activity_ip_address', log.ip_address),
                row('activity_user_agent', log.user_agent),
            ],
        },
    ]
        .map((section) => ({ ...section, rows: section.rows.filter((item) => item.value) }))
        .filter((section) => section.rows.length);
});

const properties = computed(() =>
    Object.entries(props.log.properties || {}).map(([key, value]) => ({
        key,
        label: humanize(key),
        nested: value !== null && typeof value === 'object',
        value: value !== null && typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '—'),
    }))
);

const copyRequestId = async () => {
    try {
        await navigator.clipboard.writeText(props.log.request_id);
        copied.value = true;
    } catch {
        copied.value = false;
    }
};

const onKeydown = (event) => {
    if (event.key === 'Escape') {
        emit('close');
    }
};

onMounted(() => {
    window.addEventListener('keydown', onKeydown);
    closeButton.value.focus();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
    <Teleport to="body">
        <div class="drawer-backdrop" @click.self="emit('close')">
            <aside class="drawer" role="dialog" aria-modal="true" :aria-label="$t('activity_log_details')">
                <header class="drawer-header">
                    <div class="heading">
                        <ActivityActionBadge :action="log.action" />
                        <h5>{{ title }}</h5>
                        <p>{{ formatDateTime(log.created_at, locale) }}</p>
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
                    <section v-for="section in sections" :key="section.title">
                        <h6>{{ section.title }}</h6>
                        <dl class="panel">
                            <div v-for="item in section.rows" :key="item.label" class="line">
                                <dt>{{ item.label }}</dt>
                                <dd>{{ item.value }}</dd>
                            </div>
                        </dl>
                    </section>

                    <section v-if="properties.length">
                        <h6>{{ $t('activity_properties') }}</h6>
                        <dl class="panel">
                            <div v-for="item in properties" :key="item.key" class="line"
                                :class="{ stacked: item.nested }">
                                <dt>{{ item.label }}</dt>
                                <dd>
                                    <pre v-if="item.nested">{{ item.value }}</pre>
                                    <template v-else>{{ item.key === 'reason' ? humanize(item.value) : item.value }}</template>
                                </dd>
                            </div>
                        </dl>
                    </section>

                    <section v-if="log.request_id">
                        <h6>{{ $t('activity_request_id') }}</h6>
                        <div class="panel request-id">
                            <code>{{ log.request_id }}</code>
                            <button type="button" class="copy-button" @click="copyRequestId">
                                {{ copied ? $t('activity_copied') : $t('activity_copy') }}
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
    margin-top: 20px;
}

h6 {
    margin-bottom: 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #667085;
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

.line.stacked {
    flex-direction: column;
    gap: 6px;
}

dt {
    flex: 0 0 120px;
    font-weight: 500;
    color: #667085;
}

.stacked dt {
    flex-basis: auto;
}

dd {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: #101828;
    overflow-wrap: anywhere;
}

pre {
    margin: 0;
    padding: 10px 12px;
    max-height: 240px;
    overflow: auto;
    border-radius: 8px;
    background: #f9fafb;
    font-size: 12px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.request-id {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
}

.request-id code {
    font-size: 12px;
    color: #344054;
    overflow-wrap: anywhere;
}

.copy-button {
    padding: 4px 10px;
    border: 1px solid #d0d5dd;
    border-radius: 6px;
    background: #fff;
    color: #344054;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
}
</style>
