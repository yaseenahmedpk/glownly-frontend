<script setup>
import { computed } from 'vue'

const props = defineProps({ attendance: { type: Object, required: true } })

const RADIUS = 42
const LENGTH = 2 * Math.PI * RADIUS
const GAP = 2

const rows = computed(() => [
    { key: 'present', label: 'db_present', color: '#2f9e6e' },
    { key: 'on_leave', label: 'db_on_leave', color: '#d99a2b' },
    { key: 'absent', label: 'db_absent', color: '#c2477f' },
    { key: 'not_checked_in', label: 'db_not_checked_in', color: '#d8d2df' },
].map((row) => ({ ...row, count: props.attendance[row.key] })))

const percent = computed(() => Math.round((props.attendance.present / props.attendance.total) * 100))

const arcs = computed(() => {
    const used = rows.value.filter((row) => row.count)
    const gap = used.length > 1 ? GAP : 0
    let start = 0
    return used.map((row) => {
        const length = (row.count / props.attendance.total) * LENGTH
        const arc = { ...row, dash: `${length - gap} ${LENGTH - length + gap}`, offset: -start }
        start += length
        return arc
    })
})
</script>

<template>
    <section class="db-card attendance-today">
        <header class="db-card-head">
            <h2>{{ $t('db_attendance_today') }}</h2>
            <small>{{ $t('db_staff_count', { count: attendance.total }) }}</small>
        </header>

        <div v-if="!attendance.total" class="db-empty">
            <p>{{ $t('db_no_staff') }}</p>
            <RouterLink to="/staff" class="btn btn-sm btn-outline-primary">{{ $t('add') }}</RouterLink>
        </div>

        <template v-else>
            <div class="attendance-body">
                <div class="attendance-ring">
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                        <circle v-for="arc in arcs" :key="arc.key" cx="50" cy="50" :r="RADIUS" fill="none"
                            :stroke="arc.color" stroke-width="12" :stroke-dasharray="arc.dash"
                            :stroke-dashoffset="arc.offset">
                            <title>{{ $t(arc.label) }}: {{ arc.count }}</title>
                        </circle>
                    </svg>
                    <div>
                        <strong>{{ percent }}%</strong>
                        <small>{{ $t('db_present') }}</small>
                    </div>
                </div>
                <ul>
                    <li v-for="row in rows" :key="row.key">
                        <i :style="{ background: row.color }"></i>
                        <span>{{ $t(row.label) }}</span>
                        <strong>{{ row.count }}</strong>
                    </li>
                </ul>
            </div>
            <footer>
                <span>{{ $t('db_first_check_in') }}</span>
                <strong>{{ attendance.first_check_in || '–' }}</strong>
            </footer>
        </template>
    </section>
</template>

<style scoped>
.attendance-today {
    display: flex;
    flex-direction: column;
}

.attendance-body {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 4px 0 18px;
}

.attendance-ring {
    position: relative;
    flex: none;
    width: 124px;
    height: 124px;
}

.attendance-ring svg {
    display: block;
    transform: rotate(-90deg);
}

.attendance-ring div {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    line-height: 1.2;
}

.attendance-ring strong {
    font-size: 24px;
}

.attendance-ring small {
    color: #665e70;
}

ul {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
}

li {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 5px 0;
    font-size: 14px;
    line-height: 1.35;
}

li i {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
}

li span {
    flex: 1;
    color: #665e70;
}

footer {
    display: flex;
    justify-content: space-between;
    padding-top: 14px;
    border-top: 1px solid #ebe6f0;
    font-size: 14px;
}

footer span {
    color: #665e70;
}
</style>
