<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import SystemNotifications from "../../components/dashboard/SystemNotifications.vue";
import { getSystemNotifications } from "../../services/systemNotificationService";
import { storeSystemNotification } from "../../services/systemNotificationService";
import { updateSystemNotification } from "../../services/systemNotificationService";
import { deleteSystemNotification } from "../../services/systemNotificationService";
import { getNotificationGroups } from "../../services/systemNotificationService";
import { handleApiError } from '../../helpers/handleApiError'
import { showErrorAlert } from '../../helpers/swal'
import Swal from 'sweetalert2'
import { useI18n } from 'vue-i18n'
import { Modal } from "bootstrap"
import { hasPermission } from "../../helpers/authHelper";
import { useRouter } from 'vue-router';

const { t, te } = useI18n();
const router = useRouter();

const loading = ref(false);
const systemNotifications = ref([]);
const modalObject = ref(null);
const LANGUAGES = [
    { code: 'en', label: 'english', required: true },
    { code: 'ms', label: 'bahasa_melayu', required: false },
    // The customer app also ships these: each user gets the push in their app
    // language, falling back to English (backend SUPPORTED_LOCALES).
    { code: 'zh', label: 'language_chinese', required: false },
    { code: 'ta', label: 'language_tamil', required: false },
    { code: 'bn', label: 'language_bangla', required: false },
];
const emptyTranslations = () => Object.fromEntries(
    LANGUAGES.map(({ code }) => [code, { title: '', message: '' }])
);
const translations = reactive(emptyTranslations());
const activeLanguage = ref('en');
const currentLanguage = computed(() => LANGUAGES.find((language) => language.code === activeLanguage.value) ?? LANGUAGES[0]);
const selectLanguage = (code) => {
    activeLanguage.value = code;
};
const isActive = ref(false);
const errors = reactive({ title: null, message: null, group: null });
const notificationGroups = ref([]);
const notificationGroupId = ref(null);

const groupLabel = (group) => {
    const key = `notification_group_${group.key}`;
    return te(key) ? t(key) : group.name;
};

const fetchNotificationGroups = async () => {
    try {
        const response = await getNotificationGroups();
        notificationGroups.value = response.data.groups || [];
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    }
};

const resetForm = (source = null) => {
    const allUsersGroup = notificationGroups.value.find((group) => group.key === 'all_users');
    notificationGroupId.value = source ? (source.notification_group_id ?? allUsersGroup?.id ?? null) : null;
    errors.group = null;

    const fresh = emptyTranslations();
    const saved = source?.translations || {};

    LANGUAGES.forEach(({ code }) => {
        translations[code].title = saved[code]?.title ?? fresh[code].title;
        translations[code].message = saved[code]?.message ?? fresh[code].message;
    });

    if (source && !saved.en) {
        translations.en.title = source.title ?? '';
        translations.en.message = source.message ?? '';
    }

    errors.title = null;
    errors.message = null;
    activeLanguage.value = 'en';
};

const hasContent = (code) => Boolean(translations[code].title?.trim() || translations[code].message?.trim());

const buildTranslationsPayload = () => {
    const payload = {};

    LANGUAGES.forEach(({ code }) => {
        if (code === 'en' || hasContent(code)) {
            payload[code] = {
                title: translations[code].title?.trim() || null,
                message: translations[code].message?.trim() || null,
            };
        }
    });

    return payload;
};
const editingSystemNotificationId = ref(null);
const modalTitle = ref(null);

