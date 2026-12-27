<script lang="ts" setup>
/**
 * The store's sections of a page that stands in a frame (`Storefront/FramedPage`),
 * at the width of the frame's column (`PageSection/Stack`), or as bands where
 * the page has none. Nothing waits for
 * them: the server has their document for a second at most, for their place to be
 * in its HTML, and the browser draws the page without it. One nobody saved, or
 * that cannot be read, or that is late, is no section. The document is the
 * store's and the same for everybody: nothing of the visitor is in it. A video in
 * a text stays a link, so no other site is on the page, and under an address that
 * holds a key no section asks the store for anything (`sectionsUnder`).
 */
const props = defineProps<{ pageType: FramedPageType, bands?: boolean, awaited?: boolean }>()

const route = useRoute()
// What the parent reads is there before the wait: nothing is exposed after one.
const saved = shallowRef<Pick<Awaited<ReturnType<typeof useBuilderSections>>, 'sections'>>()
const { anchor, below } = useSectionsAroundAnchor(() => saved.value?.sections.value ?? [], props.pageType)
const drawn = computed(() => videosAsLinks(sectionsUnder(route.fullPath, below.value)))
defineExpose({ anchor })

saved.value = await useBuilderSections(props.pageType, { hold: false, within: PRIVATE_SECTIONS_WITHIN_MS })
</script>

<template>
  <StorefrontSectionsBelow
    v-if="drawn.length"
    :awaited="awaited"
  >
    <!-- Lazy, as the bands' frame is: a page no store saved loads nothing of the sections. -->
    <StorefrontSectionBands
      v-if="bands"
      :sections="drawn"
    />
    <LazyPageSectionStack
      v-else
      :sections="drawn"
      placement="below-content"
    />
  </StorefrontSectionsBelow>
</template>
