<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AppIcon from '../../../components/common/AppIcon.vue'
import QrScanner from '../../../components/staff/QrScanner.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { getTodayStatus, markAttendance } from '../../../services/staffSelfService'
import { handleApiError } from '../../../helpers/handleApiError'
import { formatClock } from '../../../helpers/staffSelf'
import { readScanCode } from '../../../helpers/scanCode'

const { t, locale } = useI18n()
const step = ref('scan') // scan | busy | done | failed
const message = ref('')
const result = ref(null)

const getPosition = () => new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true, timeout: 15000, maximumAge: 10000,
    })
})

const fail = (text) => {
    message.value = text
    step.value = 'failed'
}

const mark = async (raw) => {
    if (step.value !== 'scan') return
    step.value = 'busy'

    let position
    try {
        position = await getPosition()
    } catch (err) {
        fail(t(err.code === 1 ? 'sf_location_denied' : 'sf_location_failed'))
        return
    }

    try {
        const { data } = (await markAttendance({
            branch_code: readScanCode(raw, ['code', 'branch_code', 'branch', 'q']),
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
        })).data
        // The answer has UTC times; the status has them in the shop's timezone.
        const times = await getTodayStatus().then((response) => response.data.data, () => null)
        result.value = { left: !!data.check_out_time, times }
        step.value = 'done'
    } catch (err) {
        fail(handleApiError(err, t).join(' '))
    }
}
</script>

<template>
    <StaffPage :title="$t('sf_mark_attendance')" :subtitle="$t('sf_mark_attendance_subtitle')">
        <section class="db-card sf-scan">
            <QrScanner v-if="step === 'scan'" :hint="$t('sf_scan_branch_hint')" @scan="mark" />

            <div v-else-if="step === 'busy'" class="sf-result" role="status">
                <div class="spinner-border" aria-hidden="true"></div>
                <p>{{ $t('sf_marking_attendance') }}</p>
            </div>

            <div v-else-if="step === 'done'" class="sf-result" role="status">
                <span class="sf-today-icon is-in"><AppIcon name="check" :size="28" /></span>
                <h2>{{ $t(result.left ? 'sf_checked_out_now' : 'sf_checked_in_now') }}</h2>
                <dl v-if="result.times" class="sf-times">
                    <div>
                        <dt>{{ $t('check_in') }}</dt>
                        <dd>{{ formatClock(result.times.check_in_time, locale) }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('check_out') }}</dt>
                        <dd>{{ formatClock(result.times.check_out_time, locale) }}</dd>
                    </div>
                </dl>
                <RouterLink to="/dashboard" class="btn btn-primary">{{ $t('sf_back_home') }}</RouterLink>
            </div>

            <div v-else class="sf-result" role="alert">
                <span class="sf-today-icon is-bad"><AppIcon name="close" :size="28" /></span>
                <h2>{{ $t('sf_attendance_not_marked') }}</h2>
                <p>{{ message }}</p>
                <button type="button" class="btn btn-primary" @click="step = 'scan'">{{ $t('sf_scan_again') }}</button>
            </div>
        </section>
    </StaffPage>
</template>
