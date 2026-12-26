<script lang="ts" setup>
/**
 * The logos of a `page_logos` element, each at the same height and its own
 * width: Nuxt UI draws one as an avatar, a circle that cuts a wide logo. One
 * with no picture yet is a note on the editor's preview.
 */
defineProps<{
  logos: readonly UiPart[]
  logoClass?: string
}>()

const mark = useBuilderMark()
const loading = usePictureLoading()
const onCanvas = useBuilderSurface() === 'canvas'
const pictureOf = (logo: UiPart) => readyImage(logo.src as ResolvedImage | undefined)
</script>

<template>
  <template
    v-for="logo in logos"
    :key="logo.nodeId"
  >
    <ImgWithFallback
      v-if="pictureOf(logo)"
      v-bind="mark(logo)"
      :src="pictureOf(logo)!.path"
      :alt="(logo.alt as string | undefined) || pictureOf(logo)!.alt"
      :width="pictureOf(logo)!.width"
      :height="pictureOf(logo)!.height"
      sizes="160px"
      :loading="loading"
      :class="['h-10 w-auto max-w-40 shrink-0 object-contain', logoClass]"
    />
    <UIcon
      v-else-if="logo.icon"
      v-bind="mark(logo)"
      :name="(logo.icon as string)"
      :class="['size-10 shrink-0', logoClass]"
    />
    <LazyPageSectionElementEmptyNote
      v-else-if="onCanvas"
      v-bind="mark(logo)"
    />
  </template>
</template>
