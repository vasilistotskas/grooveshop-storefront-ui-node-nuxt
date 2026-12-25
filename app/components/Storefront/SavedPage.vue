<script lang="ts">
import { defineComponent } from 'vue'

/** An anchor its page draws itself (`providePageDrawing`), as a section. In this file: only a page with sections needs it. */
export const PageDrawing = defineComponent({
  name: 'PageDrawing',
  setup() {
    const drawing = usePageDrawing()
    const { sections, position, heading } = usePageAnchor()
    return () => drawing()({ heading: heading.value, above: position.value > 0, below: position.value < sections.value.length - 1 })
  },
})
</script>

<script lang="ts" setup>
/**
 * A page that loads what its anchor shows (a product, a category, a search), as
 * the store saved it: its sections with the anchor among them, in the design's
 * frame. In a file of its own, because the machinery that draws sections is 8 kB
 * of script a page no store saved needs none of.
 */
const props = defineProps<{ pageType: AnchoredPageType, sections: BuilderSection[] }>()

defineSlots<{
  /** The page's breadcrumb, and whatever else stands above its sections. */
  trail?: (props: object) => unknown
}>()

const tenantStore = useTenantStore()
const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName))
/** The page's own sections, each once: a second one would repeat its ids (`#reviews`). */
const own = new Set(standardPageTypes(props.pageType, tenantStore.schemaName))
const once = computed(() => props.sections.filter(({ componentType }, index, all) =>
  !own.has(componentType) || all.findIndex(section => section.componentType === componentType) === index))
const drawn = providePageAnchor(() => once.value, props.pageType)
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
