<script lang="ts" setup>
/**
 * The top of a page, as more than one promise: slides, each with its picture,
 * words, buttons and destination.
 *
 * Slides with words (or a product) are the ink card of
 * `PageSection/HeroCarousel`, in every design. Slides that are pictures
 * alone, their words in the artwork, are drawn by the design's own carousel of
 * pictures (`picture_carousel`, `resolvePart`): the same card unless the design
 * has one, as webside does. Both are chunks of their own, so a page asks only for
 * the one it draws.
 */
const props = defineProps<{
  title?: string
  slides?: HeroSlide[]
  /** 0 = no autoplay. */
  autoplayMs?: number
  aspect?: 'wide' | 'banner' | 'square'
}>()

const pictures = useDesignPart('picture_carousel')

const input = computed<HeroSlidesInput>(() => ({
  title: props.title,
  slides: props.slides ?? [],
  autoplayMs: props.autoplayMs,
  aspect: props.aspect,
}))
</script>

<template>
  <component
    :is="pictures.component"
    v-if="slides?.length && heroSlidesArePictures(slides)"
    v-bind="pictures.props(input)"
  />
  <LazyPageSectionHeroCarousel
    v-else-if="slides?.length"
    v-bind="input"
  />
</template>
