<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import IntlTelInput from "intl-tel-input/vue";
import "intl-tel-input/styles";
import { validateReferral, registerCustomerByReferral, verifyOtp } from '../services/referralService'
import { showErrorAlert } from '../helpers/swal'
import { handleApiError } from '../helpers/handleApiError'
import backgroundImage from '../assets/images/login-bg.png'

const { t } = useI18n()
const route = useRoute()

const token = ref('')
const loading = ref(false)
const referralValidated = ref(false)
const registrationSuccess = ref(false)
const otpVerified = ref(false)

const firstName = ref('')
const lastName = ref('')
const mobileNumber = ref('')
const mobileNumberRef = ref(null)
const phoneError = ref('')
const errorCode = ref(null)
const password = ref('')
const passwordConfirmation = ref('')
const registerLoading = ref(false)
const showPassword = ref(false)
const showPasswordConfirmation = ref(false)
const passwordValue = ref('')

const candidateNumbers = ref([])
const selectedCode = ref('')
const otpLoading = ref(false)

const passwordStrength = computed(() => {
    const val = passwordValue.value
    if (!val) return { label: '', score: 0 }
    let score = 0
    if (val.length >= 8) score++
    if (/[A-Z]/.test(val)) score++
    if (/[a-z]/.test(val)) score++
    if (/[0-9]/.test(val)) score++
    if (/[^A-Za-z0-9]/.test(val)) score++
    if (score <= 2) return { label: 'Weak', color: 'danger', score }
    if (score === 3 || score === 4) return { label: 'Medium', color: 'warning', score }
    return { label: 'Strong', color: 'success', score }
})

const geoIpLookup = (success, failure) => {
  fetch("https://ipapi.co/json")
    .then(res => res.json())
    .then(data => success(data.country_code))
    .catch(() => failure())
}

const changeErrorCode = (code) => {
  errorCode.value = code
}

const normalizeToE164 = () => {
    const refValue = mobileNumberRef.value
    const instance = refValue?.instance
    if (!instance) return ''

    const countryData = instance.getSelectedCountryData()
    const countryCode = countryData?.dialCode || ''
    if (!countryCode) return ''

    const inputEl = refValue?.input || instance?.telInputEl
    if (!inputEl) return ''

    let raw = inputEl.value || ''
    if (raw.startsWith('+')) {
      const digits = raw.replace(/[^0-9]/g, '')
      return '+' + digits
    }

    raw = raw.replace(/[^0-9]/g, '')
    if (!raw) return ''

    let national = raw
    if (national.startsWith('0')) {
        national = national.slice(1)
    }
    if (!national) return ''

    return `+${countryCode}${national}`
}

onMounted(async () => {
  token.value = route.params.token
  if (token.value) {
    await validateReferralToken()
  }
})

const validateReferralToken = async () => {
  try {
    loading.value = true
    await validateReferral(token.value)
    referralValidated.value = true
  } catch (error) {
    showErrorAlert(handleApiError(error, t))
  } finally {
    loading.value = false
  }
}

