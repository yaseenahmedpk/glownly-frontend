<script setup>
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
    Chart as ChartJS, CategoryScale, Filler, LinearScale, LineElement, PointElement, Tooltip,
} from 'chart.js'

ChartJS.register(CategoryScale, Filler, LinearScale, LineElement, PointElement, Tooltip)

const props = defineProps({
    points: { type: Array, required: true },
    unit: { type: String, required: true },
    locale: { type: String, required: true },
    formatMoney: { type: Function, required: true },
    caption: { type: String, required: true },
})

const BRAND = '#74509a'
const INK = '#221b2b'
const MUTED = '#665e70'
const FONT = { family: "'DM Sans', sans-serif", size: 12 }

// Noon, so no time zone moves the label to the day before.
const toDate = (date) => new Date(`${date}T12:00:00`)
const format = (date, options) => toDate(date).toLocaleDateString(props.locale, options)

const axisLabel = (date) => {
    if (props.unit === 'month') return format(date, { month: 'short' })
    return props.points.length <= 7
        ? format(date, { weekday: 'short' })
        : format(date, { day: 'numeric', month: 'short' })
}
const fullLabel = (date) => format(date, props.unit === 'month'
    ? { month: 'long', year: 'numeric' }
    : { weekday: 'long', day: 'numeric', month: 'long' })

const chartData = computed(() => ({
    labels: props.points.map((point) => axisLabel(point.date)),
    datasets: [{
        data: props.points.map((point) => point.amount),
        borderColor: BRAND,
        borderWidth: 2,
        // Monotone: the curve never dips below zero between two days.
        cubicInterpolationMode: 'monotone',
        fill: true,
        backgroundColor: ({ chart }) => {
            if (!chart.chartArea) return 'transparent'
            const { top, bottom } = chart.chartArea
            const gradient = chart.ctx.createLinearGradient(0, top, 0, bottom)
            gradient.addColorStop(0, 'rgba(116, 80, 154, 0.22)')
            gradient.addColorStop(1, 'rgba(116, 80, 154, 0)')
            return gradient
        },
        pointRadius: props.points.length <= 12 ? 4 : 0,
        pointBackgroundColor: '#fff',
        pointBorderColor: BRAND,
        pointBorderWidth: 2,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: BRAND,
        pointHoverBorderColor: '#fff',
        pointHoverBorderWidth: 2,
    }],
}))

const crosshair = {
    id: 'crosshair',
    beforeDatasetsDraw({ ctx, chartArea, tooltip }) {
        if (!tooltip?.opacity) return
        ctx.save()
        ctx.strokeStyle = 'rgba(116, 80, 154, 0.35)'
        ctx.beginPath()
        ctx.moveTo(tooltip.caretX, chartArea.top)
        ctx.lineTo(tooltip.caretX, chartArea.bottom)
        ctx.stroke()
        ctx.restore()
    },
}

const options = computed(() => {
    const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300 },
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 8, right: 8 } },
        plugins: {
            legend: { display: false },
            tooltip: {
                displayColors: false,
                backgroundColor: INK,
                padding: 10,
                cornerRadius: 8,
                titleFont: { ...FONT, weight: '400' },
                bodyFont: { ...FONT, size: 14, weight: '700' },
                callbacks: {
                    title: ([item]) => fullLabel(props.points[item.dataIndex].date),
                    label: (item) => props.formatMoney(item.parsed.y),
                },
            },
        },
        scales: {
            x: {
                grid: { display: false },
                border: { display: false },
                ticks: { color: MUTED, font: FONT, maxRotation: 0, autoSkipPadding: 18 },
            },
            y: {
                beginAtZero: true,
                suggestedMax: 10,
                grid: { color: '#eeeaf2' },
                border: { display: false },
                ticks: { color: MUTED, font: FONT, maxTicksLimit: 6, padding: 8, callback: (value) => compact.format(value) },
            },
        },
    }
})
</script>

<template>
    <div class="earnings-chart">
        <Line :data="chartData" :options="options" :plugins="[crosshair]" aria-hidden="true" />
        <table class="sr-only">
            <caption>{{ caption }}</caption>
            <thead>
                <tr>
                    <th scope="col">{{ $t('db_date') }}</th>
                    <th scope="col">{{ $t('db_earnings') }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="point in points" :key="point.date">
                    <td>{{ fullLabel(point.date) }}</td>
                    <td>{{ formatMoney(point.amount) }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<style scoped>
.earnings-chart {
    position: relative;
    height: 250px;
}
</style>
