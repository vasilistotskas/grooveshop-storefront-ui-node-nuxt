<script lang="ts" setup>
/**
 * The `page_trail` element: the page's own trail, as its design draws it, in
 * the place the store gave it. One the server did not mark (`withPlacedTrail`)
 * draws nothing: it stands where not everyone sees it, the page has no trail or
 * shows it in another; the editor's preview says which.
 */
const props = defineProps<{ part: UiPart | undefined }>()

const { t } = useI18n({ useScope: 'global' })
const mark = useBuilderMark()
const onCanvas = useBuilderSurface() === 'canvas'
const trail = usePageTrail()
const crumbs = computed(() => props.part?.placed === true ? trail?.crumbs.value : undefined)
</script>

<template>
  <!-- The room under a trail at the top of a page is that place's, not the trail's. -->
  <div
    v-if="part && crumbs"
    v-bind="mark(part)"
    class="
      w-full text-start
      [&>nav]:mb-0
    "
  >
    <component :is="crumbs" />
  </div>
  <LazyPageSectionElementEmptyNote
    v-else-if="part && onCanvas"
    v-bind="mark(part)"
  >
    {{ t(trail?.crumbs.value ? 'builder_canvas.trail_not_shown' : 'builder_canvas.no_trail') }}
  </LazyPageSectionElementEmptyNote>
</template>
