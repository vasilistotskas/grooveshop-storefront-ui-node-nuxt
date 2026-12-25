<script lang="ts" setup>
/**
 * A card's picture, above its title in both looks of `features_grid`: cropped
 * to one shape, so the cards of a row line up, or whole (`whole`) where each
 * card is as tall as what it holds. A picture that is gone draws nothing.
 */
const props = defineProps<{
  image?: ResolvedImage
  decorative?: boolean
  whole?: boolean
  /** How many cards the grid puts in a row, from each breakpoint up. */
  columns: { sm: number, lg: number, xl: number }
  /** On a phone the cards run in a row to swipe (`PHONE_ROW_ITEM`), narrower than the screen. */
  row?: boolean
}>()

const picture = computed(() => readyImage(props.image))
/** The file's own size, or the shape it is cropped to. */
const size = computed(() => props.whole
  ? { width: picture.value?.width, height: picture.value?.height }
  : { width: 640, height: 480, fit: 'cover' })

/** The widest a page's container gets: what a card alone in its row takes there. */
const WIDEST = 1376
const share = (columns: number) => Math.ceil(100 / columns)
function sizes(): string {
  const { sm, lg, xl } = props.columns
  return `xs:${props.row ? 80 : 100}vw sm:${share(sm)}vw lg:${share(lg)}vw xl:${share(xl)}vw xxl:${Math.ceil(WIDEST / xl)}px`
}
</script>

<template>
  <ImgWithFallback
    v-if="picture"
    :src="picture.path"
    :alt="decorative ? '' : picture.alt"
    v-bind="size"
    :sizes="sizes()"
    class="block w-full bg-elevated"
    :class="whole ? 'h-auto' : 'aspect-4/3 object-cover'"
    loading="lazy"
  />
</template>
