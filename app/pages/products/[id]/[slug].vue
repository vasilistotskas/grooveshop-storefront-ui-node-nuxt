<script lang="ts" setup>
definePageMeta({
  middleware: ['catalogue-enabled'],
  layout: 'default',
})
const tenantStore = useTenantStore()
const { locale } = useI18n()
const route = useRoute(`products-id-slug___${locale.value}`)
const body = computed(() => resolvePage('product', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    :product-id="String(route.params.id)"
  />
</template>
