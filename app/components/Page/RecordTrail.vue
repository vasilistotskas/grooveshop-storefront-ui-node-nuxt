<script lang="ts" setup>
import type { BreadcrumbTrailItem } from '~/components/Page/Breadcrumb.vue'

/**
 * The crumbs over the page of a record (a product). Its heading is always its
 * own, so a hero above it is no reason to leave them out; a trail that long
 * has no room on a phone.
 */
defineProps<{ trail: BreadcrumbTrailItem[] }>()
</script>

<template>
  <PageTrail
    contained
    class="
      pt-6
      max-sm:hidden
    "
  >
    <PageBreadcrumb :items="trail" />
  </PageTrail>
</template>
