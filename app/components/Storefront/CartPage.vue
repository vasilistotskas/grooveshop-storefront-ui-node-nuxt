<script lang="ts" setup>
/**
 * The cart, in every design: the design's own (`resolvePage('cart')`), the
 * page's anchor (`PAGE_ANCHORS`), always there.
 *
 * A document is never needed. A cart no store saved, or whose document could
 * not be read or has not come in a second, is the design's own, with nothing
 * around it, for as long as it is open: one that came later would mount the
 * cart anew under whoever is using it.
 */
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('cart', tenantStore.schemaName))

// On a navigation in the browser the cart's file is asked for together with its document, not after it.
if (import.meta.client) preloadComponent(body.value)

const { page, sections } = await useBuilderSections('cart', { within: PRIVATE_SECTIONS_WITHIN_MS })
/** What the store saved. A later read that fails (`useStoreForm` asks again) leaves it as it is. */
const saved = page.value && shallowRef(sections.value)
if (saved) {
  watch(sections, (now) => {
    if (page.value) saved.value = now
  })
}
</script>

<template>
  <StorefrontSavedCart
    v-if="saved"
    :body="body"
    :sections="saved"
  />
  <component
    :is="body"
    v-else
  />
</template>
