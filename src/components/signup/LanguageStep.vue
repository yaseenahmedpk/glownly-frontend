<script setup>
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['select'])

const languages = [
    { code: 'ms', name: 'Bahasa Melayu', hint: 'Teruskan dalam Bahasa Melayu', short: 'BM' },
    { code: 'en', name: 'English', hint: 'Continue in English', short: 'EN' },
    { code: 'zh', name: '中文', hint: '继续使用中文', short: '中' },
]
</script>

<template>
    <section>
        <!-- Both languages on purpose: nothing has been chosen yet. -->
        <h1 class="su-title" lang="ms">Pilih bahasa anda</h1>
        <p class="su-subtitle" lang="en">Choose your language</p>
        <p class="su-subtitle" lang="zh">选择您的语言</p>

        <div class="su-languages">
            <button v-for="language in languages" :key="language.code" type="button" class="su-language"
                :class="{ 'is-current': language.code === current }" :lang="language.code"
                @click="emit('select', language.code)">
                <span class="su-language-badge" aria-hidden="true">{{ language.short }}</span>
                <span class="su-language-text">
                    <strong>{{ language.name }}</strong>
                    <small>{{ language.hint }}</small>
                </span>
                <svg class="su-chevron" viewBox="0 0 20 20" aria-hidden="true">
                    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </button>
        </div>
    </section>
</template>
