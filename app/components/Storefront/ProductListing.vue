<script lang="ts" setup>
/**
 * The anchor (`PAGE_ANCHORS`) of the pages that list products: the heading, the
 * chips of the categories, the filters, the sorting, the products and their
 * pages. What it is about is the page's (`useListingPage`, `useListingScope`),
 * so a saved page names no category and serves every one.
 */
const { title, description, footer } = useListingPage()
const { heading } = usePageAnchor()
</script>

<template>
  <div>
    <UContainer
      class="
        pt-3.5 pb-5
        lg:pb-8
      "
    >
      <ProductsHeader
        :title="heading && title"
        :level="heading"
        :description="description"
      />
    </UContainer>

    <!-- The chips and the tree are the internal links into
         /products/category/**; without them those pages sit in the
         sitemap with no inbound link at all. -->
    <UContainer
      class="
        flex flex-col gap-4.5 pb-12
        lg:gap-7 lg:pb-22
      "
    >
      <ProductsCategoryChips />
      <ProductsBrowse />
      <div
        v-if="footer"
        class="article max-w-none"
        v-html="footer"
      />
    </UContainer>
  </div>
</template>
