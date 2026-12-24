<script lang="ts" setup>
/**
 * A page whose working part is a section, its anchor (`PAGE_ANCHORS`): the
 * published page's sections in their order with the anchor among them, in the
 * design's own frame. One body for every such page and every design; what
 * differs per design is the frame and the anchor's own drawing
 * (`<anchor>@<schema>`, `componentRegistry.ts`).
 */
const props = defineProps<{ pageType: AnchoredPageType }>()

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))

// On a navigation in the browser the files of the frame and of the anchor are
// asked for together with the page's sections, not after them.
if (import.meta.client) {
  const anchor = resolveSectionComponent(PAGE_ANCHORS[props.pageType], tenantStore.schemaName)
  for (const component of [frame.value, anchor]) if (component) preloadComponent(component)
}

const { sections: published } = await useBuilderPage(props.pageType)
const sections = providePageAnchor(() => published.value, PAGE_ANCHORS[props.pageType])
</script>

<template>
  <component
    :is="frame"
    :sections="sections"
  />
</template>
