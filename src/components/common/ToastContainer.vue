<script setup>
import { storeToRefs } from "pinia";
import { useToastStore } from "../../stores/toastStore";

const toastStore = useToastStore();
const { toasts } = storeToRefs(toastStore);
</script>

<template>
    <div class="toast-wrapper">
        <div v-for="toast in toasts" :key="toast.id" :class="`toast-item toast-${toast.type}`">

            <!-- ICON -->

            <svg v-if="toast.type === 'success'" width="26" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>

            <svg v-else-if="toast.type === 'error'" width="26" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>


            <svg v-else-if="toast.type === 'warning'" width="26" xmlns="http://www.w3.org/2000/svg" fill="none"
                viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>


            <!-- MESSAGE -->
            {{ toast.message }}
        </div>
    </div>
</template>

<style scoped>
.toast-wrapper {
    position: fixed;
    top: 100px;
    right: 20px;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.toast-item {
    padding: 16px 20px;
    border-radius: 10px;
    color: #fff;
    min-width: 280px;
    max-width: min(420px, calc(100vw - 40px));
    font-size: 16px;
    overflow-wrap: anywhere;
    line-height: 1.4;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
    animation: fadeIn 0.2s ease;
}

.toast-success {
    background: #28a745;
}

.toast-error {
    background: #dc3545;
}

.toast-warning {
    background: #ffc107;
    color: #000;
}

@keyframes fadeIn {
    from {
        opacity: 0;
        transform: translateY(-10px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}
</style>