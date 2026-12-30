<script setup>
import Vue3EasyDataTable from 'vue3-easy-data-table';
import 'vue3-easy-data-table/dist/style.css';
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { Modal } from 'bootstrap';
import ListingStatus from '../listing/ListingStatus.vue';
import { updateQrCode } from '../../services/branchService';
import { useAuthStore } from '../../stores/authStore';

const { t } = useI18n();
const authStore = useAuthStore();

const qrModal = ref(null);
const modalInstance = ref(null);
const modalTitle = ref('');
const qrCodeUrl = ref('');
const currentBranchId = ref(null);
const updateLoading = ref(false);

onMounted(() => {
    modalInstance.value = new Modal(qrModal.value);
});

defineProps({
    branches: {
        type: Array,
        default: () => [],
    },
    loading: Boolean,
});

const emit = defineEmits(['branchData', 'deleteBranch', 'qrCodeUpdated'])
const selectBranch = (branch) => {
    emit('branchData', branch);
}
const deleteBranch = (branch) => {
    emit('deleteBranch', branch.id);
}

const showQrCode = (branchId, branchName, qrcodeUrl) => {
    modalTitle.value = branchName;
    qrCodeUrl.value = qrcodeUrl;
    currentBranchId.value = branchId;
    modalInstance.value.show();
}

const printQrCode = () => {
    const printArea = document.getElementById('print-qrcode-content');
    if (printArea) {
        const style = document.createElement('style');
        style.textContent = `
            @media print {
                body * { visibility: hidden; }
                #print-qrcode-content, #print-qrcode-content * { visibility: visible; }
                #print-qrcode-content { position: absolute; left: 0; top: 0; width: 100%; }
            }
        `;
        document.head.appendChild(style);
        window.print();
        document.head.removeChild(style);
    }
}

const updateQrCodeHandler = async () => {
    updateLoading.value = true;
    try {
        const res = await updateQrCode(currentBranchId.value);
        const baseUrl = res.data.qr_code_url || res.data.data?.qr_code_url;
        qrCodeUrl.value = baseUrl ? `${baseUrl}?t=${Date.now()}` : '';
        emit('qrCodeUpdated', currentBranchId.value, qrCodeUrl.value);
    } catch (err) {
        console.error('Failed to update QR code');
    } finally {
        updateLoading.value = false;
    }
}

const headers = computed(() => {
    return [
        { text: t('id'), value: 'id', sortable: true },
        { text: t('name'), value: 'name', sortable: true },
        // Only super admins see branches of more than one business.
        ...(authStore.isSuperAdmin ? [{ text: t('business_name'), value: 'business_name', sortable: true }] : []),
        { text: t('code'), value: 'code', sortable: true },
        { text: t('city'), value: 'city', sortable: true },
        { text: t('bl_marketplace'), value: 'marketplace', sortable: false },
        { text: t('action'), value: 'action', sortable: false, width: 140 },
    ];
});

const actionsSlot = (item) => {
    return `
        <div>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" style="color:green;cursor: pointer;"
                onclick="window.selectBranch(${item.id})" fill="none" viewBox="0 0 24 24" stroke-width="1.5"
                stroke="currentColor" class="size-6"
                v-tooltip="{ text: 'Edit Branch', placement: 'left' }">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
            </svg>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" style="color:red;cursor: pointer;"
                onclick="window.deleteBranch(${item.id})" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6 ml-2"
                v-tooltip="{ text: 'Delete Branch', placement: 'right' }">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
            </svg>
        </div>
    `;
};
</script>

