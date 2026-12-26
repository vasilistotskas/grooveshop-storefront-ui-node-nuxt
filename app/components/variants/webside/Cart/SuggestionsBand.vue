<script lang="ts" setup>
/** webside's strip of the products suggested with a cart its store saved (`product_suggestions` on the cart), in the cart's measure. */
const asked = await useCartSuggestions()
</script>

<template>
  <WebsidePageWrapper
    v-if="asked"
    class="max-w-6xl"
  >
    <LazyWebsideProductSuggestions
      :key="asked.surface"
      v-bind="asked"
    />
  </WebsidePageWrapper>
</template>
