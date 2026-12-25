<script lang="ts" setup>
definePageMeta({
  layout: 'default',
  middleware: [
    // One document, ONE url. Some slugs also have a page of their own
    // (``LEGAL_ROUTE_SLUGS``): that one is what the footer links and the
    // sitemap lists, so this address moves there for good, before anything of
    // this page is read or drawn.
    function (to) {
      const legalRoute = 'slug' in to.params && legalRouteNameOf(String(to.params.slug))
      if (legalRoute) return navigateTo(useLocalePath()(legalRoute), { redirectCode: 301, replace: true })
    },
  ],
})
const tenantStore = useTenantStore()
const { locale } = useI18n()
const route = useRoute(`info-slug___${locale.value}`)
const body = computed(() => resolvePage('info', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    :slug="route.params.slug"
  />
</template>