<template>
    <Vue3EasyDataTable :headers="headers" :items="branches" :loading="loading" :search-field="[]" :sort-by="'id'"
        :sort-type="'asc'" :rows-per-page="10" :rows-per-page-message="$t('activity_rows_per_page')"
        :rows-of-page-separator-message="$t('activity_of')" :empty-message="$t('no_data_found')" :buttons-pagination="true"
        theme-color="#9A77BC" table-class-name="rm-table" :hide-footer="branches.length <= 10">
        <template #item-name="item">
            <span class="rm-cell-main">{{ item.name }}</span>
        </template>
        <template #item-business_name="item">
            <span>{{ item.business?.business_name || '-' }}</span>
        </template>
        <template #item-marketplace="item">
            <RouterLink :to="{ name: 'BranchListing', params: { id: item.id } }" class="branch-listing-link"
                :aria-label="`${$t('bl_title')}: ${item.name}`" :title="$t('bl_title')">
                <ListingStatus v-if="item.listing" :status="item.listing.status" />
                <span class="branch-listing-text">{{ $t(item.listing ? 'view' : 'bl_set_up') }}</span>
            </RouterLink>
        </template>
        <template #item-action="item">
            <div class="rm-actions">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" style="color:green;cursor: pointer;"
                    @click="selectBranch(item)" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                    class="size-6" v-tooltip="{ text: $t('edit'), placement: 'left' }">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                </svg>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" style="color:red;cursor: pointer;"
                    @click="deleteBranch(item)" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"
                    class="size-6 ml-2" v-tooltip="{ text: $t('delete'), placement: 'right' }">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                </svg>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" style="color:#007bff;cursor: pointer;"
                    @click="showQrCode(item.id, item.name, item.qr_code_url)" fill="none" viewBox="0 0 24 24"
                    stroke-width="1.5" stroke="currentColor" class="size-6 ml-2"
                    v-tooltip="{ text: $t('show_qr_code'), placement: 'top' }">
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5Z" />
                    <path stroke-linecap="round" stroke-linejoin="round"
                        d="M6.75 6.75h.75v.75h-.75v-.75ZM6.75 16.5h.75v.75h-.75v-.75ZM16.5 6.75h.75v.75h-.75v-.75ZM13.5 13.5h.75v.75h-.75v-.75ZM13.5 19.5h.75v.75h-.75v-.75ZM19.5 13.5h.75v.75h-.75v-.75ZM19.5 19.5h.75v.75h-.75v-.75ZM16.5 16.5h.75v.75h-.75v-.75Z" />
                </svg>
            </div>
        </template>
    </Vue3EasyDataTable>

    <div class="modal fade" ref="qrModal" tabindex="-1">
        <div class="modal-dialog" style="max-width: 600px;">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">{{ modalTitle }}</h5>
                    <button type="button" class="btn-close" @click="modalInstance.hide()">
                        <svg xmlns="http://www.w3.org/2000/svg" style="color:red;cursor: pointer;" width="18" fill="none" viewBox="0 0 24 24" stroke-width="1.5"
                            stroke="currentColor" class="size-6">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>

                    </button>
                </div>
                <div class="modal-body">
                    <div id="print-qrcode-content" style="text-align: center;">
                        <h4 style="margin-bottom: 15px; font-size: 20px;">{{ modalTitle }}</h4>
                        <img :src="qrCodeUrl" alt="QR Code"
                            style="max-width: 100%; height: auto; border: 2px solid #000;" />
                    </div>
                </div>
                <div class="modal-footer">
                    <div class="d-flex gap-3">
                        <button type="button" class="btn btn-secondary" @click="modalInstance.hide()">Close</button>
                        <button type="button" class="btn btn-primary ml-2" @click="updateQrCodeHandler"
                            :disabled="updateLoading">
                            <span v-if="updateLoading" class="spinner-border spinner-border-sm" role="status"
                                aria-hidden="true"></span>
                            <span v-else>Update QR Code</span>
                        </button>
                        <button type="button" class="btn btn-success ml-2" @click="printQrCode">Print</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
<style scoped>
.branch-listing-link {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    color: #74509a;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
}

.branch-listing-text {
    text-decoration: underline;
    text-underline-offset: 3px;
}

.branch-listing-link:hover {
    color: #553a73;
}
</style>
