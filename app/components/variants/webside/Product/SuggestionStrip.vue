<script lang="ts" setup>
/**
 * webside's strip of suggested products. SSR-rendered from a Nitro-cached
 * payload, hydrated on scroll so the impression is reported only when the
 * strip is actually seen.
 */
defineProps<{ surface: 'pdp' | 'out_of_stock', seedId: number }>()
</script>

<template>
  <LazyWebsideProductSuggestions
    :surface="surface"
    :seed-id="seedId"
    hydrate-on-visible
  />
</template>
