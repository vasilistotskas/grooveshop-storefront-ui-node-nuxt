<script lang="ts" setup>
/** The products suggested with a cart its store saved (`product_suggestions` on the cart). */
const asked = await useCartSuggestions()
</script>

<template>
  <LazyProductSuggestions
    v-if="asked"
    :key="asked.surface"
    band
    v-bind="asked"
  />
</template>
