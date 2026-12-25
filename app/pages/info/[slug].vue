<script lang="ts" setup>
definePageMeta({
  layout: 'default',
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
