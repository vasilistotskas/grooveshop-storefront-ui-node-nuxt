<script lang="ts" setup>
/** The store's sections below a page that has the window's width (the cart, the order confirmation): bands in the frame each design has for a page of sections. */
defineProps<{ sections: BuilderSection[] }>()

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))
</script>

<template>
  <component
    :is="frame"
    :sections="sections"
  >
    <!-- The page above has its breadcrumb. -->
    <template #trail />
  </component>
</template>
