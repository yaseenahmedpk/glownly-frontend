<script setup>
import { onMounted, ref } from 'vue'
import AppIcon from '../common/AppIcon.vue'

defineProps({ title: { type: String, required: true }, wide: Boolean })
const emit = defineEmits(['close'])
const dialog = ref(null)

// Native dialog: the browser keeps the focus inside and closes it on Escape.
onMounted(() => dialog.value.showModal())
</script>

<template>
    <dialog ref="dialog" class="sf-dialog" :class="{ 'is-wide': wide }" :aria-label="title" @close="emit('close')">
        <header>
            <h2>{{ title }}</h2>
            <button type="button" class="rm-icon-button" :aria-label="$t('close')" @click="dialog.close()">
                <AppIcon name="close" />
            </button>
        </header>
        <slot :close="() => dialog.close()" />
    </dialog>
</template>
