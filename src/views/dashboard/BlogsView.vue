<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Swal from 'sweetalert2';
import Blogs from '../../components/dashboard/Blogs.vue';
import BlogFormModal from '../../components/dashboard/BlogFormModal.vue';
import { deleteBlog, getBlog, getBlogs, updateBlogStatus } from '../../services/blogService';
import { hasPermission } from '../../helpers/authHelper';
import { handleApiError } from '../../helpers/handleApiError';
import { showErrorAlert } from '../../helpers/swal';
import { useToast } from '../../helpers/useToast';

const { t } = useI18n();
const { toast } = useToast();

const blogs = ref([]);
const loading = ref(false);
const formModal = ref(null);

const categories = computed(() =>
    [...new Set(blogs.value.map((blog) => blog.category).filter(Boolean))].sort()
);

const runWithLoading = async (action) => {
    try {
        loading.value = true;
        await action();
    } catch (error) {
        showErrorAlert(handleApiError(error, t));
    } finally {
        loading.value = false;
    }
};

const loadBlogs = async () => {
    const response = await getBlogs();
    blogs.value = response.data.data;
};

const fetchBlogs = () => runWithLoading(loadBlogs);

const editBlog = (blog) => runWithLoading(async () => {
    const response = await getBlog(blog.id);
    formModal.value.open(response.data.data);
});

const confirmAction = async (text, confirmButtonText) => {
    const result = await Swal.fire({
        title: t('are_you_sure'),
        text,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText,
        cancelButtonText: t('cancel'),
    });
    return result.isConfirmed;
};

const removeBlog = async (blog) => {
    if (!(await confirmAction(`${t('delete_blog_confirm')} "${blog.title}"`, t('yes_delete')))) {
        return;
    }

    await runWithLoading(async () => {
        await deleteBlog(blog.id);
        toast(t('blog_deleted'));
        await loadBlogs();
    });
};

const toggleStatus = async (blog) => {
    const status = blog.status === 'published' ? 'draft' : 'published';
    const question = t(status === 'published' ? 'publish_blog_confirm' : 'unpublish_blog_confirm');

    if (!(await confirmAction(`${question} "${blog.title}"`, t('yes')))) {
        return;
    }

    await runWithLoading(async () => {
        await updateBlogStatus(blog.id, status);
        toast(t('blog_status_updated'));
        await loadBlogs();
    });
};

onMounted(fetchBlogs);
</script>

<template>
    <div class="blogs-view">
        <div class="row align-items-center mb-4">
            <div class="col-md-6">
                <h3 class="page-title">{{ $t('blogs') }}</h3>
            </div>
            <div v-if="hasPermission('can_add_blog')" class="col-md-6 d-flex justify-content-end">
                <button type="button" class="btn btn-primary" @click="formModal.open()">
                    + {{ $t('add_blog') }}
                </button>
            </div>
            <div class="col-12 mt-3">
                <Blogs :blogs="blogs" :loading="loading" @edit="editBlog" @delete="removeBlog"
                    @toggle-status="toggleStatus" />
            </div>
        </div>

        <BlogFormModal ref="formModal" :categories="categories" @saved="fetchBlogs" />
    </div>
</template>

<style scoped>
.page-title {
    color: #1A1A2E;
    font-weight: 700;
    font-size: 26px;
    margin: 0;
}
</style>
