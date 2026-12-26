<script lang="ts" setup>
/** webside's header, with what a store may leave out of it or choose for it (`header_menu`). */
defineProps<{ hideFavourites?: boolean, scrollsAway?: boolean }>()

// A setting of the group this design does not draw is no attribute of its markup.
defineOptions({ inheritAttrs: false })
</script>

<template>
  <!-- The operator's strip sits above the header and scrolls away; the
       header below is the sticky one. -->
  <WebsideChromeAnnouncementBar />
  <WebsidePageHeader :scrolls-away="scrollsAway">
    <WebsidePageNavbar :hide-favourites="hideFavourites" />
  </WebsidePageHeader>
</template>
