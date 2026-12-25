<script lang="ts" setup>
/**
 * webside's drawing of the anchor (`PAGE_ANCHORS`) of the pages that list
 * products: the filters in a column, or in a drawer on a phone, beside the
 * products. A category heads it with its name and its texts; the store's whole
 * list has a hidden h1 above it (`ProductsIndex`) and links the categories.
 */
const { title, intro, footer } = useListingPage()
const { categoryId } = useListingScope()
const { sections, position } = usePageAnchor()
const { isMobileOrTablet } = useDevice()

const sidebarRef = ref<{ toggleDrawer: () => void } | null>(null)
</script>

<template>
  <!-- Room between it and a section of the store above or below it. -->
  <UContainer
    class="relative flex flex-col"
    :class="[
      position > 0 && `
        pt-4
        md:pt-8
      `,
      position < sections.length - 1 && `
        pb-4
        md:pb-8
      `,
    ]"
  >
    <!-- The only internal link into /products/category/**. Without it
         those pages sit in the sitemap with zero inbound links. -->
    <WebsideProductCategoriesNav v-if="categoryId === undefined" />
    <WebsidePageTitle
      v-else
      :text="title"
      class="mb-4 capitalize"
    />
    <div
      v-if="intro"
      class="article mb-6 max-w-none"
      v-html="intro"
    />
    <div
      class="flex gap-6"
      :class="{
        'flex-col': isMobileOrTablet,
        'flex-row': !isMobileOrTablet,
      }"
    >
      <WebsideProductsSidebar id="filters" ref="sidebarRef" />
      <WebsideProductsList
        :id="categoryId === undefined ? 'main-content' : undefined"
        :category-id="categoryId"
        @toggle-filters="() => sidebarRef?.toggleDrawer()"
      />
    </div>
    <div
      v-if="footer"
      class="article mt-10 max-w-none"
      v-html="footer"
    />
  </UContainer>
</template>
