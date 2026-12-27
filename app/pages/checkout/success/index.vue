<script lang="ts" setup>
defineRouteRules({
  robots: false,
})
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/checkout-success',
  layout: 'default',
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('confirmation-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
