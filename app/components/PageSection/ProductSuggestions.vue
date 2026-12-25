<script lang="ts" setup>
/**
 * The products suggested beside the one the page is of (`product_suggestions`):
 * related ones, or for a product that cannot be bought its replacements; the
 * engine's own slot decides which. Nothing while the store has them off.
 */
const suggestionsEnabled = useStoreFeature('productSuggestions')
const { product, productStock } = useProductPage()
</script>

<template>
  <LazyProductSuggestions
    v-if="product && suggestionsEnabled"
    band
    :surface="productStock === 0 ? 'out_of_stock' : 'pdp'"
    :seed-id="product.id"
    hydrate-on-visible
  />
</template>
