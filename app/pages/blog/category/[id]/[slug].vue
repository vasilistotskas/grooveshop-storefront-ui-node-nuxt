<script lang="ts" setup>
definePageMeta({
  // Its query (sort, filters, page, search) is the view a sign-in brings back to.
  signInReturn: 'path-and-query',
  layout: 'default',
  middleware: ['blog-enabled'],
})
const tenantStore = useTenantStore()
const { locale } = useI18n()
const route = useRoute(`blog-category-id-slug___${locale.value}`)
const body = computed(() => resolvePage('blog-category', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    :category-id="String(route.params.id)"
  />
</template>
