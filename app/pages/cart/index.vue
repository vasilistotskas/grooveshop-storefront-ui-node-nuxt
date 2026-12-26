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
</script>

<template>
  <StorefrontCartPage :body="body" />
</template>
