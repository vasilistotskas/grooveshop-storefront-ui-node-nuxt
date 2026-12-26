<script lang="ts" setup>
const { t } = useStoreI18n('components/variants/webside/Storefront/ProductsIndex')

// The whole store: no category narrows the filters or the tree.
provideListingScope({ categoryId: undefined })
provideListingPage({ title: computed(() => t('title')) })

const [{ page, sections }] = await Promise.all([useBuilderPage('products'), useProductsIndexPage(t)])
</script>

<template>
  <StorefrontAnchoredPage
    page-type="products"
    :page="page"
    :sections="sections"
    contained
    class="
      mt-2 mb-6
      md:mt-4 md:mb-12
    "
  >
    <template #trail>
      <!-- Skip Links for Keyboard Navigation -->
      <div
        class="
          sr-only
          focus-within:not-sr-only
        "
      >
        <a
          href="#product-results"
          class="
            fixed top-4 left-4 z-50 rounded-lg bg-primary px-4 py-2
            font-semibold text-(--ui-on-primary) transition-all
          "
        >
          {{ t('skip_to_content') }}
        </a>
        <a
          href="#filters"
          class="
            fixed top-4 left-32 z-50 rounded-lg bg-primary px-4 py-2
            font-semibold text-(--ui-on-primary) transition-all
          "
        >
          {{ t('skip_to_filters') }}
        </a>
      </div>

      <!-- Every page owns exactly one h1. Visually hidden because the
           design has no heading slot here — the navbar logo used to
           supply the h1, which put the store name in the h1 of several
           unrelated URLs. -->
      <WebsidePageTitle
        v-if="!sectionsProvideHeading(sections)"
        :text="t('title')"
        class="sr-only"
      />
      <PageTrail>
        <WebsidePageBreadcrumb />
      </PageTrail>
    </template>

    <WebsideStorefrontProductListing />
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Προϊόντα
  skip_to_content: Μετάβαση στο περιεχόμενο
  skip_to_filters: Μετάβαση στα φίλτρα
  seo:
    # Tenant-NEUTRAL, both of these: they ship to every storefront, so
    # they must not name a product domain. The previous description
    # advertised "μουσικών οργάνων" on a shop that sells neither musical
    # instruments nor anything like them.
    title: "Προϊόντα: Όλη η συλλογή"
    description: Δες όλα τα προϊόντα μας, με φίλτρα κατηγορίας, τιμής και χαρακτηριστικών για να βρεις γρήγορα αυτό που ψάχνεις.
en:
  title: Products
  skip_to_content: Skip to the content
  skip_to_filters: Skip to the filters
  seo:
    title: "Products: the whole range"
    description: Browse all of our products, with category, price and attribute filters to find what you are looking for quickly.
</i18n>
