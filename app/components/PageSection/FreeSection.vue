<script lang="ts" setup>
/**
 * A band of elements a merchant composed (`free_section`), under the heading
 * row every band has (`PageSection/Band`). With nothing to draw, neither a
 * heading nor an element, it is no band; on the editor's preview it says so in
 * its place. The page's trail alone is no band either: it takes a trail's room.
 */
const props = defineProps<{
  eyebrow?: string
  heading?: string
  subheading?: string
  align?: 'center' | 'end'
  width?: 'narrow' | 'medium'
  surface?: Extract<BandGround, 'muted' | 'ink'>
  elements?: ElementItem[]
}>()

const onCanvas = useBuilderSurface() === 'canvas'
const draws = useElementDraws()
const holds = computed(() => (props.elements ?? []).some(item => draws(item)))
const shown = computed(() => holds.value || !!(props.eyebrow || props.heading || props.subheading) || onCanvas)

provideElementHeading(() => props.heading ? 3 : 2)

const WIDTHS = { narrow: 'max-w-2xl', medium: 'max-w-4xl' } as const
/** A narrow column stands where its elements do. */
const PLACED = { center: 'mx-auto', end: 'ms-auto' } as const
</script>

<template>
  <UContainer
    v-if="shown && elements && isTrailAlone(props)"
    class="py-6"
  >
    <PageSectionElements
      :elements="elements"
      :align="align"
    />
  </UContainer>
  <PageSectionBand
    v-else-if="shown"
    :eyebrow="eyebrow"
    :heading="heading"
    :subheading="subheading"
    :surface="surface"
    :align="align"
    :texts="BAND_TEXTS"
  >
    <PageSectionElements
      v-if="elements?.length"
      :elements="elements"
      :align="align"
      :class="[width && WIDTHS[width], width && align && PLACED[align]]"
    />
    <LazyPageSectionElementEmptyNote
      v-else-if="onCanvas"
      class="self-start"
    />
  </PageSectionBand>
</template>
