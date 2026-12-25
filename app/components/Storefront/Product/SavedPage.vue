<script lang="ts" setup>
/** The product page as the store saved it: its sections with the product among them, in the design's frame. */
const props = defineProps<{ sections: BuilderSection[] }>()

defineSlots<{
  /** The product's breadcrumb. */
  trail?: (props: object) => unknown
}>()

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))
provideRecordHeading()
const drawn = providePageAnchor(() => props.sections, 'product')
</script>

<template>
  <component
    :is="frame"
    :sections="drawn"
  >
    <template #trail>
      <slot name="trail" />
    </template>
  </component>
</template>
