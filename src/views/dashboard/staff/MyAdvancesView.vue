<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import StaffPage from '../../../components/staff/StaffPage.vue'
import StaffPill from '../../../components/staff/StaffPill.vue'
import StaffTable from '../../../components/staff/StaffTable.vue'
import AdvanceRequestForm from '../../../components/staff/AdvanceRequestForm.vue'
import { useLoader } from '../../../components/staff/useLoader'
import { deleteAdvance, getMyAdvances } from '../../../services/staffSelfService'
import { formatMoney } from '../../../helpers/staffSelf'
import { formatDate } from '../../../helpers/activityLog'
import { handleApiError } from '../../../helpers/handleApiError'
import { useToast } from '../../../helpers/useToast'

const { t, locale } = useI18n()
const { toast } = useToast()
const requesting = ref(false)

const { data: advances, loading, error, load } = useLoader(
    async () => (await getMyAdvances()).data.data ?? [], [])

const headers = computed(() => [
    { text: t('sf_requested_on'), value: 'created_at' },
    { text: t('sf_amount'), value: 'advance_amount' },
    { text: t('sf_outstanding'), value: 'outstanding_amount' },
    { text: t('sf_repayment'), value: 'repayment_type' },
    { text: t('sf_reason'), value: 'reason' },
    { text: t('status'), value: 'status' },
    { text: '', value: 'actions' },
])

// Nothing is owed on a request that was never paid out.
const isOwed = (advance) => ['approved', 'completed'].includes(advance.status)

const onRequested = () => {
    requesting.value = false
    toast(t('sf_advance_requested'))
    load()
}

const remove = async (advance) => {
    const { isConfirmed } = await Swal.fire({
        title: t('sf_delete_advance'),
        text: t('sf_delete_advance_confirm'),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: t('delete'),
        cancelButtonText: t('cancel'),
    })
    if (!isConfirmed) return
    try {
        await deleteAdvance(advance.id)
        toast(t('sf_advance_deleted'))
    } catch (err) {
        toast(handleApiError(err, t)[0], 'error')
    }
    load()
}
</script>

<template>
    <StaffPage :title="$t('sf_advance_pay')" :loading="loading" :failed="!!error" @retry="load">
        <template #toolbar>
            <div class="sf-toolbar">
                <button type="button" class="btn btn-primary is-end" @click="requesting = true">
                    {{ $t('sf_request_advance') }}
                </button>
            </div>
            <AdvanceRequestForm v-if="requesting" @close="requesting = false" @requested="onRequested" />
        </template>

        <StaffTable :headers="headers" :items="advances" :empty-message="$t('sf_no_advances')">
            <template #item-created_at="item">{{ formatDate(item.created_at, locale) }}</template>
            <template #item-advance_amount="item">
                <strong>{{ formatMoney(item.advance_amount, locale) }}</strong>
            </template>
            <template #item-outstanding_amount="item">
                {{ isOwed(item) ? formatMoney(item.outstanding_amount, locale) : '—' }}
            </template>
            <template #item-repayment_type="item">
                {{ $t(`sf_repay_${item.repayment_type}`) }}
                <span v-if="item.installment_amount" class="sf-sub">{{ formatMoney(item.installment_amount, locale) }}</span>
            </template>
            <template #item-reason="item"><div class="sf-note">{{ item.reason || '—' }}</div></template>
            <template #item-status="item">
                <StaffPill :status="item.status" />
                <div v-if="item.rejection_reason" class="sf-sub sf-note">{{ item.rejection_reason }}</div>
            </template>
            <template #item-actions="item">
                <button v-if="item.status === 'pending'" type="button" class="sf-link-danger" @click="remove(item)">
                    {{ $t('delete') }}
                </button>
            </template>
        </StaffTable>
    </StaffPage>
</template>
