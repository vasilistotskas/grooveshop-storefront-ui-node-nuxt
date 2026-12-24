<script lang="ts" setup>
const props = withDefaults(defineProps<{
  section: BuilderSection
  position?: number
  /** Where the page is drawn; a hero hints its image as the LCP only when it leads the page. */
  placement?: PageSectionPlacement
}>(), { placement: 'top', position: 0 })

providePageSectionPlacement(props.placement)
provideSectionVideos(() => props.section.embeddedVideos)
provideTrackingSection(() => props)

const tenantStore = useTenantStore()

const component = computed(() =>
  resolveSectionComponent(props.section.componentType, tenantStore.schemaName),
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
 * A page's anchor is what the page is for: without it there is no page, so
 * its failure is the page's own and is not hidden here.
 */
const anchor = computed(() => isPageAnchor(props.section.componentType))

/**
 * Any other section that fails takes only itself away: the page, and whatever
 * a shopper came to do on it, stays. In the browser the boundary hands the
 * error to `vue:error`, which is reported already
 * (`plugins/error-reporting.client.ts`). A page the server drew without a
 * section reaches no cache, as one whose sections could not be read.
 */
const event = useRequestEvent()
function onSectionFailed(error: unknown) {
  if (!event) return
  // The request's wide event: one error line carrying the store.
  event.context.log?.error(error instanceof Error ? error : String(error), {
    action: 'builder:section_failed',
    section: props.section.id,
    type: props.section.componentType,
  })
  markDegradedRender(event)
}

// The editor's preview keeps a section that failed in its place, to be clicked
// and put right, and draws it again on the next change of it.
const boundary = useTemplateRef<{ clearBoundaryError: () => void }>('boundary')
watch(() => props.section, () => boundary.value?.clearBoundaryError())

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
    <NuxtErrorBoundary
      ref="boundary"
      @error="onSectionFailed"
    >
      <PageSectionBody
        :component="component"
        :section="section"
      />
      <template #error>
        <UAlert
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="$t('builder_canvas.section_failed.title')"
          :description="$t('builder_canvas.section_failed.description')"
        />
      </template>
    </NuxtErrorBoundary>
  </div>
  <PageSectionBody
    v-else-if="component && anchor"
    :component="component"
    :section="section"
  />
  <NuxtErrorBoundary
    v-else-if="component"
    @error="onSectionFailed"
  >
    <PageSectionBody
      :component="component"
      :section="section"
    />
    <template #error />
  </NuxtErrorBoundary>
</template>