const handleRegistration = async () => {
    const e164Number = normalizeToE164()

    if (!e164Number) {
        phoneError.value = t('please_provide_valid_whatsapp_number')
        return
    }

    if (!firstName.value.trim()) {
        showErrorAlert([t('please_enter_first_name')])
        return
    }

    if (!lastName.value.trim()) {
        showErrorAlert([t('please_enter_last_name')])
        return
    }

    if (password.value !== passwordConfirmation.value) {
        showErrorAlert([t('passwords_do_not_match')])
        return
    }

    try {
        registerLoading.value = true
        const response = await registerCustomerByReferral({
            first_name: firstName.value,
            last_name: lastName.value,
            mobile_number: e164Number,
            password: password.value,
            password_confirmation: passwordConfirmation.value,
            referral_code: token.value
        })
        registrationSuccess.value = true
        candidateNumbers.value = response.data?.otp_choices || [
            e164Number,
            `+${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
            `+${Math.floor(Math.random() * 9000000000 + 1000000000)}`
        ]
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    } finally {
        registerLoading.value = false
    }
}

const handleSelectNumber = (number) => {
    selectedCode.value = number
}

const handleVerify = async () => {
    if (!selectedCode.value) {
        showErrorAlert([t('please_select_received_number')])
        return
    }

    try {
        otpLoading.value = true
        await verifyOtp({
            mobile_number: mobileNumber.value,
            code: selectedCode.value
        })
        otpVerified.value = true
    } catch (error) {
        showErrorAlert(handleApiError(error, t))
    } finally {
        otpLoading.value = false
    }
}
</script>

<template>
  <div class="login-wrapper">
    <div class="row g-0 min-vh-100">
      <div class="col-md-6 d-flex align-items-center justify-content-center bg-white">
        <div class="login-box w-100 px-4">
          <div class="text-center mb-4">
            <h3 class="mt-3">{{ $t(registrationSuccess ? 'whatsapp_verification_title' : 'referral_registration_title') }}</h3>
            <p v-if="loading" class="text-muted">{{ $t('verifying_referral') }}</p>
            <p v-else-if="otpVerified" class="text-muted">{{ $t('download_apps_title') }}</p>
            <p v-else-if="registrationSuccess" class="text-muted">{{ $t('select_received_number') }}</p>
            <p v-else-if="referralValidated" class="text-muted">{{ $t('complete_registration') }}</p>
            <p v-else class="text-muted">{{ $t('referral_invalid') }}</p>
          </div>

          <div v-if="loading" class="text-center py-5">
            <div class="spinner-border text-primary" role="status">
              <span class="sr-only">Loading...</span>
            </div>
          </div>

          <form v-else-if="referralValidated && !registrationSuccess" @submit.prevent="handleRegistration">
            <div class="form-group mb-3">
              <label class="text-secondary">{{ $t('first_name') }}</label>
              <input
                v-model="firstName"
                type="text"
                class="form-control"
                :placeholder="$t('enter_first_name')"
                required
              />
            </div>
            <div class="form-group mb-3">
              <label class="text-secondary">{{ $t('last_name') }}</label>
              <input
                v-model="lastName"
                type="text"
                class="form-control"
                :placeholder="$t('enter_last_name')"
                required
              />
            </div>
            <div class="form-group mb-3">
              <label class="text-secondary">{{ $t('mobile_number') }} <small class="text-muted">(ex: 11xxxxxxx)</small></label>
              <IntlTelInput
                v-model="mobileNumber"
                ref="mobileNumberRef"
                :inputProps="{
                  class: 'form-control',
                  placeholder: $t('enter_mobile_number')
                }"
                initial-country="auto"
                :geo-ip-lookup="geoIpLookup"
                :load-utils="() => import('intl-tel-input/utils')"
                @changeErrorCode="changeErrorCode"
              />
              <div v-if="phoneError" class="text-danger mt-1">
                {{ phoneError }}
              </div>
            </div>
            <div class="form-group mb-3">
              <label class="text-secondary">{{ $t('password') }}</label>
              <div class="position-relative">
                <input
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  class="form-control"
                  :placeholder="$t('enter_password')"
                  required
                  @input="(e) => passwordValue = e.target.value"
                >
                <button type="button" class="btn btn-link position-absolute" style="right: 10px; top: 50%; transform: translateY(-50%); z-index: 10; padding: 0;" @click="showPassword = !showPassword">
                  <svg v-if="!showPassword" xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  </svg>
                </button>
              </div>
              <div v-if="passwordValue" class="mt-2">
                <div class="progress" style="height: 5px;">
                  <div class="progress-bar" :class="`bg-${passwordStrength.color}`" role="progressbar" :style="{ width: (passwordStrength.score * 20) + '%' }"></div>
                </div>
                <small :class="`text-${passwordStrength.color}`">
                  {{ passwordStrength.label }} password
                </small>
              </div>
            </div>
            <div class="form-group mb-4">
              <label class="text-secondary">{{ $t('confirm_password') }}</label>
              <div class="position-relative">
                <input
                  v-model="passwordConfirmation"
                  :type="showPasswordConfirmation ? 'text' : 'password'"
                  class="form-control"
                  :placeholder="$t('enter_confirm_password')"
                  required
                >
                <button type="button" class="btn btn-link position-absolute" style="right: 10px; top: 50%; transform: translateY(-50%); z-index: 10; padding: 0;" @click="showPasswordConfirmation = !showPasswordConfirmation">
                  <svg v-if="!showPasswordConfirmation" xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  </svg>
                </button>
              </div>
            </div>
            <button
              type="submit"
              class="btn btn-primary w-100 d-flex justify-content-center align-items-center"
              :disabled="registerLoading"
            >
              <span v-if="registerLoading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              <span>{{ registerLoading ? $t('registering') : $t('sign_up') }}</span>
            </button>
          </form>

          <div v-else-if="registrationSuccess && !otpVerified">
            <p class="text-center mb-2">{{ $t('select_received_number') }}</p>
            <div class="row g-2 mb-3">
              <div v-for="(number, index) in candidateNumbers" :key="index" class="col-4">
                  <button
                    type="button"
                    class="btn w-100 d-flex align-items-center justify-content-center gap-2"
                    :class="selectedCode === number ? 'btn-primary' : 'btn-outline-primary'"
                    @click="handleSelectNumber(number)"
                  >
                    <span>{{ number }}</span>
                    <svg v-if="selectedCode === number" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                  </button>
              </div>
            </div>
            <button
              type="button"
              class="btn btn-primary w-100 d-flex justify-content-center align-items-center"
              :disabled="otpLoading"
              @click="handleVerify"
            >
              <span v-if="otpLoading" class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
              <span>{{ otpLoading ? $t('verifying') : $t('verify_number') }}</span>
            </button>
          </div>

          <div v-else-if="otpVerified" class="text-center">
            <p class="mb-4">{{ $t('download_apps_message') }}</p>
            <div class="d-flex gap-2 justify-content-center">
              <a href="#" class="btn btn-outline-primary">
                <i class="fab fa-apple me-2"></i> App Store
              </a>
              <a href="#" class="btn btn-outline-primary">
                <i class="fab fa-google-play me-2"></i> Google Play
              </a>
            </div>
          </div>

          <div v-else class="text-center">
            <button class="btn btn-primary" @click="$router.push('/login')">
              {{ $t('goto_login') }}
            </button>
          </div>
        </div>
      </div>
      <div class="col-md-6 login-bg right-fixed" :style="{ backgroundImage: `url(${backgroundImage})` }"></div>
    </div>
  </div>
</template>

<style scoped>
.login-wrapper {
  min-height: 100vh;
}
.login-box {
  max-width: 400px;
  width: 100%;
}
</style>
