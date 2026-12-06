<script setup>
import { ref, computed, watch, onMounted } from "vue";
import Staff from "../../components/dashboard/Staff.vue";
import { getStaff, getAllStaff, storeStaff, updateStaff, deleteStaff } from "../../services/staffService";
import { getRoles } from "../../services/roleService";
import { getBranches, getBusinessOptions } from "../../services/branchService";
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import { useToast } from '../../helpers/useToast'
import Swal from 'sweetalert2'
import { useI18n } from 'vue-i18n'
import { Modal } from "bootstrap"
import { hasPermission } from "../../helpers/authHelper";
import { useAuthStore } from "../../stores/authStore";
import IntlTelInput from "intl-tel-input/vue";
import "intl-tel-input/styles";
import TagSelect from "../../components/form/TagSelect.vue";

const { t } = useI18n();
const { toast } = useToast();
const authStore = useAuthStore();
const loading = ref(false);
const staffList = ref([]);
const modalObject = ref(null);
const errorsMessage = ref(null);
const editingStaffId = ref(null);
const modalTitle = ref(null);
const rolesList = ref([]);
const branchesList = ref([]);
const invitationUrl = ref(null);
const invitationModalObject = ref(null);
const copied = ref(false);

const isSuperAdmin = computed(() => authStore.isSuperAdmin);
const businessOptions = ref([]);
const modalBusinessId = ref("");
const selectedBusinessFilter = ref("");
const searchQuery = ref("");
const statusFilter = ref("");
const branchFilter = ref("");
const employmentFilter = ref("");

const businessNameById = computed(() => {
    const map = {};
    businessOptions.value.forEach((b) => { map[b.id] = b.business_name; });
    return map;
});

const fetchBusinessOptions = async () => {
    try {
        const response = await getBusinessOptions();
        businessOptions.value = response.data.data || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    }
};

const staffWithBusiness = computed(() =>
    isSuperAdmin.value
        ? staffList.value.map((st) => ({ ...st, business_name: businessNameById.value[st.business_id] || "-" }))
        : staffList.value
);

const filterBranchOptions = computed(() => {
    if (!isSuperAdmin.value || !selectedBusinessFilter.value) return branchesList.value;
    return branchesList.value.filter((b) => Number(b.business_id) === Number(selectedBusinessFilter.value));
});

const employmentOptions = computed(() => {
    const scoped = isSuperAdmin.value && selectedBusinessFilter.value
        ? staffList.value.filter((st) => Number(st.business_id) === Number(selectedBusinessFilter.value))
        : staffList.value;
    return [...new Set(scoped.map((st) => st.employment_type_name).filter(Boolean))].sort();
});

const filteredStaff = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return staffWithBusiness.value.filter((st) => {
        if (isSuperAdmin.value && selectedBusinessFilter.value && Number(st.business_id) !== Number(selectedBusinessFilter.value)) return false;
        if (statusFilter.value && st.status !== statusFilter.value) return false;
        if (employmentFilter.value && st.employment_type_name !== employmentFilter.value) return false;
        if (branchFilter.value && !(st.branches || []).some((b) => Number(b.id) === Number(branchFilter.value))) return false;
        if (q) {
            const haystack = [st.user?.first_name, st.user?.last_name, st.user?.email, st.user?.mobile_number, st.employee_code, st.job_title, st.business_name]
                .filter(Boolean).join(" ").toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        return true;
    });
});

const activeFilterCount = computed(() =>
    [searchQuery.value.trim(), statusFilter.value, branchFilter.value, employmentFilter.value, isSuperAdmin.value ? selectedBusinessFilter.value : ""].filter(Boolean).length
);

const resetFilters = () => {
    searchQuery.value = "";
    statusFilter.value = "";
    branchFilter.value = "";
    employmentFilter.value = "";
    selectedBusinessFilter.value = "";
};

watch(selectedBusinessFilter, () => {
    branchFilter.value = "";
    employmentFilter.value = "";
});

const modalBranchOptions = computed(() => {
    if (!isSuperAdmin.value) return branchesList.value;
    return branchesList.value.filter((b) => Number(b.business_id) === Number(modalBusinessId.value));
});

const onModalBusinessChange = () => {
    formData.value.branch_ids = [];
};

const formData = ref({
    first_name: '',
    last_name: '',
    mobile_number: '',
    email: '',
    role_id: '',
    branch_ids: [],
});

