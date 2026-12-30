<script lang="ts" setup>
/**
 * The blog's categories as a rail (`slider`, the default) or as tiles
 * (`PageSection/BlogCategoryTiles`, which every design draws). The rail is the
 * design's (`blog_category_slider`, `resolvePart`).
 *
 * The categories arrive read (`categories`, a data setting the page route
 * resolved). Renders nothing when the blog has no categories yet: a band
 * that paints its padding around an empty rail is 80px of blank page, and
 * on the demo store this section is FIRST, so a store with no posts opened
 * on it. The band is what decides; the rail renders what it is handed.
 */
const props = withDefaults(defineProps<{
  /** The operator's section title, from the section row itself. */
  eyebrow?: string
  title?: string
  subheading?: string
  /** The "see all" `button` part (`static`): drawn with both its label and its link. */
  seeAllButton?: ButtonElementProps
  layout?: 'slider' | 'tiles'
  /** `bold`: the tiles' bold look (`PageSection/BlogCategoryTilesBold`). */
  look?: 'bold'
  categories: ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>
}>(), {
  layout: 'slider',
})

const buttonElement = useButtonElement()
const slider = useDesignPart('blog_category_slider')

/** "See all", the `seeAllButton` part: the band gives it no wording or link of its own. */
const seeAll = computed(() => buttonElement(props.seeAllButton, bandButtonLook(undefined)))
</script>

<template>
  <PageSectionBlogCategoryTiles
    v-if="layout === 'tiles'"
    :eyebrow="eyebrow"
    :title="title"
    :subheading="subheading"
    :see-all-button="seeAllButton"
    :categories="categories"
    :look="look"
  />
  <PageSectionBand
    v-else-if="categories.items.length"
    :eyebrow="eyebrow"
    :heading="title"
    :subheading="subheading"
    :texts="{ ...BAND_TEXTS, heading: '/title' }"
    :button="seeAll"
    padding="sm"
  >
    <component
      :is="slider.component"
      v-bind="slider.props({ categories: [...categories.items] })"
      class="w-full p-0!"
    />
  </PageSectionBand>
</template>
