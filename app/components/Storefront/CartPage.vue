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
/** What the store saved, once read: a later read that fails (`useStoreForm` asks again) leaves the page as it is. */
const saved = shallowRef(page.value ? sections.value : undefined)
watch(sections, (now) => {
  if (page.value) saved.value = now
})
</script>

<template>
  <component
    :is="body"
    v-if="!saved"
  />
  <LazyStorefrontSavedCart
    v-else
    :body="body"
    :sections="saved"
  />
</template>
