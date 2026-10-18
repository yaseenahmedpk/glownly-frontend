<script setup>
import SupportChat from '../../components/dashboard/SupportChat.vue'
</script>

<template>
  <div class="support-chat-view">
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4">
      <div>
        <h3 class="page-title">{{ $t('support') }}</h3>
        <p class="text-muted mb-0" style="font-size: 14px;">{{ $t('manage_support_conversations') }}</p>
      </div>
    </div>

    <SupportChat />
  </div>
</template>

<style scoped>
.support-chat-view {
  padding: 20px 0;
}
</style>
