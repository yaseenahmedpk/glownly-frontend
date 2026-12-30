<script setup>
import { useI18n } from 'vue-i18n'
import AppIcon from '../common/AppIcon.vue'
import { formatMoney } from '../../helpers/staffSelf'

/** The chosen services with their quantities. */
defineProps({
    cart: { type: Object, required: true },
    disabled: Boolean,
})
const { locale } = useI18n()
</script>

<template>
    <div class="sf-cart">
        <ul v-if="cart.items.length">
            <li v-for="item in cart.items" :key="item.serviceId">
                <div class="sf-cart-name">
                    <span>{{ item.name }}</span>
                    <small>{{ item.price ? formatMoney(item.price, locale) : $t('sv_price_not_set') }}</small>
                </div>
                <div class="sf-quantity">
                    <button type="button" :disabled="disabled"
                        :aria-label="`${$t(item.quantity > 1 ? 'sv_less' : 'sv_remove')}: ${item.name}`"
                        @click="cart.setQuantity(item.serviceId, item.quantity - 1)">
                        <AppIcon :name="item.quantity > 1 ? 'minus' : 'close'" :size="16" />
                    </button>
                    <span>{{ item.quantity }}</span>
                    <button type="button" :disabled="disabled || item.quantity >= 99" :aria-label="`${$t('sv_more')}: ${item.name}`"
                        @click="cart.setQuantity(item.serviceId, item.quantity + 1)">
                        <AppIcon name="plus" :size="16" />
                    </button>
                </div>
            </li>
        </ul>
        <p v-if="cart.saveFailed" class="sf-error" role="alert">
            {{ $t('sv_not_saved') }}
            <button type="button" class="sf-link" @click="cart.flush()">{{ $t('retry') }}</button>
        </p>
    </div>
</template>