const fetchStaff = async () => {
    try {
        loading.value = true;
        if (isSuperAdmin.value) {
            const response = await getAllStaff();
            staffList.value = response.data.staff || [];
            return;
        }
        const businessId = authStore.company?.id;
        if (!businessId) return;
        const response = await getStaff(businessId);
        staffList.value = response.data.staff || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

const fetchRoles = async () => {
    try {
        loading.value = true;
        const response = await getRoles();
        rolesList.value = response.data.roles || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

const fetchBranches = async () => {
    try {
        loading.value = true;
        const companyId = isSuperAdmin.value ? (authStore.company?.id ?? 0) : authStore.company?.id;
        if (companyId === undefined || companyId === null) return;
        const response = await getBranches(companyId);
        branchesList.value = response.data.branches || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

onMounted(() => {
    modalTitle.value = t("add");
    fetchStaff();
    fetchRoles();
    fetchBranches();
    if (isSuperAdmin.value) fetchBusinessOptions();
});

const openModal = () => {
    const modalEl = document.getElementById("staffModal")
    modalObject.value = new Modal(modalEl)
    editingStaffId.value = null;
    modalBusinessId.value = isSuperAdmin.value ? selectedBusinessFilter.value : "";
    formData.value = {
        first_name: '',
        last_name: '',
        mobile_number: '',
        email: '',
        role_id: '',
        branch_ids: [],
    };
    errorsMessage.value = null;
    modalTitle.value = t("add");
    modalObject.value.show()
}

const closeModal = () => {
    if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
    }
    modalObject.value.hide()
}

const saveStaff = async () => {
    if (isSuperAdmin.value && !modalBusinessId.value) {
        showErrorAlert(t('please_select_business'));
        return;
    }
    try {
        loading.value = true;
        const payload = { ...formData.value };
        if (editingStaffId.value) {
            if (isSuperAdmin.value) payload.business_id = modalBusinessId.value;
            await updateStaff(editingStaffId.value, payload);
            toast(t("saved_successfully"));
            closeModal();
            fetchStaff();
        } else {
            const businessId = isSuperAdmin.value ? modalBusinessId.value : authStore.company?.id;
            payload.business_id = businessId;
            const response = await storeStaff(payload);
            closeModal();
            fetchStaff();
            const url = response.data?.invitation_url;
            if (url) {
                invitationUrl.value = url;
                copied.value = false;
                const el = document.getElementById("invitationModal");
                invitationModalObject.value = new Modal(el);
                invitationModalObject.value.show();
            }
        }
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
}

const copyInvitationLink = async () => {
    if (!invitationUrl.value) return;
    try {
        await navigator.clipboard.writeText(invitationUrl.value);
        copied.value = true;
        setTimeout(() => { copied.value = false; }, 2000);
    } catch {
        showErrorAlert(t("copy_failed"));
    }
};

const openInvitationModal = () => {
    const el = document.getElementById("invitationModal");
    invitationModalObject.value = new Modal(el);
    invitationModalObject.value.show();
};

const handleStaffData = (data) => {
    const modalEl = document.getElementById("staffModal")
    modalObject.value = new Modal(modalEl)
    formData.value = {
        first_name: data.user?.first_name || '',
        last_name: data.user?.last_name || '',
        mobile_number: data.user?.mobile_number || '',
        email: data.user?.email || '',
        role_id: data.user?.roles?.[0]?.id || '',
        branch_ids: data.branches?.map(b => b.id) || [],
    };
    editingStaffId.value = data.id;
    modalBusinessId.value = data.business_id || "";
    modalTitle.value = t("edit");
    modalObject.value.show();
};

const handleDeleteStaff = async (id) => {
    const result = await Swal.fire({
        title: t('are_you_sure'),
        text: t('delete_staff_confirm'),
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
            await deleteStaff(id);
            toast(t("staff_deleted_successfully"));
            fetchStaff();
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
                        <h4 class="card-title">{{ $t('staff') }}</h4>
                    </div>
                    <div class="header-action" v-if="hasPermission('can_add_employees')">
                        <button class="btn btn-primary" @click="openModal">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                                stroke-width="1.5" stroke="currentColor" class="size-6">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                            {{ $t('add') }}
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="staff-filters">
                        <div class="staff-filter-item" v-if="isSuperAdmin">
                            <label class="form-label mb-1">{{ $t('business') }}</label>
                            <select class="form-select" v-model="selectedBusinessFilter">
                                <option value="">{{ $t('all_businesses') }}</option>
                                <option v-for="b in businessOptions" :key="b.id" :value="b.id">{{ b.business_name }}</option>
                            </select>
                        </div>
                        <div class="staff-filter-item">
                            <label class="form-label mb-1">{{ $t('search') }}</label>
                            <input type="text" class="form-control" v-model="searchQuery" :placeholder="$t('staff_search_placeholder')" />
                        </div>
                        <div class="staff-filter-item staff-filter-sm">
                            <label class="form-label mb-1">{{ $t('branch') }}</label>
                            <select class="form-select" v-model="branchFilter">
                                <option value="">{{ $t('all_branches') }}</option>
                                <option v-for="b in filterBranchOptions" :key="b.id" :value="b.id">{{ b.name }}</option>
                            </select>
                        </div>
                        <div class="staff-filter-item staff-filter-sm">
                            <label class="form-label mb-1">{{ $t('employment_type') }}</label>
                            <select class="form-select" v-model="employmentFilter">
                                <option value="">{{ $t('all_employment_types') }}</option>
                                <option v-for="e in employmentOptions" :key="e" :value="e">{{ e }}</option>
                            </select>
                        </div>
                        <div class="staff-filter-item staff-filter-sm">
                            <label class="form-label mb-1">{{ $t('status') }}</label>
                            <select class="form-select" v-model="statusFilter">
                                <option value="">{{ $t('sa_all_statuses') }}</option>
                                <option value="active">{{ $t('sa_active') }}</option>
                                <option value="invited">{{ $t('staff_status_invited') }}</option>
                            </select>
                        </div>
                        <button v-if="activeFilterCount" type="button" class="btn btn-outline-secondary" @click="resetFilters">
                            {{ $t('reset') }} ({{ activeFilterCount }})
                        </button>
                    </div>
                    <Staff :staff="filteredStaff" :show-business="isSuperAdmin" :loading="loading" @staffData="handleStaffData"
                        @deleteStaff="handleDeleteStaff" />
                </div>
            </div>
        </div>
    </div>
    <div class="modal fade" id="staffModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">{{ modalTitle }} {{ $t('staff') }}</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close" @click="closeModal">
                        <span aria-hidden="true">×</span>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="row g-3">
                        <div class="col-md-12" v-if="isSuperAdmin">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('business') }} <span class="text-danger">*</span></label>
                                <select class="form-select" v-model="modalBusinessId" @change="onModalBusinessChange">
                                    <option value="">{{ $t('select_business') }}</option>
                                    <option v-for="b in businessOptions" :key="b.id" :value="b.id">{{ b.business_name }}</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('first_name') }}</label>
                                <input type="text" class="form-control" v-model="formData.first_name" />
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('last_name') }}</label>
                                <input type="text" class="form-control" v-model="formData.last_name" />
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('mobile_number') }}</label>
                                <IntlTelInput
                                    v-model="formData.mobile_number"
                                    :inputProps="{
                                        class: 'form-control',
                                        placeholder: $t('enter_mobile_number')
                                    }"
                                    initial-country="auto"
                                    :load-utils="() => import('intl-tel-input/utils')"
                                />
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('email') }}</label>
                                <input type="email" class="form-control" v-model="formData.email" />
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('role') }}</label>
                                <TagSelect
                                    :modelValue="formData.role_id"
                                    @update:modelValue="formData.role_id = $event"
                                    :options="rolesList"
                                    :multiple="false"
                                    label="name"
                                    value="id"
                                    :placeholder="$t('select')"
                                />
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">{{ $t('branches') }}</label>
                                <TagSelect
                                    :modelValue="formData.branch_ids"
                                    @update:modelValue="formData.branch_ids = $event"
                                    :options="modalBranchOptions"
                                    :multiple="true"
                                    label="name"
                                    value="id"
                                    :placeholder="$t('select_branch')"
                                />
                            </div>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" @click="closeModal">
                        {{ $t('cancel') }}
                    </button>
                    <button class="btn btn-primary" :disabled="loading" @click="saveStaff">
                        {{ loading ? t("saving") : t("save") }}
                    </button>
                </div>
            </div>
        </div>
    </div>

    <div class="modal fade" id="invitationModal" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">{{ $t('staff_invitation_title') }}</h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Close" @click="closeModal">
                        <span aria-hidden="true">×</span>
                    </button>
                </div>
                <div class="modal-body">
                    <p>{{ $t('staff_registered_successfully_invitation_sent') }}</p>
                    <div class="input-group mb-3">
                        <input type="text" class="form-control" :value="invitationUrl" readonly />
                        <button class="btn btn-outline-secondary" type="button" @click="copyInvitationLink">
                            {{ copied ? $t('copied') : $t('copy') }}
                        </button>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-primary" data-dismiss="modal" @click="closeModal">
                        {{ $t('close') }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.staff-filters {
    display: flex;
    align-items: flex-end;
    gap: 12px;
    flex-wrap: wrap;
    background: #fff;
    border: 1px solid #eceef3;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 16px;
}
.staff-filter-item {
    min-width: 220px;
    flex: 1 1 220px;
}
.staff-filter-sm {
    min-width: 150px;
    flex: 0 1 180px;
}
.staff-filters .form-control,
.staff-filters .form-select {
    border: 1.5px solid #E5E7EB !important;
    border-radius: 10px;
    min-height: 42px;
    font-size: 14px;
    box-shadow: none;
}
.staff-filters .form-control:focus,
.staff-filters .form-select:focus {
    border-color: #9A77BC !important;
    box-shadow: 0 0 0 3px rgba(154, 119, 188, 0.15);
    outline: none;
}
</style>
