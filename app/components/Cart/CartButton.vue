<script lang="ts" setup>
import type { ButtonProps } from '@nuxt/ui'

/**
 * The header's cart: an icon button with the item count on it.
 *
 * The count is the accent — the colour the design keeps for buying —
 * and turns amber when a line has a stock problem, so the shopper sees
 * it before reaching the cart. It is hidden while the cart loads and
 * while it is empty: a "0" bubble says nothing a bare icon does not.
 *
 * The count is drawn on the client only. The header is part of the
 * cached anonymous render, so the server cannot know it — and a server
 * label that differs from the client's stays stale, because Vue does
 * not patch a mismatched attribute while hydrating.
 *
 * Once the page is running it opens the cart drawer; until then (the
 * server render, a page still hydrating) it is a plain link to the cart.
 *
 * The count sits on the bag's top-right corner: it is anchored to the
 * icon, not to the 44px button around it, where an inset chip covered
 * half the bag on a phone (owner review, 2026-10-16).
 */
const cartStore = useCartStore()
const { getCartTotalItems, hasStockIssues, pending } = storeToRefs(cartStore)
const { t } = useStoreI18n('components/Cart/CartButton')
const localePath = useLocalePath()
const drawer = useCartDrawer()

const count = computed(() => Number(getCartTotalItems.value) || 0)

// Capped at "99+" so a runaway count (a big saved cart, a synced
// multi-session cart) neither overflows the chip nor distorts the
// button's tap target.
const displayCount = computed<string | number>(() =>
  count.value > 99 ? '99+' : count.value,
)

const label = computed(() =>
  count.value ? t('cart_with_items', { count: count.value }, count.value) : t('cart'),
)

const CART_ICON = 'i-lucide-shopping-bag'

const button: ButtonProps = {
  color: 'neutral',
  variant: 'ghost',
  square: true,
  class: 'max-sm:min-h-11 max-sm:min-w-11',
}
</script>

<template>
  <ClientOnly>
    <UButton
      v-bind="button"
      :aria-label="label"
      aria-haspopup="dialog"
      @click="(event: MouseEvent) => drawer.show(event.currentTarget)"
    >
      <template #leading>
        <UChip
          size="3xl"
          :color="hasStockIssues ? 'warning' : 'secondary'"
          :show="!pending && count > 0"
          :text="displayCount"
        >
          <UIcon
            :name="CART_ICON"
            class="size-5"
          />
        </UChip>
      </template>
    </UButton>

    <template #fallback>
      <UButton
        v-bind="button"
        :icon="CART_ICON"
        :to="localePath('cart')"
        :aria-label="t('cart')"
      />
    </template>
  </ClientOnly>
</template>

<i18n lang="yaml">
el:
  cart: Καλάθι
  cart_with_items: 'Καλάθι, {count} προϊόν | Καλάθι, {count} προϊόντα'
en:
  cart: Cart
  cart_with_items: 'Cart, {count} item | Cart, {count} items'
</i18n>
