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
}>()

const picture = computed(() => readyImage(props.image))
/** The file's own size, or the shape it is cropped to. */
const size = computed(() => props.whole
  ? { width: picture.value?.width, height: picture.value?.height }
  : { width: 640, height: 480, fit: 'cover' })
</script>

<template>
  <ImgWithFallback
    v-if="picture"
    :src="picture.path"
    :alt="decorative ? '' : picture.alt"
    v-bind="size"
    sizes="xs:100vw sm:50vw md:50vw lg:33vw xl:400px"
    class="block w-full bg-elevated"
    :class="whole ? 'h-auto' : 'aspect-4/3 object-cover'"
    loading="lazy"
  />
</template>
