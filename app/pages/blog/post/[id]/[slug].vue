<script lang="ts" setup>
definePageMeta({
  layout: 'default',
  middleware: ['blog-enabled'],
})
const tenantStore = useTenantStore()
const { locale } = useI18n()
const route = useRoute(`blog-post-id-slug___${locale.value}`)
const body = computed(() => resolvePage('blog-post', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    :post-id="Number(route.params.id)"
  />
</template>
