<script lang="ts" setup>
defineRouteRules({
  robots: false,
})
definePageMeta({
  layout: 'default',
})
const tenantStore = useTenantStore()
const body = computed(() => resolvePage('withdrawal', tenantStore.schemaName))
</script>

<template>
  <component
    :is="body"
  />
</template>
