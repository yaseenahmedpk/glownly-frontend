<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import AppIcon from '../../../components/common/AppIcon.vue'
import JobCloseDialog from '../../../components/staff/JobCloseDialog.vue'
import CustomerByPhone from '../../../components/staff/CustomerByPhone.vue'
import QrScanner from '../../../components/staff/QrScanner.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { getCustomer, getMyBranches, startJob } from '../../../services/staffSelfService'
import { hasPermission } from '../../../helpers/authHelper'
import { handleApiError } from '../../../helpers/handleApiError'
import { formatDay } from '../../../helpers/staffSelf'
import { readScanCode } from '../../../helpers/scanCode'

const { t, locale } = useI18n()
const step = ref('scan') // scan | busy | customer | started | closed
const branchId = ref(null)
const customer = ref(null)
const job = ref(null)
const closing = ref(false)
const starting = ref(false)
const message = ref('')
const openJobExists = ref(false)
const method = ref('qr') // qr | phone

const { data: branches, loading, error, load } = useLoader(async () => {
    const list = await getMyBranches()
    branchId.value = (list.find((branch) => Number(branch.is_main_branch)) ?? list[0])?.id ?? null
    return list
}, [])
const branchName = computed(() => branches.value.find((branch) => branch.id === branchId.value)?.name)
// Where the job that is still open can be finished.
const openJobPage = computed(() => {
    if (hasPermission('can_access_my_jobs')) return { to: '/my-jobs', label: 'sf_my_jobs' }
    if (hasPermission('can_access_customer_report')) return { to: `/customer-report/registered/${customer.value.id}`, label: 'mg_open_customer' }
    return null
})
const canStart = computed(() => hasPermission('can_start_customer_job'))

const scanNext = () => {
    customer.value = null
    job.value = null
    message.value = ''
    openJobExists.value = false
    step.value = 'scan'
}

const openScanned = (raw) => {
    if (step.value !== 'scan') return
    const id = readScanCode(raw, ['customer_id', 'id', 'user_id', 'qr_code', 'code'])
    if (!/^[1-9]\d*$/.test(id)) {
        message.value = t('sf_customer_not_found')
        return
    }
    openCustomer(id)
}

const openCustomer = async (id) => {
    step.value = 'busy'
    message.value = ''
    try {
        customer.value = (await getCustomer(id)).data.data
        step.value = 'customer'
    } catch (err) {
        message.value = err.response?.status === 404 ? t('sf_customer_not_found') : handleApiError(err, t).join(' ')
        step.value = 'scan'
    }
}

const start = async () => {
    starting.value = true
    message.value = ''
    openJobExists.value = false
    try {
        const { data } = (await startJob(customer.value.id, branchId.value)).data
        job.value = {
            id: data.id,
            branch_id: branchId.value,
            customer_id: customer.value.id,
            customerName: customer.value.full_name,
        }
        step.value = 'started'
    } catch (err) {
        openJobExists.value = err.response?.data?.message === 'customer_visit_in_progress_close_existing_first'
        message.value = handleApiError(err, t).join(' ')
    } finally {
        starting.value = false
    }
}

const closed = (text) => {
    closing.value = false
    message.value = text
    step.value = 'closed'
}
</script>

<template>
    <StaffPage :title="$t('sf_scan_customer')" :subtitle="$t('sf_scan_customer_subtitle')" :loading="loading"
        :failed="!!error" @retry="load">
        <section class="db-card sf-scan">
            <p v-if="!branches.length" class="sf-hint">{{ $t('sf_no_branch') }}</p>

            <template v-else-if="step === 'scan' || step === 'busy'">
                <div v-if="branches.length > 1" class="sf-field">
                    <label for="sf-branch">{{ $t('branch') }}</label>
                    <select id="sf-branch" v-model="branchId" class="sf-control" :disabled="step === 'busy'">
                        <option v-for="branch in branches" :key="branch.id" :value="branch.id">{{ branch.name }}</option>
                    </select>
                </div>
                <div v-if="hasPermission('can_add_customer')" class="sf-tabs" role="group" :aria-label="$t('sf_scan_customer')">
                    <button v-for="option in ['qr', 'phone']" :key="option" type="button" :disabled="step === 'busy'"
                        :aria-pressed="method === option" @click="method = option; message = ''">{{ $t(`mg_by_${option}`) }}</button>
                </div>
                <div v-if="step === 'busy'" class="sf-result" role="status">
                    <div class="spinner-border" aria-hidden="true"></div>
                    <p>{{ $t('sf_finding_customer') }}</p>
                </div>
                <QrScanner v-else-if="method === 'qr'" :hint="$t('sf_scan_customer_hint')" @scan="openScanned" />
                <CustomerByPhone v-else :branch-id="branchId" @registered="openCustomer" @saved="closed" />
                <p v-if="message" class="sf-error" role="alert">{{ message }}</p>
            </template>

            <div v-else-if="step === 'closed'" class="sf-result" role="status">
                <span class="sf-today-icon is-in"><AppIcon name="check" :size="28" /></span>
                <h2>{{ message }}</h2>
                <p v-if="customer">{{ customer.full_name }}</p>
                <button type="button" class="btn btn-primary" @click="scanNext">{{ $t('sf_scan_next_customer') }}</button>
            </div>

            <template v-else>
                <div class="sf-customer">
                    <img v-if="customer.profile_pic" :src="customer.profile_pic" alt="" />
                    <span v-else class="sf-today-icon is-out"><AppIcon name="customers" :size="28" /></span>
                    <div>
                        <h2>{{ customer.full_name }}</h2>
                        <span class="sf-sub">{{ customer.mobile_number }}</span>
                    </div>
                </div>
                <dl class="sf-rows">
                    <div>
                        <dt>{{ $t('sf_points') }}</dt>
                        <dd>{{ customer.points_balance?.balance ?? 0 }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('sf_member_since') }}</dt>
                        <dd>{{ formatDay(customer.created_at, locale) }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('branch') }}</dt>
                        <dd>{{ branchName }}</dd>
                    </div>
                </dl>

                <template v-if="step === 'started'">
                    <p class="sf-hint" role="status">
                        <strong>{{ $t('sf_job_started', { id: job.id }) }}</strong> {{ $t('sf_job_started_hint') }}
                    </p>
                    <div class="sf-form-actions">
                        <button type="button" class="btn btn-light" @click="scanNext">{{ $t('sf_scan_next_customer') }}</button>
                        <button type="button" class="btn btn-primary" @click="closing = true">{{ $t('sf_complete_job') }}</button>
                    </div>
                </template>
                <template v-else>
                    <p v-if="!canStart" class="sf-hint">{{ $t('sf_cannot_start_job') }}</p>
                    <p v-if="message" class="sf-error" role="alert">
                        {{ message }}
                        <RouterLink v-if="openJobExists && openJobPage" :to="openJobPage.to">{{ $t(openJobPage.label) }}</RouterLink>
                    </p>
                    <div class="sf-form-actions">
                        <button type="button" class="btn btn-light" :disabled="starting" @click="scanNext">{{ $t('sf_scan_again') }}</button>
                        <button v-if="canStart" type="button" class="btn btn-primary" :disabled="starting" @click="start">
                            {{ $t('sf_start_job') }}
                        </button>
                    </div>
                </template>
            </template>
        </section>

        <JobCloseDialog v-if="closing" :job="job" @close="closing = false" @done="closed" />
    </StaffPage>
</template>
