<script lang="ts" setup>
const props = defineProps<{
  /** The category listed: the one the route names, or the one a builder preview draws the page on. */
  categoryId: string
}>()

const { t } = useStoreI18n('components/variants/webside/Storefront/ProductsCategory')

// The filters and the tree on this page are about this category.
provideListingScope({ categoryId: Number(props.categoryId) })

// The store's sections are read beside the category, never with its id: one
// answer serves every category.
const [{ categoryName, categoryIntro, categoryFooter }, { page, sections }] = await Promise.all([
  useProductCategoryPage(props.categoryId, t),
  useBuilderSections('products-category'),
])
provideListingPage({ title: computed(() => categoryName.value || t('title')), intro: categoryIntro, footer: categoryFooter })
</script>

<template>
  <StorefrontAnchoredPage
    page-type="products-category"
    :page="page"
    :sections="sections"
    contained
    class="
      mt-2 mb-6
      md:mt-4 md:mb-12
    "
  >
    <WebsideStorefrontProductListing />
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Κατηγορία
  page:
    title: "{name} — Αγορά online"
en:
  title: Category
  page:
    title: "{name} — buy online"
</i18n>
