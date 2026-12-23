<script setup>
import LoginForm from '../components/auth/LoginForm.vue'
import { login } from '../services/authService'
import { useAuthStore } from '../stores/authStore'
import { useLanguageStore } from '../stores/languageStore'
import '../assets/css/backend.css'
import '../assets/css/custom.css'
import '../components/signup/signup.css'
import logo from '../assets/images/remaken_logo.png'
import shopImage from '../assets/images/login-bg.png'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { handleApiError } from '../helpers/handleApiError'
import router from "../router";
import { ref } from 'vue'

const { t } = useI18n()
const authStore = useAuthStore()
const languageStore = useLanguageStore()
const loading = ref(false)
const error = ref('')
const handleLogin = async (form) => {
  try {
    loading.value = true
    error.value = ''
    const response = await login(form)
    authStore.setToken(response.data.data.token)
    authStore.setUser(response.data.data.user)
    authStore.setIsSuperAdmin(response.data.data.is_super_admin === true)
    authStore.setPermissions(response.data.data.allPermissions || [])
    const businesses = response.data.data.businesses || []
    authStore.setBusinesses(businesses)
    if (businesses.length > 1) {
      authStore.setCompany(null)
      router.push("/business-selection")
    } else {
      authStore.setCompany(businesses.length === 1 ? businesses[0] : null)
      router.push("/dashboard")
    }

  } catch (err) {
    error.value = [].concat(handleApiError(err, t)).join(' ')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="su-page">
    <main class="su-main">
      <header class="su-header">
        <img :src="logo" alt="Remaken" class="su-logo" />
        <div class="su-switch" role="group" :aria-label="$t('language')">
          <button v-for="code in ['ms', 'en', 'zh']" :key="code" type="button" :aria-pressed="languageStore.locale === code"
            @click="languageStore.setLanguage(code)">
            {{ { ms: 'BM', en: 'EN', zh: '中文' }[code] }}
          </button>
        </div>
      </header>

      <div class="su-content">
        <h1 class="su-title">{{ $t('login_title') }}</h1>
        <p class="su-subtitle">{{ $t('login_subtitle') }}</p>
        <LoginForm :loading="loading" :server-error="error" @login="handleLogin" @change="error = ''" />
      </div>

      <footer class="su-footer">
        {{ $t('dont_have_an_account') }}
        <RouterLink to="/signup" class="su-link">{{ $t('sign_up') }}</RouterLink>
      </footer>
    </main>

    <aside class="su-aside" :style="{ backgroundImage: `url(${shopImage})` }">
      <div class="su-aside-text">
        <p class="su-aside-title">{{ $t('login_aside_title') }}</p>
        <p>{{ $t('login_aside_text') }}</p>
      </div>
    </aside>
  </div>
</template>
