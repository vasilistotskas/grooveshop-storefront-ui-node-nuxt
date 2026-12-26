<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * The cart, in every design: `body` is the design's own (`Storefront/Cart.vue`),
 * the page's anchor (`PAGE_ANCHORS`), always there.
 *
 * A document is never needed. A cart no store saved, or whose document could
 * not be read or has not come in a second, is the design's own, with nothing
 * around it; the machinery that draws sections is loaded for a saved one alone.
 */
defineProps<{ body: Component }>()

const { page, sections } = await useBuilderSections('cart', { within: PRIVATE_SECTIONS_WITHIN_MS })
</script>

<template>
  <component
    :is="body"
    v-if="!page"
  />
  <LazyStorefrontSavedCart
    v-else
    :body="body"
    :sections="sections"
  />
</template>
