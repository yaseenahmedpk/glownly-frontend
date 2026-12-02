<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Modal } from 'bootstrap';
import { storeBlog, updateBlog } from '../../services/blogService';
import { handleApiError } from '../../helpers/handleApiError';
import { showErrorAlert } from '../../helpers/swal';
import { useToast } from '../../helpers/useToast';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const MAX_SECTIONS = 30;

defineProps({
    categories: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['saved']);

const { t } = useI18n();
const { toast } = useToast();

const modalElement = ref(null);
const imageInput = ref(null);
const saving = ref(false);
const blogId = ref(null);
const imageFile = ref(null);
const imagePreview = ref(null);
const removeImage = ref(false);
let modal = null;
let sectionKey = 0;

const createSection = (section = {}) => ({
    key: ++sectionKey,
    heading: section.heading || '',
    body: section.body || '',
});

// <input type="datetime-local"> works in local time while the API speaks ISO 8601.
const toLocalInput = (value) => {
    if (!value) {
        return '';
    }
    const date = new Date(value);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
};

const createForm = (blog = null) => ({
    title: blog?.title || '',
    slug: blog?.slug || '',
    category: blog?.category || '',
    excerpt: blog?.excerpt || '',
    intro: blog?.intro || '',
    sections: blog ? blog.sections.map(createSection) : [createSection()],
    cover_image_alt: blog?.cover_image_alt || '',
    status: blog?.status || 'draft',
    published_at: toLocalInput(blog?.published_at),
});

const form = ref(createForm());
const modalTitle = computed(() => t(blogId.value ? 'edit_blog' : 'add_blog'));

const releasePreview = () => {
    if (imagePreview.value?.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview.value);
    }
};

const clearFileInput = () => {
    if (imageInput.value) {
        imageInput.value.value = '';
    }
};

const open = (blog = null) => {
    releasePreview();
    clearFileInput();
    blogId.value = blog?.id || null;
    form.value = createForm(blog);
    imageFile.value = null;
    imagePreview.value = blog?.cover_image_url || null;
    removeImage.value = false;
    modal.show();
};

const close = () => {
    if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
    }
    modal.hide();
};

const onImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
        return;
    }

    const error = !ALLOWED_IMAGE_TYPES.includes(file.type)
        ? 'image_type_not_allowed'
        : file.size > MAX_IMAGE_SIZE
            ? 'image_size_exceeded'
            : null;

    if (error) {
        clearFileInput();
        showErrorAlert(t(error));
        return;
    }

    releasePreview();
    imageFile.value = file;
    imagePreview.value = URL.createObjectURL(file);
    removeImage.value = false;
};

const clearImage = () => {
    releasePreview();
    clearFileInput();
    imageFile.value = null;
    imagePreview.value = null;
    removeImage.value = true;
};

const addSection = () => form.value.sections.push(createSection());

const removeSection = (index) => form.value.sections.splice(index, 1);

const moveSection = (index, offset) => {
    const [section] = form.value.sections.splice(index, 1);
    form.value.sections.splice(index + offset, 0, section);
};

const buildPayload = () => {
    const { sections, published_at, ...fields } = form.value;
    const payload = new FormData();

    Object.entries(fields).forEach(([name, value]) => payload.append(name, value));
    payload.append('published_at', published_at ? new Date(published_at).toISOString() : '');
    sections.forEach((section, index) => {
        payload.append(`sections[${index}][heading]`, section.heading);
        payload.append(`sections[${index}][body]`, section.body);
    });

    if (imageFile.value) {
        payload.append('cover_image', imageFile.value);
    } else if (removeImage.value) {
        payload.append('remove_cover_image', 1);
    }

    return payload;
};

const save = async () => {
    if (saving.value) {
        return;
    }

    try {
        saving.value = true;
        const payload = buildPayload();
        if (blogId.value) {
            await updateBlog(blogId.value, payload);
        } else {
            await storeBlog(payload);
        }
        toast(t(blogId.value ? 'blog_updated' : 'blog_created'));
        close();
        emit('saved');
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        saving.value = false;
    }
};

onMounted(() => {
    modal = new Modal(modalElement.value, { backdrop: 'static', keyboard: false, show: false });
});

onBeforeUnmount(() => {
    releasePreview();
    modal?.hide();
    modal?.dispose();
    document.querySelectorAll('.modal-backdrop').forEach((el) => el.remove());
    document.body.classList.remove('modal-open');
});

defineExpose({ open });
</script>

