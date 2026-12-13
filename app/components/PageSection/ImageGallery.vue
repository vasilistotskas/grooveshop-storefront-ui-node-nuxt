<script lang="ts" setup>
/**
 * Photographs, with captions where the operator wrote one.
 */
const props = withDefaults(defineProps<{
  /** The operator's section title, from the section row itself. */
  title?: string
  items?: Array<{
    image?: ResolvedImage
    /** The picture is decoration: an explicit choice, so an empty description alone never means it. */
    imageDecorative?: boolean
    caption?: string
    nodeId?: string
  }>
  columns?: number
  surface?: 'default' | 'muted'
}>(), {
  columns: 3,
})

const mark = useBuilderMark()

/** What is drawn: a picture whose image is gone or unreadable has nothing to show, so it is left out. */
const tiles = computed(() => (props.items ?? []).flatMap((item) => {
  const image = readyImage(item.image)
  return image ? [{ src: image.path, alt: item.imageDecorative ? '' : image.alt, caption: item.caption, nodeId: item.nodeId }] : []
}))

// Static class map so Tailwind sees every variant at build time.
const COLUMN_CLASSES: Record<number, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
}

const columnsClass = computed(
  () => COLUMN_CLASSES[props.columns] ?? COLUMN_CLASSES[3],
)
</script>

<template>
  <PageSectionBand
    v-if="tiles.length"
    :heading="title"
    :surface="surface"
  >
    <div
      class="grid grid-cols-2 gap-4"
      :class="columnsClass"
    >
      <figure
        v-for="(item, idx) in tiles"
        :key="idx"
        v-bind="mark(item)"
        class="m-0"
      >
        <ImgWithFallback
          :src="item.src"
          :alt="item.alt"
          :width="600"
          :height="600"
          class="aspect-square w-full rounded-xl bg-elevated object-cover"
          fit="cover"
          loading="lazy"
        />
        <figcaption
          v-if="item.caption"
          class="mt-2 text-sm text-muted"
        >
          {{ item.caption }}
        </figcaption>
      </figure>
    </div>
  </PageSectionBand>
</template>
