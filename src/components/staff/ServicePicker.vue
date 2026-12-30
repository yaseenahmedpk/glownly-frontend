<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { formatMoney } from '../../helpers/staffSelf'

/** Chooses services from pictures, straight into the cart: a click adds one, another click takes it out. */
const props = defineProps({
    cart: { type: Object, required: true },
    disabled: Boolean,
})
const { locale } = useI18n()

// A short list is read faster than it is searched.
const SEARCH_FROM = 9
const ALL = 'all'

const query = ref('')
const category = ref(ALL)
const broken = reactive(new Set())

const categories = computed(() => [...new Map(props.cart.options
    .filter((option) => option.category)
    .map((option) => [option.categoryId, option.category]))])
const activeCategory = computed(() => (categories.value.some(([id]) => id === category.value) ? category.value : ALL))
const visible = computed(() => {
    const text = query.value.trim().toLowerCase()
    return props.cart.options.filter((option) => (activeCategory.value === ALL || option.categoryId === activeCategory.value)
        && option.name.toLowerCase().includes(text))
})
</script>

<template>
    <div class="sf-picker">
        <input v-if="cart.options.length >= SEARCH_FROM" v-model="query" type="search" class="sf-control"
            :placeholder="$t('sv_search')" :aria-label="$t('sv_search')" />
        <div v-if="categories.length > 1" class="sf-tabs" role="group" :aria-label="$t('category')">
            <button v-for="[id, name] in [[ALL, $t('activity_all')], ...categories]" :key="id" type="button"
                :aria-pressed="activeCategory === id" @click="category = id">{{ name }}</button>
        </div>
        <ul v-if="visible.length" class="sf-services">
            <li v-for="option in visible" :key="option.serviceId">
                <button type="button" :disabled="disabled" :aria-pressed="cart.quantityOf(option.serviceId) > 0"
                    @click="cart.toggle(option)">
                    <span class="sf-service-picture">
                        <img v-if="option.imageUrl && !broken.has(option.serviceId)" :src="option.imageUrl" alt=""
                            loading="lazy" @error="broken.add(option.serviceId)" />
                        <AppIcon v-else name="scissors" :size="36" />
                        <span v-if="cart.quantityOf(option.serviceId)" class="sf-service-check">
                            <template v-if="cart.quantityOf(option.serviceId) > 1">{{ cart.quantityOf(option.serviceId) }}</template>
                            <AppIcon v-else name="check" :size="18" />
                        </span>
                    </span>
                    <span class="sf-service-name">{{ option.name }}</span>
                    <strong v-if="option.price">{{ formatMoney(option.price, locale) }}</strong>
                    <small v-else>{{ $t('sv_price_not_set') }}</small>
                </button>
            </li>
        </ul>
        <p v-else class="sf-hint">{{ $t('sv_nothing_found') }}</p>
    </div>
</template>