<template>
    <div ref="modalElement" class="modal fade blog-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
            <form class="modal-content" @submit.prevent="save">
                <div class="modal-header">
                    <h5 class="modal-title">{{ modalTitle }}</h5>
                    <button type="button" class="close" :aria-label="$t('cancel')" @click="close">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>

                <div class="modal-body">
                    <section class="form-section">
                        <h6 class="section-title">{{ $t('basic_information') }}</h6>
                        <div class="form-group">
                            <label for="blogTitle">{{ $t('title') }} <span class="text-danger">*</span></label>
                            <input id="blogTitle" v-model.trim="form.title" type="text" class="form-control"
                                maxlength="191" required />
                        </div>
                        <div class="form-group">
                            <label for="blogSlug">{{ $t('slug') }}</label>
                            <input id="blogSlug" v-model.trim="form.slug" type="text" class="form-control"
                                maxlength="191" />
                            <small class="form-text text-muted">{{ $t('slug_hint') }}</small>
                        </div>
                        <div class="form-group">
                            <label for="blogCategory">{{ $t('category') }}</label>
                            <input id="blogCategory" v-model.trim="form.category" type="text" class="form-control"
                                maxlength="60" list="blogCategoryOptions" autocomplete="off" />
                            <datalist id="blogCategoryOptions">
                                <option v-for="category in categories" :key="category" :value="category"></option>
                            </datalist>
                            <small class="form-text text-muted">{{ $t('category_hint') }}</small>
                        </div>
                        <div class="form-group">
                            <label for="blogExcerpt">{{ $t('excerpt') }} <span class="text-danger">*</span></label>
                            <textarea id="blogExcerpt" v-model.trim="form.excerpt" class="form-control" rows="2"
                                maxlength="320" required></textarea>
                            <small class="form-text text-muted">
                                {{ $t('excerpt_hint') }} ({{ form.excerpt.length }}/320)
                            </small>
                        </div>
                        <div class="form-group mb-0">
                            <label for="blogIntro">{{ $t('introduction') }} <span class="text-danger">*</span></label>
                            <textarea id="blogIntro" v-model.trim="form.intro" class="form-control" rows="4"
                                maxlength="5000" required></textarea>
                        </div>
                    </section>

                    <section class="form-section">
                        <h6 class="section-title">{{ $t('content_sections') }}</h6>
                        <small class="form-text text-muted mb-3">{{ $t('section_content_hint') }}</small>

                        <div v-for="(section, index) in form.sections" :key="section.key" class="content-block">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <strong>{{ $t('section') }} {{ index + 1 }}</strong>
                                <div class="btn-group btn-group-sm">
                                    <button type="button" class="btn btn-outline-secondary" :disabled="index === 0"
                                        :aria-label="$t('move_up')" :title="$t('move_up')"
                                        @click="moveSection(index, -1)">&uarr;</button>
                                    <button type="button" class="btn btn-outline-secondary"
                                        :disabled="index === form.sections.length - 1" :aria-label="$t('move_down')"
                                        :title="$t('move_down')" @click="moveSection(index, 1)">&darr;</button>
                                    <button type="button" class="btn btn-outline-danger"
                                        @click="removeSection(index)">{{ $t('delete') }}</button>
                                </div>
                            </div>
                            <input v-model.trim="section.heading" type="text" class="form-control mb-2" maxlength="191"
                                :placeholder="$t('section_heading')" :aria-label="$t('section_heading')" required />
                            <textarea v-model.trim="section.body" class="form-control" rows="6" maxlength="10000"
                                :placeholder="$t('section_content')" :aria-label="$t('section_content')"
                                required></textarea>
                        </div>

                        <button type="button" class="btn btn-outline-primary btn-sm"
                            :disabled="form.sections.length >= MAX_SECTIONS" @click="addSection">
                            + {{ $t('add_section') }}
                        </button>
                    </section>

                    <section class="form-section">
                        <h6 class="section-title">{{ $t('cover_image') }}</h6>
                        <img v-if="imagePreview" :src="imagePreview" :alt="form.cover_image_alt"
                            class="cover-preview mb-3" />
                        <div class="form-group">
                            <input ref="imageInput" type="file" class="form-control-file"
                                :accept="ALLOWED_IMAGE_TYPES.join(',')" :aria-label="$t('cover_image')"
                                @change="onImageChange" />
                            <small class="form-text text-muted">{{ $t('cover_image_hint') }}</small>
                            <button v-if="imagePreview" type="button" class="btn btn-link btn-sm text-danger px-0"
                                @click="clearImage">{{ $t('remove_image') }}</button>
                        </div>
                        <div class="form-group mb-0">
                            <label for="blogImageAlt">{{ $t('cover_image_alt') }}</label>
                            <input id="blogImageAlt" v-model.trim="form.cover_image_alt" type="text"
                                class="form-control" maxlength="191" />
                        </div>
                    </section>

                    <section class="form-section mb-0">
                        <h6 class="section-title">{{ $t('publishing') }}</h6>
                        <div class="row">
                            <div class="col-md-6 form-group mb-0">
                                <label for="blogStatus">{{ $t('status') }} <span class="text-danger">*</span></label>
                                <select id="blogStatus" v-model="form.status" class="form-control">
                                    <option value="draft">{{ $t('draft') }}</option>
                                    <option value="published">{{ $t('published') }}</option>
                                </select>
                            </div>
                            <div class="col-md-6 form-group mb-0">
                                <label for="blogPublishDate">{{ $t('publish_date') }}</label>
                                <input id="blogPublishDate" v-model="form.published_at" type="datetime-local"
                                    class="form-control" />
                                <small class="form-text text-muted">{{ $t('publish_date_hint') }}</small>
                            </div>
                        </div>
                    </section>
                </div>

                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" @click="close">{{ $t('cancel') }}</button>
                    <button type="submit" class="btn btn-primary" :disabled="saving">
                        <span v-if="saving" class="spinner-border spinner-border-sm mr-1" role="status"
                            aria-hidden="true"></span>
                        {{ saving ? $t('saving') : $t('save') }}
                    </button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped>
.blog-modal .modal-content {
    border: none;
    border-radius: 16px;
    overflow: hidden;
}

.blog-modal .modal-header {
    background: linear-gradient(135deg, #9A77BC 0%, #7B5F9E 100%);
    border-bottom: none;
}

.blog-modal .modal-title,
.blog-modal .modal-header .close {
    color: #fff;
}

.blog-modal .modal-body {
    background: #F9FAFB;
}

.form-section {
    background: #fff;
    border: 1px solid #E5E7EB;
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 16px;
}

.section-title {
    font-weight: 700;
    font-size: 14px;
    text-transform: uppercase;
    color: #1A1A2E;
    margin-bottom: 14px;
}

.content-block {
    border: 1px solid #E5E7EB;
    border-radius: 10px;
    padding: 14px;
    margin-bottom: 14px;
}

.cover-preview {
    display: block;
    max-width: 320px;
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid #E5E7EB;
}
</style>
