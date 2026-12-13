<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from 'vue-i18n'
import Swal from 'sweetalert2'
import BusinessList from "../../components/dashboard/BusinessList.vue";
import { getBusinesses, deleteBusiness } from "../../services/businessService";
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import { useToast } from '../../helpers/useToast'

const { t } = useI18n();
const { toast } = useToast();
const loading = ref(false);
const businesses = ref([]);

const fetchBusinesses = async () => {
    try {
        loading.value = true;
        const response = await getBusinesses();
        businesses.value = response.data.data || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

onMounted(fetchBusinesses);

const handleDeleteBusiness = async (id) => {
    const result = await Swal.fire({
        title: t('are_you_sure'),
        text: t('delete_business_confirm'),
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
            await deleteBusiness(id);
            toast(t("business_deleted_successfully"));
            fetchBusinesses();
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
                        <h4 class="card-title">{{ $t('businesses') }}</h4>
                    </div>
                </div>
                <div class="card-body">
                    <BusinessList :businesses="businesses" :loading="loading" @deleteBusiness="handleDeleteBusiness"
                        @statusUpdated="fetchBusinesses" />
                </div>
            </div>
        </div>
    </div>
</template>
