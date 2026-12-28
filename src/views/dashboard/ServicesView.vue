<script setup>
import { computed, onMounted, ref } from "vue";
import Services from "../../components/dashboard/Services.vue";
import ServiceFormDialog from "../../components/dashboard/ServiceFormDialog.vue";
import { getServices, deleteService } from "../../services/serviceService";
import { getServiceCategories } from "../../services/serviceCategoryService";
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import Swal from 'sweetalert2'
import { useI18n } from 'vue-i18n'
import { hasPermission } from "../../helpers/authHelper";
import { useAuthStore } from '../../stores/authStore'

const { t } = useI18n();
const loading = ref(false);
const services = ref([]);
const serviceCategories = ref([]);
const formOpen = ref(false);
const editingService = ref(null);
const authStore = useAuthStore();
const businessId = computed(() => editingService.value?.business_id || authStore.company?.id || '');
const businessName = computed(() => {
    const business = [authStore.company, ...(authStore.businesses || [])]
        .find((item) => String(item?.id) === String(businessId.value));
    return business?.name || business?.business_name || '';
});

const fetchServices = async () => {
    try {
        loading.value = true;
        const response = await getServices({ business_id: authStore.company?.id });
        services.value = response.data.services || response.data || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
}

const fetchServiceCategories = async () => {
    try {
        const response = await getServiceCategories();
        serviceCategories.value = response.data.service_categories || response.data || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    }
}

onMounted(() => {
    fetchServices();
    fetchServiceCategories();
});

const openForm = (service = null) => {
    editingService.value = service;
    formOpen.value = true;
};

const onSaved = () => {
    formOpen.value = false;
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: t('svc_saved'), showConfirmButton: false, timer: 2500 });
    fetchServices();
};

const handleDeleteService = async (id) => {
    const result = await Swal.fire({
        title: t('are_you_sure'),
        text: t('delete_service_confirm'),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: t('yes_delete'),
        cancelButtonText: t('cancel')
    });

    if (result.isConfirmed) {
        try {
            loading.value = true;
            await deleteService(id);
            fetchServices();
        } catch (error) {
            showErrorAlert(handleApiError(error, t));
        } finally {
            loading.value = false;
        }
    }
};
</script>
<template>

    <div class="row">
        <div class="col-sm-12 col-lg-12">
            <div class="card">
                <div class="card-header d-flex justify-content-between">
                    <div class="header-title">
                        <h4 class="card-title">{{ $t('services') }}</h4>
                    </div>
                    <div class="header-action" v-if="hasPermission('can_add_service')">
                        <button class="btn btn-primary" @click="openForm()">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                                stroke-width="1.5" stroke="currentColor" class="size-6">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                            {{ $t('add') }}
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <Services :services="services" :loading="loading" @serviceData="openForm"
                        @deleteService="handleDeleteService" />
                </div>
            </div>
        </div>

    </div>
    <ServiceFormDialog v-if="formOpen" :service="editingService" :business-id="businessId"
        :business-name="businessName" :categories="serviceCategories" @close="formOpen = false" @saved="onSaved" />
</template>
