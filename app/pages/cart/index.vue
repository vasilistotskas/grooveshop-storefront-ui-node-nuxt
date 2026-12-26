<script lang="ts" setup>
defineRouteRules({
  robots: false,
})
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/cart',
  layout: 'default',
  middleware: ['cart-enabled'],
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('cart', tenantStore.schemaName))
const previewed = usePrivatePreview()
</script>

<template>
  <component
    :is="body"
  />
  <LazyStorefrontPrivateSections
    v-if="previewed"
    :page-type="previewed"
  />
</template>
