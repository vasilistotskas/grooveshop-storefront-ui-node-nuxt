<script lang="ts" setup>
/**
 * A page whose working part is a section (`PAGE_ANCHORS`) and which loads what
 * that section shows: a list of products, a search. One the store saved is its
 * sections with the anchor among them (`Storefront/SavedPage`); one it never
 * saved, or whose sections cannot be read, is the trail and the anchor, which
 * the page draws itself in the default slot, with none of the script that draws
 * sections.
 */
defineProps<{
  pageType: AnchoredPageType
  /** The page and its sections as the store has them (`useBuilderSections`). */
  page: BuilderPage | null
  sections: BuilderSection[]
  /** The design's frame holds the trail in a container (webside's does), so a page no store saved does too. */
  contained?: boolean
}>()

const slots = defineSlots<{
  /** The page's breadcrumb, and whatever else stands above its sections. */
  trail?: (props: object) => unknown
  /** The page's anchor, as the design draws it: a component of its own, or the page's markup, which then stands for the anchor on a saved page too. */
  default: (props: PageDrawingProps) => unknown
}>()

providePageDrawing(() => slots.default)
</script>

<template>
  <LazyStorefrontSavedPage
    v-if="page"
    :page-type="pageType"
    :sections="sections"
  >
    <template #trail>
      <slot name="trail" />
    </template>
  </LazyStorefrontSavedPage>
  <div v-else>
    <UContainer v-if="contained && $slots.trail">
      <slot name="trail" />
    </UContainer>
    <slot
      v-else
      name="trail"
    />
    <slot
      heading="h1"
      :above="false"
      :below="false"
    />
  </div>
</template>
