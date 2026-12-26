<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/account',
  middleware: ['customer-accounts-enabled'],
})
defineRouteRules({
  robots: false,
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('account', tenantStore.schemaName))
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
