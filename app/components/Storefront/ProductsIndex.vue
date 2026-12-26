<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/ProductsIndex')

// The whole store: no category narrows the filters, chips or tree.
provideListingScope({ categoryId: undefined })
provideListingPage({ title: computed(() => t('title')), description: computed(() => t('seo.description')) })

const [{ page, sections }] = await Promise.all([useBuilderPage('products'), useProductsIndexPage(t)])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="products"
    :page="page"
    :sections="sections"
  >
    <template #trail>
      <a
        href="#product-results"
        class="
          sr-only
          focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-50
          focus:rounded-md focus:bg-inverted focus:px-4 focus:py-2
          focus:font-medium focus:text-inverted
        "
      >
        {{ t('skip_to_content') }}
      </a>

      <PageTrail
        contained
        class="
          pt-5
          lg:pt-9
        "
      >
        <PageBreadcrumb />
      </PageTrail>
    </template>

    <StorefrontProductListing />
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Προϊόντα
  skip_to_content: Μετάβαση στα αποτελέσματα
  seo:
    # Tenant-NEUTRAL, both of these: they ship to every storefront, so
    # neither may name a product domain. The previous description
    # advertised musical instruments on a shop that sells nothing like
    # them.
    title: "Προϊόντα: Όλη η συλλογή"
    description: Δες όλα τα προϊόντα μας, με φίλτρα κατηγορίας, τιμής και χαρακτηριστικών για να βρεις γρήγορα αυτό που ψάχνεις.
en:
  title: Products
  skip_to_content: Skip to the results
  seo:
    title: "Products: the whole range"
    description: Browse all of our products, with category, price and attribute filters to find what you are looking for quickly.
</i18n>
