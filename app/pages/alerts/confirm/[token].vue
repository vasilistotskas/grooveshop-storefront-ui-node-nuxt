<script lang="ts" setup>
// Reached only from a confirmation email: never indexed, never in the
// sitemap (see `sitemap.exclude` in nuxt.config.ts). Not gated by a
// feature flag: Django keeps old links working after a store switches
// product alerts off.
defineRouteRules({
  robots: false,
})
definePageMeta({
  // The store's own sections around its header and its footer stay off a message.
  groupSections: false,
  layout: 'default',
  // Its path is a confirmation token: no sign-in page's address carries it back.
  signInReturn: 'nowhere',
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('message-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    message="product-alert-confirm"
  />
</template>
