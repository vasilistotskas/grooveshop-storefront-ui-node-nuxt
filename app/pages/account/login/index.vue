<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/sign-in',
  layout: 'default',
  middleware: ['customer-accounts-enabled', 'guest'],
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('login', tenantStore.schemaName))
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
