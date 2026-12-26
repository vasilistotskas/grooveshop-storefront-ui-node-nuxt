<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/ProductsCategory')

const props = defineProps<{
  /** The category listed: the one the route names, or the one a builder preview draws the page on. */
  categoryId: string
}>()

// The filters, chips and tree on this page are about this category.
const scope: ListingScope = { categoryId: Number(props.categoryId) }
provideListingScope(scope)
const { trail } = useCategoryForest(scope)

// The store's sections are read beside the category, never with its id: one
// answer serves every category.
const [{ categoryName, categoryDescription, categoryFooter }, { page, sections }] = await Promise.all([
  useProductCategoryPage(props.categoryId, t),
  useBuilderSections('products-category'),
])
// The category's OWN name, which is the subject of the page.
provideListingPage({ title: computed(() => categoryName.value || t('title')), description: categoryDescription, footer: categoryFooter })

/**
 * Home → Products → each parent → this category. The tree's own trail
 * where it has one; before the categories arrive, the category alone.
 */
const breadcrumb = computed(() => [
  { label: t('products'), to: '/products' },
  ...(trail.value.length
    ? trail.value.map(node => ({ label: node.label, to: node.to }))
    : [{ label: categoryName.value }]),
])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="products-category"
    :page="page"
    :sections="sections"
  >
    <template #trail>
      <PageTrail
        contained
        class="
          pt-5
          lg:pt-9
        "
      >
        <PageBreadcrumb :items="breadcrumb" />
      </PageTrail>
    </template>

    <StorefrontProductListing />
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Κατηγορία
  products: Προϊόντα
  page:
    title: "{name} — Αγορά online"
en:
  title: Category
  products: Products
  page:
    title: "{name} — buy online"
</i18n>