const fetchSystemNotifications = async () => {
    try {
        loading.value = true;
        const response = await getSystemNotifications();
        systemNotifications.value = response.data.notifications;
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
}
onMounted(() => {
    modalTitle.value = t("add");
    fetchSystemNotifications();
    fetchNotificationGroups();
});
const openModal = () => {
    const modalEl = document.getElementById("systemNotificationModal")
    modalObject.value = new Modal(modalEl)
    editingSystemNotificationId.value = null;
    resetForm();
    isActive.value = false;
    modalTitle.value = t("add");
    modalObject.value.show()
}
const closeModal = () => {
    if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
    }
    modalObject.value.hide()
}
const saveSystemNotification = async () => {
    errors.title = translations.en.title?.trim() ? null : t('notification_english_title_required');
    errors.message = translations.en.message?.trim() ? null : t('notification_english_message_required');
    errors.group = notificationGroupId.value ? null : t('notification_group_required');

    if (errors.title || errors.message) {
        activeLanguage.value = 'en';
        return;
    }

    if (errors.group) {
        return;
    }

    try {
        loading.value = true
        const payload = {
            notification_group_id: notificationGroupId.value,
            translations: buildTranslationsPayload(),
            is_active: isActive.value ? 1 : 0,
        }

        if (editingSystemNotificationId.value) {
            await updateSystemNotification(editingSystemNotificationId.value, payload)
        } else {
            await storeSystemNotification(payload)
        }
        resetForm();
        isActive.value = false;
        editingSystemNotificationId.value = null;
        modalObject.value.hide()
        fetchSystemNotifications()
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false
    }
}
const handleSystemNotificationData = (data) => {
    const modalEl = document.getElementById("systemNotificationModal")
    modalObject.value = new Modal(modalEl)
    resetForm(data);
    isActive.value = data.is_active == 1 ? true : false;
    editingSystemNotificationId.value = data.id;
    modalTitle.value = t("edit");
    modalObject.value.show();
};
const handleDeleteSystemNotification = async (id) => {
    const result = await Swal.fire({
        title: t('are_you_sure'),
        text: t('delete_system_notification_confirm'),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: t('yes_delete'),
        cancelButtonText: t('cancel')
    });

    if (result.isConfirmed) {
        try {
            loading.value = true;
            await deleteSystemNotification(id);
            fetchSystemNotifications();
        } catch (error) {
            showErrorAlert(handleApiError(error, t));
        } finally {
            loading.value = false;
        }
    }
};
const goToNotifications = () => {
    router.push('/notifications');
};
</script>
<template>

    <div class="row">
        <div class="col-sm-12 col-lg-12">
            <div class="card">
                <div class="card-header d-flex justify-content-between">
                    <div class="header-title">
                        <h4 class="card-title">{{ $t('system_notifications') }}</h4>
                    </div>
                    <div class="header-action">
                        <button v-if="hasPermission('can_create_system_notification')" class="btn btn-primary" @click="openModal">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                                stroke-width="1.5" stroke="currentColor" class="size-6">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                            {{ $t('add') }}
                        </button>
                        <button v-if="hasPermission('can_access_notification')" class="btn btn-success ms-2" @click="goToNotifications">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" fill="none" viewBox="0 0 24 24"
                                stroke-width="1.5" stroke="currentColor" class="size-6">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
                            </svg>
                            {{ $t('notifications') }}
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <SystemNotifications :systemNotifications="systemNotifications" :loading="loading" @systemNotificationData="handleSystemNotificationData"
                        @deleteSystemNotification="handleDeleteSystemNotification" />
                </div>
            </div>
        </div>

    </div>
    <div class="modal fade" id="systemNotificationModal" tabindex="-1">
        <div class="modal-dialog">
            <div class="modal-content">

                <div class="modal-header">
                    <h5 class="modal-title">{{ modalTitle }} {{ $t('system_notification') }}</h5>

                    <button type="button" class="close" data-dismiss="modal" aria-label="Close" @click="closeModal">
                        <span aria-hidden="true">×</span>
                    </button>
                </div>

                <div class="modal-body">

                    <div class="mb-3">
                        <label class="form-label">
                            {{ $t('notification_group') }} <span class="text-danger">*</span>
                        </label>
                        <select class="form-select form-control" v-model="notificationGroupId">
                            <option :value="null" disabled>{{ $t('select_notification_group') }}</option>
                            <option v-for="group in notificationGroups" :key="group.id" :value="group.id">
                                {{ groupLabel(group) }}
                            </option>
                        </select>
                        <span class="text-danger" v-if="errors.group">
                            {{ errors.group }}
                        </span>
                    </div>

                    <label class="form-label">{{ $t('languages') }}</label>
                    <div class="notif-lang-tabs mb-3" role="tablist">
                        <button v-for="language in LANGUAGES" :key="language.code" type="button" role="tab"
                            class="notif-lang-tabs__item"
                            :class="{ 'is-active': activeLanguage === language.code }"
                            :aria-selected="activeLanguage === language.code"
                            :title="$t(language.label)"
                            @click="selectLanguage(language.code)">
                            <span class="notif-lang-tabs__dot"
                                :class="{ 'is-filled': hasContent(language.code), 'is-error': language.required && (errors.title || errors.message) }"></span>
                            <span class="notif-lang-tabs__label">{{ $t(language.label) }}</span>
                            <span v-if="language.required" class="text-danger">*</span>
                        </button>
                    </div>

                    <div :key="currentLanguage.code">
                        <div v-if="!currentLanguage.required" class="lang-hint mb-3">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24"
                                stroke-width="1.8" stroke="currentColor" class="flex-shrink-0">
                                <path stroke-linecap="round" stroke-linejoin="round"
                                    d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                            </svg>
                            <span>{{ $t('notification_translation_fallback_hint') }}</span>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">
                                {{ $t('title') }} ({{ currentLanguage.code.toUpperCase() }})
                                <span v-if="currentLanguage.required" class="text-danger">*</span>
                            </label>
                            <input type="text" class="form-control" maxlength="255"
                                v-model="translations[currentLanguage.code].title" />
                            <span class="text-danger" v-if="currentLanguage.required && errors.title">
                                {{ errors.title }}
                            </span>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">
                                {{ $t('message') }} ({{ currentLanguage.code.toUpperCase() }})
                                <span v-if="currentLanguage.required" class="text-danger">*</span>
                            </label>
                            <textarea class="form-control" rows="3"
                                v-model="translations[currentLanguage.code].message"></textarea>
                            <span class="text-danger" v-if="currentLanguage.required && errors.message">
                                {{ errors.message }}
                            </span>
                        </div>
                    </div>
                    <!-- System Notification Active Status -->
                    <div class="mb-3">
                        <div class="custom-control custom-checkbox custom-checkbox-color-check custom-control-inline">
                            <input type="checkbox" class="custom-control-input bg-primary" id="systemCustomCheck-1"
                                v-model="isActive">
                            <label class="custom-control-label" for="systemCustomCheck-1"> {{ $t('is_active') }}</label>
                        </div>
                    </div>

                </div>

                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" @click="closeModal">
                        {{ $t('cancel') }}
                    </button>

                    <button class="btn btn-primary" :disabled="loading" @click="saveSystemNotification">
                        {{ loading ? "Saving..." : $t('save') }}
                    </button>
                </div>

            </div>
        </div>
    </div>
</template>

<style scoped>
.notif-lang-tabs {
    display: flex;
    gap: 4px;
    padding: 4px;
    background: #f1f1f6;
    border-radius: 10px;
}

.notif-lang-tabs__item {
    flex: 1 1 auto;
    min-width: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 7px 8px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: #6c757d;
    font-size: 0.875rem;
    font-weight: 500;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.notif-lang-tabs__item:hover {
    color: #212529;
}

.notif-lang-tabs__item.is-active {
    background: #fff;
    color: var(--bs-primary, #7a5cc0);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.notif-lang-tabs__label {
    overflow: hidden;
    text-overflow: ellipsis;
}

.notif-lang-tabs__dot {
    flex-shrink: 0;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #c9cbd3;
}

.notif-lang-tabs__dot.is-filled {
    background: #22a06b;
}

.notif-lang-tabs__dot.is-error {
    background: #dc3545;
}

.lang-hint {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 8px;
    background: #f6f4fc;
    color: #5f6470;
    font-size: 0.8125rem;
    line-height: 1.45;
}

.lang-hint svg {
    margin-top: 1px;
    color: var(--bs-primary, #7a5cc0);
}
</style>