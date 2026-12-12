<script setup>
import { defineAsyncComponent } from "vue";
import { useAuthStore } from "../../stores/authStore";

const authStore = useAuthStore();
const Admin = defineAsyncComponent(() => import("../../components/dashboard/Admin.vue"));
const SetupChecklist = defineAsyncComponent(() => import("../../components/dashboard/SetupChecklist.vue"));
const HomeView = defineAsyncComponent(() => import("./HomeView.vue"));
</script>

<template>
  <Admin v-if="authStore.isSuperAdmin" />
  <template v-else>
    <SetupChecklist />
    <HomeView />
  </template>
</template>
