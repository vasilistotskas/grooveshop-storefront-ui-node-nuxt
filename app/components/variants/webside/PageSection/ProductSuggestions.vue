<script lang="ts" setup>
/**
 * webside's strip of products suggested beside the one the page is of.
 * A product that cannot be bought has its replacements in the buy box instead
 * (`Storefront/ProductDetail`).
 */
const suggestionsEnabled = useStoreFeature('productSuggestions')
const { product, productStock } = useProductPage()
</script>

<template>
  <WebsideProductBand v-if="product && suggestionsEnabled && productStock > 0">
    <WebsideProductSuggestionStrip
      surface="pdp"
      :seed-id="product.id"
      class="mt-10"
    />
  </WebsideProductBand>
</template>
