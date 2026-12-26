<script lang="ts" setup>
definePageMeta({
  // Where the page editor previews the account's pages, on sample data (`PRIVATE_PAGES`).
  alias: '/_builder/template/account-page',
  middleware: ['customer-accounts-enabled'],
  // Its query is its view (the page and the order of the orders), and holds nothing else:
  // a sign-in brings the shopper back to it.
  signInReturn: 'path-and-query',
})
defineRouteRules({
  robots: false,
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('account-orders', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
