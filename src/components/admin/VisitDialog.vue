<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FactList from './FactList.vue'
import StaffDialog from '../staff/StaffDialog.vue'
import { formatDate, formatTime } from '../../helpers/activityLog'
import { formatAmount } from '../../helpers/customerReport'
import '../../assets/css/staff-self.css'

const props = defineProps({ visit: { type: Object, required: true } })
const emit = defineEmits(['close'])
const { t, locale } = useI18n()

const time = (value) => value && `${formatDate(value, locale.value)}, ${formatTime(value, locale.value)}`
const amount = (value) => (value == null ? null : formatAmount(value, locale.value))
const facts = computed(() => {
    const visit = props.visit
    return [
        ...(visit.customer_name ? [
            { label: t('cr_customer'), value: visit.customer_name },
            { label: t('mobile_number'), value: visit.customer_mobile },
        ] : []),
        { label: t('business_name'), value: visit.business_name },
        { label: t('branch'), value: visit.branch_name },
        { label: t('staff'), value: visit.staff_name },
        { label: t('status'), value: t(`cr_status_${visit.status}`) },
        { label: t('sf_started'), value: time(visit.started_at) },
        { label: t('sa_finished'), value: time(visit.completed_at) },
        { label: t('sf_bill_amount'), value: amount(visit.subtotal) },
        { label: t('cr_discount'), value: amount(visit.discount_amount) },
        { label: t('cr_paid'), value: amount(visit.final_amount) },
        { label: t('sa_coupon_used'), value: visit.coupon },
        { label: t('cr_points'), value: visit.points_earned },
        { label: t('sa_rating'), value: visit.rating && `${visit.rating} / 5` },
    ]
})
</script>

<template>
    <StaffDialog :title="$t('sa_visit_title', { id: visit.id })" @close="emit('close')">
        <FactList :facts="facts" />
    </StaffDialog>
</template>
