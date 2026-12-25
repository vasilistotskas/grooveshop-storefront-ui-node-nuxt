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
/** The page's own sections, each once: a second one would repeat its ids (`#reviews`). */
const own = new Set(standardPageTypes('product', tenantStore.schemaName))
const once = computed(() => props.sections.filter(({ componentType }, index, all) =>
  !own.has(componentType) || all.findIndex(section => section.componentType === componentType) === index))
const drawn = providePageAnchor(() => once.value, 'product')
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
