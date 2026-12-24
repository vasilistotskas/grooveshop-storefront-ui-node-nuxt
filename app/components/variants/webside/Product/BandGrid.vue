<script lang="ts" setup>
/**
 * The products of a band in webside's own cards (`product_grid`, `resolvePart`):
 * two columns 12px apart on a phone, where the card draws itself compactly (its
 * container is narrow: `Product/Card.vue`); from `sm` up as many 260px columns as
 * fit, 24px apart: four at 1440 in the store's measure.
 */
defineProps<ProductGridPartInput>()
</script>

<template>
  <ol
    class="
      grid grid-cols-2 gap-3
      sm:grid-cols-[repeat(auto-fill,minmax(min(100%,16.25rem),1fr))] sm:gap-6
    "
  >
    <WebsideProductCard
      v-for="(product, index) in items"
      :key="product.id"
      :product="product"
      :show-add-to-cart-button="showAddToCart"
      :data-phone-hidden="phoneHidden(phoneLimit, index)"
    />
    <PageSectionProductsCategoryTile
      :categories="categories"
      v-bind="tile"
    />
  </ol>
</template>
