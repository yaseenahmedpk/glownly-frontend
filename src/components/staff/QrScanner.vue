<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

defineProps({ hint: { type: String, required: true } })
const emit = defineEmits(['scan'])

const READ_EVERY_MS = 150
const SAME_CODE_PAUSE_MS = 3000
const MAX_SIDE = 800

const video = ref(null)
const ready = ref(false)
const error = ref('')

let readQr = null
let stream = null
let timer = null
let closed = false
let last = { value: '', at: 0 }
const canvas = document.createElement('canvas')
const context = canvas.getContext('2d', { willReadFrequently: true })

const stop = () => {
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    ready.value = false
}

const readFrame = () => {
    const { videoWidth: width, videoHeight: height } = video.value
    if (width && !document.hidden) {
        const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
        canvas.width = Math.round(width * scale)
        canvas.height = Math.round(height * scale)
        context.drawImage(video.value, 0, 0, canvas.width, canvas.height)
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
        const value = readQr(data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })?.data
        // A code that stays in front of the camera is not reported again and again.
        if (value && (value !== last.value || Date.now() - last.at > SAME_CODE_PAUSE_MS)) {
            last = { value, at: Date.now() }
            emit('scan', value)
        }
    }
    if (stream) timer = setTimeout(readFrame, READ_EVERY_MS)
}

const start = async () => {
    stop()
    error.value = ''
    // Browsers only offer the camera on https (or localhost).
    if (!navigator.mediaDevices?.getUserMedia) {
        error.value = window.isSecureContext ? 'sf_camera_none' : 'sf_camera_insecure'
        return
    }
    try {
        readQr ??= (await import('jsqr')).default
        const opened = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        // The screen may have been left while the browser asked for permission.
        if (closed) {
            opened.getTracks().forEach((track) => track.stop())
            return
        }
        stream = opened
        stream.getVideoTracks()[0].onended = () => {
            stop()
            error.value = 'sf_camera_failed'
        }
        video.value.srcObject = stream
        await video.value.play()
        if (closed) return
        ready.value = true
        readFrame()
    } catch (err) {
        if (closed) return
        stop()
        error.value = { NotAllowedError: 'sf_camera_denied', NotFoundError: 'sf_camera_none' }[err.name] ?? 'sf_camera_failed'
    }
}

onMounted(start)
onUnmounted(() => {
    closed = true
    stop()
})
</script>

<template>
    <div>
        <div v-if="error" class="sf-camera-error" role="alert">
            <p>{{ $t(error) }}</p>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="start">{{ $t('retry') }}</button>
        </div>
        <div v-show="!error" class="sf-camera">
            <video ref="video" muted playsinline :aria-label="hint"></video>
            <span v-if="ready" class="sf-camera-frame" aria-hidden="true"></span>
            <p>{{ ready ? hint : $t('sf_camera_opening') }}</p>
        </div>
    </div>
</template>
