<script lang="ts" setup>
defineRouteRules({
  robots: false,
})
definePageMeta({
  // The store's own sections around its header and its footer stay off a message.
  groupSections: false,
  // Gift cards are bought from the catalogue: Django refuses them for a
  // store without one, so the page is gone with it.
  middleware: ['gift-cards-enabled', 'catalogue-enabled'],
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('message-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    message="gift-cards-success"
  />
</template>
