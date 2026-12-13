<script setup>
import { defineAsyncComponent } from "vue";
import { useAuthStore } from "../../stores/authStore";
import { usesStaffDashboard } from "../../helpers/staffSelf";

const authStore = useAuthStore();
const Admin = defineAsyncComponent(() => import("../../components/dashboard/Admin.vue"));
const StaffHome = defineAsyncComponent(() => import("../../components/staff/StaffHome.vue"));
const SetupChecklist = defineAsyncComponent(() => import("../../components/dashboard/SetupChecklist.vue"));
const HomeView = defineAsyncComponent(() => import("./HomeView.vue"));
</script>

<template>
  <Admin v-if="authStore.isSuperAdmin" />
  <StaffHome v-else-if="usesStaffDashboard()" />
  <template v-else>
    <SetupChecklist />
    <HomeView />
  </template>
</template>
