<script setup>
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { formatClock, formatDay } from '../../helpers/staffSelf'
import { hasPermission } from '../../helpers/authHelper'

defineProps({
    /** { total, items } of the business dashboard */
    jobs: { type: Object, required: true },
    /** Today at the business: older jobs also show their date. */
    today: { type: String, required: true },
    showBranch: Boolean,
})
defineEmits(['open'])
const { locale } = useI18n()
const canOpen = hasPermission('can_start_customer_job')
</script>

<template>
    <section class="db-jobs" :class="{ 'is-empty': !jobs.total }" :aria-label="$t('sf_active_jobs')">
        <header>
            <span class="db-jobs-icon"><AppIcon name="briefcase" :size="24" /></span>
            <div>
                <h2>{{ $t('sf_active_jobs') }}</h2>
                <p>{{ $t(jobs.total ? 'sf_active_jobs_hint' : 'sf_no_active_jobs') }}</p>
            </div>
            <strong>{{ jobs.total }}</strong>
        </header>
        <ul v-if="jobs.items.length">
            <li v-for="job in jobs.items" :key="job.id">
                <div>
                    <strong>{{ job.customer || $t('db_guest') }}</strong>
                    <small>{{ [job.staff, showBranch && job.branch].filter(Boolean).join(' · ') }}</small>
                    <small v-if="job.time">{{ $t('db_job_since', {
                        time: [job.date !== today && formatDay(job.date, locale), formatClock(job.time, locale)].filter(Boolean).join(', '),
                    }) }}</small>
                </div>
                <button v-if="canOpen" type="button" class="btn btn-sm btn-outline-primary"
                    :aria-label="`${$t('db_open_job')}: ${job.customer || $t('db_guest')}`" @click="$emit('open', job)">{{ $t('db_open_job') }}</button>
            </li>
        </ul>
        <p v-if="jobs.total > jobs.items.length" class="db-note">{{ $t('db_latest', { count: jobs.items.length }) }}</p>
    </section>
</template>
