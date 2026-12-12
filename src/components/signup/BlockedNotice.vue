<script setup>
defineProps({
    message: { type: String, required: true },
    canSignIn: Boolean,
})
const emit = defineEmits(['change-number'])
</script>

<template>
    <section>
        <h1 class="su-title">{{ canSignIn ? $t('signup_registered_title') : $t('signup_blocked_title') }}</h1>
        <p class="su-subtitle" role="alert">{{ message }}</p>
        <RouterLink v-if="canSignIn" to="/login" class="su-button">{{ $t('sign_in') }}</RouterLink>
        <button type="button" class="su-button is-secondary" @click="emit('change-number')">
            {{ $t('signup_use_another_number') }}
        </button>
    </section>
</template>
