<script lang="ts" setup>
/**
 * One offer in the product page's offer card: how it is claimed, what
 * it is called, what it gives and on what terms.
 *
 * A row, not a card: the panel sits under the buy button, so each offer
 * gets one scannable line. A coupon leads with its code, which is what
 * the shopper carries to checkout; an automatic promotion leads with its
 * name, since there is nothing to type. What else a row may say is one rule
 * for every design (`usePromotionOffer`'s `onProduct`).
 */
const props = defineProps<{
  offer: ProductPromotion
  clipboardSupported: boolean
}>()

const emit = defineEmits<{ copy: [code: string] }>()

const { t } = useStoreI18n('components/Product/OfferRow')
const { onProduct, expiry } = usePromotionOffer()

const says = computed(() => onProduct(props.offer))
/** A coupon leads with its code, any other with its name, or with what it is where the name may not be said. */
const title = computed(() => props.offer.code ?? says.value.name ?? t('in_cart'))
const detail = computed(() => [
  props.offer.code && says.value.name,
  // A code's own row says what it gives once it says the price with it.
  (!props.offer.code || props.offer.price !== null) && says.value.claim,
  says.value.outdone,
  ...says.value.conditions,
  expiry(props.offer.endsAt),
].filter(Boolean).join(' · '))
</script>

<template>
  <li
    class="
      flex gap-3 border-t border-default py-3
      first:border-t-0
    "
    :class="offer.price === null ? 'items-center' : 'items-start'"
  >
    <UBadge
      v-if="offer.code"
      :label="t('code')"
      color="neutral"
      class="shrink-0 bg-volt text-on-volt"
    />
    <UBadge
      v-else
      :label="t('automatic')"
      color="success"
      variant="soft"
      class="shrink-0"
    />

    <div class="flex min-w-0 flex-1 flex-col">
      <code
        v-if="offer.code"
        class="font-mono text-[0.8125rem] font-bold text-highlighted"
      >{{ title }}</code>
      <span
        v-else
        class="text-[0.8125rem] font-bold text-highlighted"
      >{{ title }}</span>
      <span
        v-if="detail"
        class="text-[0.8125rem] text-muted"
      >{{ detail }}</span>
      <ProductOfferPrice
        v-if="offer.price !== null"
        :offer="offer"
        :price="offer.price"
        class="font-mono text-base tabular-nums"
      />
    </div>

    <!-- ClientOnly, not just the `v-if`: `isSupported` is FALSE during
         SSR and true the moment the client evaluates it, so the button
         appeared out of nowhere during hydration and Vue reported a
         mismatch on every page carrying a coupon code. A capability
         the server cannot know is exactly what ClientOnly is for. -->
    <ClientOnly v-if="offer.code">
      <UButton
        v-if="clipboardSupported"
        color="neutral"
        variant="ghost"
        size="sm"
        square
        icon="i-lucide-copy"
        :aria-label="t('copy', { code: offer.code })"
        @click="emit('copy', offer.code)"
      />
    </ClientOnly>
  </li>
</template>

<i18n lang="yaml">
el:
  code: Κωδικός
  automatic: Αυτόματα
  copy: Αντιγραφή του {code}
  in_cart: Προσφορά στο καλάθι
en:
  code: Code
  automatic: Auto
  copy: Copy {code}
  in_cart: Offer in the cart
</i18n>
