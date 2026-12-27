<script lang="ts" setup>
/**
 * What one piece of the product costs with an offer, on the offer's row of the
 * product's page. An offer that asks for nothing more is a price reduction, so
 * the lowest price of the 30 days before it began stands beside its price (EU
 * Omnibus rule), and the price of a kilogram, a litre and so on beside both.
 * Django works all of them out: where it gives no earlier price, none may be
 * announced and the price stands alone.
 *
 * One component for every design: `attrs` give the price its size.
 */
defineOptions({ inheritAttrs: false })

defineProps<{
  offer: ProductPromotion
  /** The offer's own `price`, where it has one. */
  price: number
}>()

const { t, n } = useStoreI18n('components/Product/OfferPrice')
</script>

<template>
  <div class="space-y-0.5 pt-1">
    <p class="text-xs text-muted">
      {{ t('label') }}
    </p>
    <div class="flex flex-wrap items-baseline gap-x-2">
      <strong
        v-bind="$attrs"
        class="font-bold text-highlighted"
      >{{ n(price, 'currency') }}</strong>
      <ProductPriorPrice
        v-if="offer.priorPrice !== null"
        :price="offer.priorPrice"
        class="text-sm text-muted"
      />
    </div>
    <ProductPricePerUnit
      v-if="offer.pricePerUnit"
      v-bind="$attrs"
      :amount="offer.pricePerUnit.amount"
      :prior-amount="offer.pricePerUnit.priorAmount ?? undefined"
      :per="offer.pricePerUnit.per"
      prior-class="text-sm text-muted"
      class="text-highlighted"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  label: Ένα τεμάχιο με την προσφορά
en:
  label: One item with this offer
</i18n>
