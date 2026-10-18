<script setup>
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SupportChat from '../../components/dashboard/SupportChat.vue'

const { t } = useI18n()
const pageTitle = ref('')

onMounted(() => {
  pageTitle.value = t('support')
})
</script>

<template>
  <div class="support-chat-view">
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4">
      <div>
        <h4 class="mb-1 font-weight-bold">{{ $t('support') }}</h4>
        <p class="text-muted mb-0">{{ $t('conversation') }}</p>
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
