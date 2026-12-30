<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps({
    branches: { type: Array, default: () => [] },
})

const noticeKey = ({ listing }) => {
    if (listing?.status === 'changes_requested') return 'listing_changes_requested'
    return listing?.status === 'paused' && listing.paused_by === 'remaken' ? 'listing_paused' : null
}
const notices = computed(() => props.branches
    .map((branch) => ({ id: branch.id, name: branch.name, key: noticeKey(branch) }))
    .filter((notice) => notice.key))
</script>

<template>
    <ul v-if="notices.length" class="ln-list" role="status">
        <li v-for="notice in notices" :key="notice.id">
            <AppIcon name="bell" :size="20" />
            <span>
                <strong>{{ $t(`notice_${notice.key}`) }}</strong>
                <span>{{ $t(`notice_${notice.key}_dashboard`, { branch: notice.name }) }}</span>
            </span>
            <RouterLink :to="{ name: 'BranchListing', params: { id: notice.id } }" class="btn btn-sm btn-primary">
                {{ $t(notice.key === 'listing_paused' ? 'notice_open_listing' : 'notice_see_changes') }}
            </RouterLink>
        </li>
    </ul>
</template>

<style scoped>
.ln-list {
    display: grid;
    gap: 10px;
    margin: 0 0 20px;
    padding: 0;
    list-style: none;
}

.ln-list li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
    padding: 14px 18px;
    border: 1px solid #f0dca6;
    border-radius: 12px;
    background: #fff9ea;
    color: #221b2b;
}

.ln-list li > svg {
    flex: none;
    color: #8f6808;
}

.ln-list li > span {
    flex: 1 1 220px;
    min-width: 0;
    overflow-wrap: anywhere;
}

.ln-list strong {
    display: block;
}
</style>
