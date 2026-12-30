<script setup>
import { useI18n } from 'vue-i18n'
import ServiceCart from './ServiceCart.vue'
import ServicePicker from './ServicePicker.vue'
import StaffDialog from './StaffDialog.vue'
import { formatMoney } from '../../helpers/staffSelf'

/** The services part of a bill. Without services, or when they fail to load, the amount is typed instead. */
defineProps({
    cart: { type: Object, required: true },
    disabled: Boolean,
})
const picking = defineModel('picking', { type: Boolean, default: false })
const { locale } = useI18n()
</script>

<template>
    <section class="sf-bill-services">
        <h3>{{ $t('services') }}</h3>
        <p v-if="cart.status === 'loading'" class="sf-sub" role="status">{{ $t('loading') }}</p>
        <template v-else>
            <ServiceCart v-if="cart.items.length" :cart="cart" :disabled="disabled" />
            <p v-if="cart.status === 'failed'" class="sf-sub">
                {{ $t('sv_load_failed') }}
                <button type="button" class="sf-link" @click="cart.retry()">{{ $t('retry') }}</button>
            </p>
            <p v-else-if="!cart.options.length && !cart.items.length" class="sf-sub">{{ $t('sv_none_for_branch') }}</p>
            <p v-else-if="!cart.items.length" class="sf-sub">{{ $t('sv_section_hint') }}</p>
            <p v-else-if="cart.hasUnpriced" class="sf-sub">{{ $t('sv_unpriced_hint') }}</p>
            <button v-if="cart.options.length" type="button" class="btn btn-outline-primary" :disabled="disabled"
                @click="picking = true">{{ $t(cart.items.length ? 'sv_change' : 'sv_select') }}</button>
        </template>

        <!-- Outside the form and dialog it is opened from. -->
        <Teleport to="body">
            <StaffDialog v-if="picking" v-slot="{ close }" wide :title="$t('sv_select')" @close="picking = false">
                <ServicePicker :cart="cart" />
                <div class="sf-picker-bar">
                    <span>{{ $t('sv_chosen', { count: cart.count }) }}</span>
                    <strong>{{ formatMoney(cart.total, locale) }}</strong>
                    <button type="button" class="btn btn-primary" :disabled="!cart.items.length" @click="close">
                        {{ $t('sv_add_to_bill') }}
                    </button>
                </div>
            </StaffDialog>
        </Teleport>
    </section>
</template>
