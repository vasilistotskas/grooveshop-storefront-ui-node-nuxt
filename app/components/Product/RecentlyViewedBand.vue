<script lang="ts" setup>
/** The recently viewed products as the platform draws them: the rail in a band that carries the heading. */
defineProps<{ heading: string }>()
</script>

<template>
  <PageSectionBand
    :heading="heading"
    :texts="{ heading: '/heading' }"
    surface="muted"
  >
    <!-- The rail's own heading would be a second one inside the
         band's; the band already says what this is. -->
    <ProductRecentlyViewed hide-title />
  </PageSectionBand>
</template>
