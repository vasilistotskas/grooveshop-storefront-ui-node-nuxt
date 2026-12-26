<script lang="ts" setup>
const props = withDefaults(defineProps<{
  section: BuilderSection
  position?: number
  /** Where the page is drawn; a hero hints its image as the LCP only when it leads the page. */
  placement?: PageSectionPlacement
}>(), { placement: 'top', position: 0 })

providePageSectionPlacement(props.placement)
provideSectionVideos(() => props.section.embeddedVideos)
provideFormSource(() => props.section.formSource)
provideTrackingSection(() => props)
provideClosedElements()

const tenantStore = useTenantStore()
const Body = resolveComponent('PageSectionBody')
const Boundary = resolveComponent('PageSectionBoundary')

const pageType = useAnchoredPageType()
const component = computed(() =>
  resolveSectionComponent(props.section.componentType, tenantStore.schemaName, pageType),
)

// On the editor's preview each section is wrapped in an element that
// carries its node id, so a click selects it there and the editor can
// outline it (`app/builder/canvas/bridge.ts`). The wrapper is
// `display: contents`, no box of its own, so the page's grid and gaps are
// the store's, and the attribute does not depend on a design passing
// attributes through to its root. Off the canvas there is no wrapper.
const onCanvas = useBuilderSurface() === 'canvas'
const canvasMark = { [BUILDER_CANVAS_NODE_ATTRIBUTE]: props.section.id }
// A section's static parts (at any depth) mark themselves inside it (`useBuilderMark`).
if (onCanvas) provideBuilderMark()

/**
 * The page's own anchor is what the page is for: without it there is no page,
 * so its failure is the page's and is not hidden here. Another page's anchor,
 * which only a broken document holds, is a section like any other.
 */
const anchor = useIsPageAnchor(() => props.section)

/**
 * Where a link of the page's contents leads (`page_contents`): the section
 * stands in a box with that id, on a page that holds one alone. A box that
 * shows nothing is no place to lead to, and no gap of the page's grid.
 */
const places = usePagePlaces()
const target = computed(() => places.value.find(({ id }) => id === `section-${props.section.id}`)?.id)
const blank = useBlankPlaces()
useResizeObserver(useTemplateRef<HTMLElement>('box'), ([entry]) => {
  if (target.value) blank.value[target.value] = entry!.contentRect.height === 0
})

// Any other section that fails takes only itself away (`PageSectionBoundary`).
// The editor's preview keeps one that failed in its place, the anchor too, to
// be clicked and put right.

// section.props is already validated and unknown keys STRIPPED by the
// builder page route (`server/api/builder/pages/[pageKey].get.ts`, through
// `parseDocument` and `sectionProps`), the single producer of section data,
// so it is bound as it is. Validating here would put zod back into the
// client's eager graph.
</script>

<template>
  <!-- No wrapper element: the section component owns its own root.
       A <section> here always rendered once the component RESOLVED,
       whether or not that component rendered anything — so an empty
       band (recently_viewed with no history, i.e. every first-time
       visitor) became a real grid item on the homepage and contributed
       a full gap of blank space. Components that render nothing produce
       a comment node instead, which is what the pre-builder pages did.
       The wrapper carried no classes and nothing styles it. The canvas
       wrapper below is `display: contents` and exists only there. -->
  <div
    v-if="component && onCanvas"
    v-bind="canvasMark"
    class="contents"
  >
    <PageSectionBoundary
      :component="component"
      :section="section"
    >
      <template #error>
        <PageSectionFailedNote />
      </template>
    </PageSectionBoundary>
  </div>
  <div
    v-else-if="component && target"
    :id="target"
    ref="box"
    class="
      scroll-mt-24
      empty:hidden
    "
  >
    <component
      :is="anchor ? Body : Boundary"
      :component="component"
      :section="section"
    />
  </div>
  <PageSectionBody
    v-else-if="component && anchor"
    :component="component"
    :section="section"
  />
  <PageSectionBoundary
    v-else-if="component"
    :component="component"
    :section="section"
  />
</template>
