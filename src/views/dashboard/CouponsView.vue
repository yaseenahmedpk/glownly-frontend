<script setup>
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import Coupons from "../../components/dashboard/Coupons.vue";
import { getCoupons } from "../../services/couponService";
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import { useI18n } from 'vue-i18n'
import { hasPermission } from "../../helpers/authHelper";

const { t } = useI18n();
const router = useRouter();
const loading = ref(false);
const coupons = ref([]);

const search = ref('');
const statusFilter = ref('');
const typeFilter = ref('');
const scopeFilter = ref('');

const fetchCoupons = async () => {
    try {
        loading.value = true;
        const response = await getCoupons();
        const raw = response.data;
        const data = Array.isArray(raw)
            ? raw
            : (raw.coupons || raw.data || []);
        coupons.value = Array.isArray(data) ? data : [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

const navigateToCreate = () => {
    router.push('/coupons/create');
};

const handleQrCodeUpdated = (couponId, newQrCodeUrl) => {
    coupons.value = coupons.value.map(coupon =>
        coupon.id === couponId
            ? { ...coupon, qr_code_url: newQrCodeUrl }
            : coupon
    );
};

const countByStatus = (status) => coupons.value.filter(c => c.status === status).length;

const stats = computed(() => [
    { key: 'total', label: t('coupons'), value: coupons.value.length, tone: 'purple' },
    { key: 'active', label: t('status_active'), value: countByStatus('active'), tone: 'green' },
    { key: 'draft', label: t('status_draft'), value: countByStatus('draft'), tone: 'gray' },
    { key: 'platform', label: t('platform_coupon'), value: coupons.value.filter(c => c.is_platform_coupon).length, tone: 'blue' },
]);

const statusTabs = computed(() => [
    { value: '', label: t('all'), count: coupons.value.length },
    ...['active', 'draft', 'paused', 'expired', 'cancelled']
        .map(status => ({ value: status, label: t('status_' + status), count: countByStatus(status) }))
        .filter(tab => tab.count > 0 || tab.value === statusFilter.value),
]);

const typeOptions = computed(() => [
    { value: '', label: t('coupon_type') },
    ...['general', 'welcome', 'campaign', 'promotional', 'rewards']
        .map(type => ({ value: type, label: t('coupon_types.' + type) })),
]);

const filteredCoupons = computed(() => {
    const term = search.value.trim().toLowerCase();
    return coupons.value.filter(coupon => {
        if (statusFilter.value && coupon.status !== statusFilter.value) return false;
        if (typeFilter.value && coupon.coupon_type !== typeFilter.value) return false;
        if (scopeFilter.value === 'platform' && !coupon.is_platform_coupon) return false;
        if (scopeFilter.value === 'business' && coupon.is_platform_coupon) return false;
        if (term) {
            const haystack = `${coupon.title || ''} ${coupon.coupon_code || ''}`.toLowerCase();
            if (!haystack.includes(term)) return false;
        }
        return true;
    });
});

const hasActiveFilters = computed(() =>
    !!(search.value || statusFilter.value || typeFilter.value || scopeFilter.value)
);

const clearFilters = () => {
    search.value = '';
    statusFilter.value = '';
    typeFilter.value = '';
    scopeFilter.value = '';
};

onMounted(fetchCoupons);
</script>

<template>
    <div class="coupons-view">
        <div class="d-flex align-items-start justify-content-between flex-wrap mb-4" style="gap: 12px;">
            <div>
                <h3 class="page-title">{{ $t('coupons') }}</h3>
                <p class="page-subtitle">{{ $t('manage_coupons') }}</p>
            </div>
            <button v-if="hasPermission('can_add_coupon')" class="btn-add-coupon" @click="navigateToCreate">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                {{ $t('add_coupon') }}
            </button>
        </div>

        <div class="stat-grid mb-4">
            <div v-for="stat in stats" :key="stat.key" :class="['stat-card', 'tone-' + stat.tone]">
                <div class="stat-value">{{ stat.value }}</div>
                <div class="stat-label">{{ stat.label }}</div>
            </div>
        </div>

        <div class="card border-0 shadow-sm list-card">
            <div class="toolbar">
                <div class="search-box">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                    </svg>
                    <input type="text" v-model="search" :placeholder="$t('search_coupons')" />
                </div>
                <div class="toolbar-filters">
                    <select class="filter-select" v-model="typeFilter">
                        <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                    </select>
                    <select class="filter-select" v-model="scopeFilter">
                        <option value="">{{ $t('coupon_scope') }}</option>
                        <option value="platform">{{ $t('platform_coupon') }}</option>
                        <option value="business">{{ $t('business_coupon') }}</option>
                    </select>
                    <button v-if="hasActiveFilters" class="btn-clear" @click="clearFilters">{{ $t('reset') }}</button>
                </div>
            </div>

            <div class="status-tabs">
                <button
                    v-for="tab in statusTabs"
                    :key="tab.value"
                    :class="['status-tab', { active: statusFilter === tab.value }]"
                    @click="statusFilter = tab.value"
                >
                    {{ tab.label }}
                    <span class="tab-count">{{ tab.count }}</span>
                </button>
            </div>

            <div class="card-body p-0">
                <div v-if="coupons.length === 0 && !loading" class="empty-state">
                    <svg xmlns="http://www.w3.org/2000/svg" width="56" fill="none" viewBox="0 0 24 24" stroke="#D1D5DB" stroke-width="1.5">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 0 1 0 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 0 1 0-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375Z" />
                    </svg>
                    <h5>{{ $t('no_coupons_yet') }}</h5>
                    <p>{{ $t('create_first_coupon') }}</p>
                    <button v-if="hasPermission('can_add_coupon')" class="btn-add-coupon" @click="navigateToCreate">
                        {{ $t('add_coupon') }}
                    </button>
                </div>

                <div v-else-if="filteredCoupons.length === 0 && !loading" class="empty-state">
                    <h5>{{ $t('no_coupons_found') }}</h5>
                    <button class="btn-clear" @click="clearFilters">{{ $t('reset') }}</button>
                </div>

                <Coupons
                    v-else
                    :coupons="filteredCoupons"
                    :loading="loading"
                    @refresh="fetchCoupons"
                    @qrCodeUpdated="handleQrCodeUpdated"
                />
            </div>
        </div>
    </div>
</template>

<style scoped>
.coupons-view {
    position: relative;
}

.page-title {
    color: #1A1A2E;
    font-weight: 700;
    font-size: 26px;
    margin: 0;
}

.page-subtitle {
    color: #6B7280;
    font-size: 14px;
    margin: 4px 0 0;
}

.btn-add-coupon {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 22px;
    border-radius: 10px;
    font-weight: 600;
    font-size: 14px;
    background: #9A77BC;
    border: none;
    color: #fff;
    box-shadow: 0 2px 8px rgba(154, 119, 188, 0.3);
    transition: all 0.2s ease;
}

.btn-add-coupon:hover {
    background: #8A69AC;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(154, 119, 188, 0.4);
}

.stat-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
}

.stat-card {
    background: #fff;
    border-radius: 14px;
    padding: 16px 20px;
    border: 1px solid #EEF0F4;
    border-left-width: 4px;
    box-shadow: 0 1px 3px rgba(16, 24, 40, 0.04);
}

.stat-value {
    font-size: 26px;
    font-weight: 700;
    color: #1A1A2E;
    line-height: 1.1;
}

.stat-label {
    margin-top: 4px;
    font-size: 13px;
    color: #6B7280;
    font-weight: 500;
}

.tone-purple { border-left-color: #9A77BC; }
.tone-green { border-left-color: #2ECC71; }
.tone-gray { border-left-color: #9CA3AF; }
.tone-blue { border-left-color: #3B82F6; }

.list-card {
    border-radius: 16px;
    overflow: hidden;
}

.toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    padding: 16px 20px 12px;
}

.search-box {
    position: relative;
    flex: 1 1 260px;
    max-width: 360px;
}

.search-box svg {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #9CA3AF;
}

.search-box input {
    width: 100%;
    height: 40px;
    padding: 0 14px 0 36px;
    border: 1.5px solid #E5E7EB;
    border-radius: 10px;
    font-size: 14px;
    color: #1A1A2E;
    background: #fff;
    transition: all 0.2s ease;
}

.search-box input:focus {
    outline: none;
    border-color: #9A77BC;
    box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.15);
}

.toolbar-filters {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.filter-select {
    height: 40px;
    padding: 0 32px 0 12px;
    border: 1.5px solid #E5E7EB;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 500;
    color: #374151;
    background-color: #fff;
}

.filter-select:focus {
    outline: none;
    border-color: #9A77BC;
}

.btn-clear {
    height: 40px;
    padding: 0 16px;
    border: none;
    background: transparent;
    color: #9A77BC;
    font-weight: 600;
    font-size: 13px;
}

.btn-clear:hover {
    text-decoration: underline;
}

.status-tabs {
    display: flex;
    gap: 4px;
    padding: 0 20px;
    border-bottom: 1px solid #EEF0F4;
    overflow-x: auto;
}

.status-tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border: none;
    background: transparent;
    color: #6B7280;
    font-size: 14px;
    font-weight: 600;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    white-space: nowrap;
    transition: color 0.2s ease;
}

.status-tab:hover {
    color: #374151;
}

.status-tab.active {
    color: #7B5AA0;
    border-bottom-color: #9A77BC;
}

.tab-count {
    min-width: 22px;
    padding: 1px 7px;
    border-radius: 10px;
    background: #F3F4F6;
    color: #6B7280;
    font-size: 12px;
    text-align: center;
}

.status-tab.active .tab-count {
    background: rgba(154, 119, 188, 0.15);
    color: #7B5AA0;
}

.empty-state {
    text-align: center;
    padding: 56px 20px;
}

.empty-state h5 {
    color: #374151;
    font-weight: 600;
    margin: 12px 0 6px;
}

.empty-state p {
    color: #6B7280;
    margin-bottom: 16px;
}

@media (max-width: 992px) {
    .stat-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 768px) {
    .btn-add-coupon {
        width: 100%;
        justify-content: center;
    }
}
</style>
