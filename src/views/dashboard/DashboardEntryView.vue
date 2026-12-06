<script setup>
import { defineAsyncComponent } from "vue";
import { useAuthStore } from "../../stores/authStore";

const authStore = useAuthStore();
const Admin = defineAsyncComponent(() => import("../../components/dashboard/Admin.vue"));
const HomeView = defineAsyncComponent(() => import("./HomeView.vue"));
</script>

<template>
  <Admin v-if="authStore.isSuperAdmin" />
  <HomeView v-else />
</template>
