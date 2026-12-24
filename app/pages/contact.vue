<script lang="ts" setup>
definePageMeta({
  layout: 'default',
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('template-page', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
    page-type="contact"
  />
</template>
