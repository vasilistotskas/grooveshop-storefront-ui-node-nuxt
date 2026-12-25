<script lang="ts" setup>
import type { BreadcrumbTrailItem } from '~/components/Page/Breadcrumb.vue'
import ProductReviewsBand from '~/components/variants/webside/PageSection/ProductReviews.vue'
import ProductSuggestionsBand from '~/components/variants/webside/PageSection/ProductSuggestions.vue'

/**
 * webside's product page as a store that never saved it has it, or whose page
 * cannot be read: the sections `standardPageTypes` names for it, in its order,
 * drawn straight from the page's own file. The machinery that draws a saved
 * page (`Storefront/Product/SavedPage`) is 8 kB of script this needs none of.
 */
defineProps<{ trail: BreadcrumbTrailItem[] }>()

const section = (componentType: string): BuilderSection => ({ id: componentType, componentType, props: {}, embeddedVideos: [] })
const reviews = section('product_reviews')
const suggestions = section('product_suggestions')
</script>

<template>
  <div
    class="
      mb-6
      md:mb-36 md:pb-6
    "
  >
    <UContainer>
      <WebsidePageRecordTrail :trail="trail" />
    </UContainer>
    <WebsideStorefrontProductDetail />
    <PageSectionBoundary
      :component="ProductSuggestionsBand"
      :section="suggestions"
    />
    <PageSectionBoundary
      :component="ProductReviewsBand"
      :section="reviews"
    />
  </div>
</template>
