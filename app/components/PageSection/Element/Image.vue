<script lang="ts" setup>
/**
 * The `image` element: the picture of its part as it is shown on this device
 * (`imagePartShown`), at the size the media asset carries so its box is
 * reserved before it loads, and as wide as the room it is given. A picture
 * with a link is a link only when it has a description to name it (a link
 * with no name is no link: WCAG 2.4.4), the rule of the hero's picture.
 */
const props = defineProps<{
  part: ImageElementProps | undefined
}>()

const read = useImageElement()
const loading = usePictureLoading()
const { isMobileOrTablet } = useDevice()

const picture = computed(() => read(props.part))
const shown = computed(() => imagePartShown(picture.value, isMobileOrTablet.value))
const alt = computed(() => imagePartAlt(picture.value, shown.value, ''))
const linkName = computed(() => shown.value?.alt || picture.value?.image?.alt)
const link = computed(() => (picture.value?.link && linkName.value ? picture.value.link : undefined))
const frame = computed(() => (link.value ? resolveComponent('NuxtLink') : 'div'))
</script>

<template>
  <component
    :is="frame"
    v-if="picture && shown"
    v-bind="picture.mark"
    :to="link"
    :aria-label="link && !alt ? linkName : undefined"
  >
    <ImgWithFallback
      :src="shown.path"
      :alt="alt"
      :width="shown.width"
      :height="shown.height"
      sizes="xs:100vw md:50vw"
      class="block h-auto max-w-full rounded-lg"
      :loading="loading"
    />
  </component>
</template>
