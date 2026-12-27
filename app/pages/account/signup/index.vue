<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews it, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/sign-up',
  layout: 'default',
  middleware: ['customer-accounts-enabled', 'guest'],
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('signup', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
