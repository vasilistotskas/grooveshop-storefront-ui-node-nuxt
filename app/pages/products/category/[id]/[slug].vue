<script lang="ts" setup>
definePageMeta({
  // Its query (sort, filters, page, search) is the view a sign-in brings back to.
  signInReturn: 'path-and-query',
  middleware: ['catalogue-enabled'],
  layout: 'default',
})
const tenantStore = useTenantStore()
const { locale } = useI18n()
const route = useRoute(`products-category-id-slug___${locale.value}`)
const body = computed(() => resolvePage('products-category', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    :category-id="String(route.params.id)"
  />
</template>
