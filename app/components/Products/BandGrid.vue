<script lang="ts" setup>
/** The products of a band as the platform's grid: two columns on a phone, four on a desk, closed by the categories' tile when the band lists them. */
defineProps<ProductGridPartInput>()
</script>

<template>
  <UPageGrid
    as="ul"
    class="
      grid-cols-2 gap-3.5
      lg:grid-cols-4 lg:gap-6
    "
  >
    <ProductCard
      v-for="(product, index) in items"
      :key="product.id"
      :product="product"
      :show-add-to-cart-button="showAddToCart"
      :data-phone-hidden="phoneHidden(phoneLimit, index)"
    />
    <PageSectionProductsCategoryTile
      v-if="categories.length"
      :categories="categories"
      v-bind="tile"
    />
  </UPageGrid>
</template>
