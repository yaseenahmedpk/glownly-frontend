<script setup>
import '../assets/css/backend-plugin.min.css';
import '../assets/css/backend.css';
import '../assets/css/custom.css';
import '../assets/css/shell.css';
import '../assets/css/tables.css';
import 'popper.js'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import Sidebar from '../components/Sidebar.vue';
import Topbar from '../components/Topbar.vue';
import Footer from '../components/Footer.vue';
import { useUiStore } from '../stores/ui'
import ToastContainer from '../components/common/ToastContainer.vue';
import DesktopNotifications from '../components/common/DesktopNotifications.vue';

const ui = useUiStore()
</script>

<template>
    <div class="rm-shell" :class="{ 'is-toggled': ui.sidebarOpen }">
        <DesktopNotifications />
        <Sidebar />
        <div class="rm-backdrop" @click="ui.closeSidebar()"></div>

        <div class="rm-main">
            <Topbar />

            <main class="content-page">
                <div class="container-fluid">
                    <router-view />
                    <ToastContainer />
                </div>
            </main>

            <Footer />
        </div>
    </div>
</template>
