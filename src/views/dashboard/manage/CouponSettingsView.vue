<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingsSection from '../../../components/manage/SettingsSection.vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import { getCoupons } from '../../../services/couponService'
import { getCouponSettings, saveCouponSettings } from '../../../services/managementService'
import { useAuthStore } from '../../../stores/authStore'

const { t } = useI18n()
const businessId = useAuthStore().company?.id
const coupons = ref([])
const toggle = (key) => ({
    key, label: t(`mg_${key}`), hint: t(`mg_${key}_hint`), type: 'switch',
    show: (form) => key === 'coupons_enabled' || form.coupons_enabled,
})

const fields = computed(() => [
    toggle('coupons_enabled'),
    toggle('remaken_coupons_enabled'),
    toggle('welcome_coupon_enabled'),
    {
        key: 'welcome_coupon_id', label: t('mg_welcome_coupon'), type: 'select', required: true,
        options: coupons.value.map((coupon) => ({ value: coupon.id, label: coupon.title })),
        show: (form) => form.coupons_enabled && form.welcome_coupon_enabled,
    },
])

const fetchValues = async () => {
    const [settings, list] = await Promise.all([getCouponSettings(), getCoupons()])
    const values = settings.data.data
    // Only the shop's own active coupons, and the one that is chosen now.
    coupons.value = (list.data.data ?? []).filter((coupon) => coupon.id === values.welcome_coupon_id
        || (coupon.status === 'active' && Number(coupon.owner_business_id) === Number(businessId)))
    return values
}
</script>

<template>
    <StaffPage :title="$t('mg_coupon_settings')">
        <SettingsSection :fields="fields" :fetch-values="fetchValues" :save="saveCouponSettings" />
    </StaffPage>
</template>
