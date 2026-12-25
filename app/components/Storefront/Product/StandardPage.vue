<script lang="ts" setup>
import type { BreadcrumbTrailItem } from '~/components/Page/Breadcrumb.vue'
import ProductReviewsBand from '~/components/PageSection/ProductReviews.vue'
import ProductSuggestionsBand from '~/components/PageSection/ProductSuggestions.vue'

/**
 * The product page as a store that never saved it has it, or whose page
 * cannot be read: the sections `standardPageTypes` names, in its order, drawn
 * straight from the page's own file. The machinery that draws a saved page
 * (`Storefront/Product/SavedPage`) is 8 kB of script this one needs none of.
 */
defineProps<{ trail: BreadcrumbTrailItem[] }>()

const section = (componentType: string): BuilderSection => ({ id: componentType, componentType, props: {}, embeddedVideos: [] })
const reviews = section('product_reviews')
const suggestions = section('product_suggestions')
</script>

<template>
  <div>
    <PageRecordTrail :trail="trail" />
    <StorefrontProductMain />
    <PageSectionBoundary
      :component="ProductReviewsBand"
      :section="reviews"
    />
    <PageSectionBoundary
      :component="ProductSuggestionsBand"
      :section="suggestions"
    />
  </div>
</template>
