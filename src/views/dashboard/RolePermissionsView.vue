<script setup>
import RolePermissions from '../../components/dashboard/RolePermissions.vue';
import StaffPage from '../../components/staff/StaffPage.vue';
import { gerRolePermissions, getRoles, storeRolePermissions } from '../../services/roleService'
import { computed, ref, onMounted, onUnmounted } from "vue";
import { RouterLink, onBeforeRouteLeave, useRoute } from "vue-router";
import Swal from "sweetalert2";
import { showErrorAlert } from '../../helpers/swal';
import { handleApiError } from '../../helpers/handleApiError';
import { hasRoleId } from '../../helpers/authHelper';
import { useI18n } from 'vue-i18n';
import { useToast } from '../../helpers/useToast';
import { useAuthStore } from '../../stores/authStore';
import { storeToRefs } from 'pinia';

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);

const rolePermissions = ref([]);
const role = ref(null);
const loading = ref(true);
const failed = ref(false);
const dirty = ref(false);
const saving = ref(false);
const route = useRoute();
const { toast } = useToast();
const { t } = useI18n();
const id = route.params.id;

// Same rule as the API: only a super admin may change public roles or other people's.
const readOnly = computed(() => !!role.value && !authStore.isSuperAdmin
    && (Number(role.value.is_public) === 1 || Number(role.value.created_by) !== Number(user.value?.id)));

const fetchRole = async () => {
    try {
        const { data } = await getRoles();
        role.value = data.roles.find((item) => Number(item.id) === Number(id)) ?? null;
    } catch {
        // Only the name is missing then; the permissions still work.
    }
}

const fetchrolePermissions = async () => {
    try {
        loading.value = true;
        failed.value = false;
        const response = await gerRolePermissions(id);
        rolePermissions.value = response.data.permissions;
    } catch {
        failed.value = true;
    } finally {
        loading.value = false;
    }
}
const saveRolePermissions = async (permissionIds) => {
    try {
        saving.value = true;
        const response = await storeRolePermissions({
            roleId: Number(id),
            permissionIds,
        });
        toast(t(response.data.message));
        updateUserPermissionsForRole(permissionIds);
        rolePermissions.value = rolePermissions.value.map((permission) => ({
            ...permission,
            status: permissionIds.includes(permission.id) ? 1 : 0,
        }));
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        saving.value = false;
    }
};

const updateUserPermissionsForRole = (permissionIds) => {
    if (!hasRoleId(id)) {
        return;
    }

    const existingPermissions = Array.isArray(authStore.allPermissions)
        ? authStore.allPermissions
        : [];
    const oldRolePermissionNames = rolePermissions.value.map(
        (permission) => permission.name
    );

    const newRolePermissionNames = rolePermissions.value
        .filter((permission) => permissionIds.includes(permission.id))
        .map((permission) => permission.name);

    const filteredPermissions = existingPermissions.filter(
        (permissionName) => !oldRolePermissionNames.includes(permissionName)
    );

    const mergedPermissions = Array.from(
        new Set([...filteredPermissions, ...newRolePermissionNames])
    );
    authStore.setPermissions(mergedPermissions);
};

const warnBeforeUnload = (event) => {
    if (dirty.value) event.preventDefault();
};

onBeforeRouteLeave(async () => {
    if (!dirty.value) return true;
    const result = await Swal.fire({
        icon: "warning",
        title: t("rp_leave_title"),
        text: t("rp_leave_text"),
        showCancelButton: true,
        confirmButtonText: t("rp_leave_confirm"),
        cancelButtonText: t("cancel"),
        confirmButtonColor: "#9A77BC",
    });
    return result.isConfirmed;
});

onMounted(() => {
    fetchRole();
    fetchrolePermissions();
    window.addEventListener("beforeunload", warnBeforeUnload);
});
onUnmounted(() => window.removeEventListener("beforeunload", warnBeforeUnload));
</script>
<template>
    <StaffPage :title="role?.name || $t('role_permissions')" :subtitle="$t('rp_subtitle')" :loading="loading"
        :failed="failed" @retry="fetchrolePermissions">
        <template #toolbar>
            <RouterLink to="/roles" class="d-inline-block mb-3">&larr; {{ $t('roles') }}</RouterLink>
        </template>
        <RolePermissions :rolePermissions="rolePermissions" :saving="saving" :readOnly="readOnly"
            @savePermissions="saveRolePermissions" @dirtyChange="dirty = $event" />
    </StaffPage>
</template>
