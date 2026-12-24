<script lang="ts" setup>
/**
 * Photographs, with captions where the operator wrote one.
 *
 * In the magazine look (`look: 'magazine'`) the band is
 * `PageSection/BandMagazine` and `columns` sets how narrow a photograph may
 * get, so the grid fills its row on a desk and stacks on a phone.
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
  surface?: 'default' | 'muted' | 'soft'
  look?: 'magazine'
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

const TRACK_CLASSES: Record<number, string> = {
  2: 'grid-cols-[repeat(auto-fit,minmax(min(360px,100%),1fr))]',
  3: 'grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))]',
  4: 'grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))]',
}

const magazine = computed(() => props.look === 'magazine')

/** A photograph fills a phone's width in the magazine look; the usual two columns take one file size. */
const sizes = () => magazine.value ? 'xs:100vw sm:50vw md:50vw lg:33vw xl:400px' : undefined

const gridClass = computed(() => {
  const classes = magazine.value ? TRACK_CLASSES : COLUMN_CLASSES
  return [!magazine.value && 'grid-cols-2', classes[props.columns] ?? classes[3]]
})
</script>

<template>
  <PageSectionBand
    v-if="tiles.length"
    :heading="title"
    :surface="surface"
    :look="look"
  >
    <div
      class="grid gap-4"
      :class="gridClass"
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
          :sizes="sizes()"
          class="aspect-square w-full bg-elevated object-cover"
          :class="magazine ? 'rounded-3xl' : 'rounded-xl'"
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
