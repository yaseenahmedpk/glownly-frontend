<script setup>
/**
 * One system log entry in full: the exception, its stack trace, the context
 * and the raw text as it is in the log file.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getSystemLogEntry } from '../../services/systemLogService'
import { formatLogDate, levelTone } from '../../helpers/systemLogs'
import { handleApiError } from '../../helpers/handleApiError'
import { useToast } from '../../helpers/useToast'

const props = defineProps({
    entry: { type: Object, required: true },
})
const emit = defineEmits(['close'])

const { t, locale } = useI18n()
const { toast } = useToast()

const details = ref(null)
const loading = ref(true)
const error = ref('')
const showRaw = ref(false)
const closeButton = ref(null)

// The list already has the summary: show it while the rest loads.
const entry = computed(() => details.value || props.entry)
const exception = computed(() => entry.value.exception)
const context = computed(() => (details.value?.context ? JSON.stringify(details.value.context, null, 2) : ''))

const load = async () => {
    loading.value = true
    error.value = ''
    try {
        const { data } = await getSystemLogEntry(props.entry.file, props.entry.offset)
        details.value = data.data
    } catch (requestError) {
        error.value = requestError?.response?.status === 404 ? t('sl_entry_gone') : handleApiError(requestError, t)
    } finally {
        loading.value = false
    }
}

const copy = async (text) => {
    try {
        await navigator.clipboard.writeText(text)
        toast(t('sl_copied'))
    } catch {
        toast(t('sl_copy_failed'), 'error')
    }
}

const onKeydown = (event) => {
    if (event.key === 'Escape') emit('close')
}

onMounted(() => {
    window.addEventListener('keydown', onKeydown)
    closeButton.value.focus()
    load()
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
    <Teleport to="body">
        <div class="drawer-backdrop" @click.self="emit('close')">
            <aside class="drawer" role="dialog" aria-modal="true" :aria-label="$t('sl_entry_details')">
                <header class="drawer-header">
                    <div class="heading">
                        <span class="rm-pill" :class="levelTone(entry.level)">{{ entry.level.toUpperCase() }}</span>
                        <span class="environment">{{ entry.environment }}</span>
                        <h5>{{ exception?.class || entry.message }}</h5>
                        <p>{{ formatLogDate(entry.date, locale) }} · {{ entry.time }}</p>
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
                        <h6>{{ $t('sl_message') }}</h6>
                        <p class="message-text">{{ entry.message || '—' }}</p>
                    </section>

                    <section v-if="exception">
                        <h6>{{ $t('sl_exception') }}</h6>
                        <dl class="panel">
                            <div class="line">
                                <dt>{{ $t('sl_class') }}</dt>
                                <dd class="mono">{{ exception.class }}</dd>
                            </div>
                            <div v-if="details?.exception?.message && details.exception.message !== entry.message" class="line">
                                <dt>{{ $t('sl_message') }}</dt>
                                <dd>{{ details.exception.message }}</dd>
                            </div>
                            <div v-if="exception.code && exception.code !== '0'" class="line">
                                <dt>{{ $t('sl_code') }}</dt>
                                <dd class="mono">{{ exception.code }}</dd>
                            </div>
                            <div class="line">
                                <dt>{{ $t('sl_location') }}</dt>
                                <dd class="mono">{{ exception.file }}:{{ exception.line }}</dd>
                            </div>
                        </dl>
                    </section>

                    <p v-if="loading" class="text-muted">{{ $t('sl_loading_details') }}</p>
                    <p v-else-if="error" class="text-danger" role="alert">{{ error }}</p>

                    <template v-else>
                        <section v-if="details.stack_trace">
                            <div class="section-head">
                                <h6>{{ $t('sl_stack_trace') }}</h6>
                                <button type="button" class="btn btn-link btn-sm p-0" @click="copy(details.stack_trace)">{{ $t('sl_copy') }}</button>
                            </div>
                            <pre class="code">{{ details.stack_trace }}</pre>
                        </section>

                        <section v-if="context">
                            <h6>{{ $t('sl_context') }}</h6>
                            <pre class="code">{{ context }}</pre>
                        </section>

                        <section>
                            <div class="section-head">
                                <button type="button" class="btn btn-link btn-sm p-0" :aria-expanded="showRaw" @click="showRaw = !showRaw">
                                    {{ showRaw ? $t('sl_hide_raw') : $t('sl_show_raw') }}
                                </button>
                                <button type="button" class="btn btn-link btn-sm p-0" @click="copy(details.raw)">{{ $t('sl_copy_raw') }}</button>
                            </div>
                            <pre v-if="showRaw" class="code">{{ details.raw }}</pre>
                            <p v-if="details.truncated" class="text-muted small mb-0">{{ $t('sl_truncated') }}</p>
                            <p class="text-muted small mb-0">{{ $t('sl_source', { file: entry.file }) }}</p>
                        </section>
                    </template>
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
    max-width: 760px;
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
    font-size: 17px;
    font-weight: 700;
    color: #101828;
    overflow-wrap: anywhere;
}

.heading p {
    margin: 0;
    font-size: 13px;
    color: #667085;
}

.environment {
    margin-left: 8px;
    font-size: 12px;
    color: #667085;
}

.close-button {
    flex-shrink: 0;
    padding: 6px;
    border: 0;
    border-radius: 8px;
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
    padding: 20px 24px 32px;
}

.drawer-body section + section {
    margin-top: 20px;
}

.drawer-body h6 {
    margin: 0 0 8px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #475467;
}

.section-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.section-head h6 {
    margin: 0;
}

.message-text {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: #101828;
}

.panel {
    margin: 0;
    border: 1px solid #eaecf0;
    border-radius: 10px;
}

.line {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr);
    gap: 12px;
    padding: 10px 14px;
}

.line + .line {
    border-top: 1px solid #eaecf0;
}

.line dt {
    font-size: 13px;
    font-weight: 600;
    color: #475467;
}

.line dd {
    margin: 0;
    font-size: 13px;
    color: #101828;
    overflow-wrap: anywhere;
}

.mono,
.code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.code {
    max-height: 420px;
    margin: 0;
    padding: 12px 14px;
    overflow: auto;
    border-radius: 10px;
    background: #101828;
    color: #e4e7ec;
    font-size: 12px;
    line-height: 1.55;
    white-space: pre;
}

@media (max-width: 575px) {
    .line {
        grid-template-columns: minmax(0, 1fr);
        gap: 2px;
    }
}
</style>
