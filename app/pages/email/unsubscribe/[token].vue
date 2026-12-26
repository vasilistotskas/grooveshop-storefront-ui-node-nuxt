<script lang="ts" setup>
// Reached only from a marketing email: never indexed, never in the
// sitemap (see `sitemap.exclude` in nuxt.config.ts). Not gated by a
// feature flag: the link in a sent email must keep working.
defineRouteRules({
  robots: false,
})
definePageMeta({
  // The store's own sections around its header and its footer stay off a message.
  groupSections: false,
  layout: 'default',
  // Its path is an unsubscribe token: no sign-in page's address carries it back.
  signInReturn: 'nowhere',
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('message-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    message="email-unsubscribe"
  />
</template>
