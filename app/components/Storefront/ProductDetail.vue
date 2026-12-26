<script lang="ts" setup>
import type { Component } from 'vue'

/**
 * The page of a product, one for every design: it loads the product, answers
 * the 404, the 503 and the redirect, and writes the head and the structured
 * data, once. What a shopper sees are sections (`template:product`), which take
 * the product from it (`useProductPage`): the page's anchor, always there and
 * once, the reviews, the suggestions and whatever the store adds between them.
 * A store that never saved the page, or whose page cannot be read, has the
 * design's own.
 */
const props = defineProps<{
  /** The product drawn: the one the route names, or the one a builder preview draws the page on. */
  productId: string
  /** The page as the store's design has it for a store that never saved it (its `StandardPage`). */
  standardPage: Component
  /** The design's breadcrumb of a record. */
  recordTrail: Component
  /** The design's room around a saved page, where its frame has none of its own. */
  frameAttrs?: { class: string }
}>()

const { t, locale } = useStoreI18n('components/Storefront/ProductDetail')
const tenantStore = useTenantStore()
const { dateLocale } = useDateLocale()
const localePath = useLocalePath()
const siteConfig = useSiteConfig()
const { productUrl } = useUrls()
const { declare, canonicalUrl } = useDocumentLocales()

// Where the product sits in the catalogue (Home › Charging › Power banks
// › the product): the breadcrumb and the structured data's category.
// Started beside the product's own requests.
const { categoryPath, parentCrumbs, ready: categoriesReady } = useProductCategoryPath(
  () => product.value?.category,
  () => t('breadcrumb.items.products.label'),
)

// The store's sections are read beside the product, never with its id: one
// answer serves every product.
const [detail, { page, sections: saved }] = await Promise.all([
  useProductDetail(props.productId, t),
  useBuilderSections('product'),
])
const {
  product,
  productReviews,
  productReviewsEnabled,
  productName,
  productTitle,
  productDescription,
  ogImage,
  catalogueImageUrls,
  variantGroupSchema,
} = detail
await categoriesReady
const assurances = await useProductAssurances(props.productId)

const reviewsShown = computed(() =>
  productReviewsEnabled.value && (!page.value || saved.value.some(({ componentType }) => componentType === 'product_reviews')))
provideProductPage({ ...detail, assurances, reviewsShown })

// The canonical and the hreflang set are built from the product's OWN
// id+slug (useDocumentLocales -> setupPageHeader), in the tenant's own
// origin, and name only the locales the product is written in.
declare(
  translatedLocales(product.value?.translations, 'name'),
  productUrl(product.value!.id, product.value!.slug),
)

const breadcrumb = computed(() => [...parentCrumbs.value, { label: productName.value }])

useSeoMeta({
  title: () => productTitle.value,
  description: () => productDescription.value,

  ogTitle: () => productTitle.value,
  ogDescription: () => productDescription.value,
  ogImage: () => ogImage.value?.url,
  ogImageWidth: () => ogImage.value?.width,
  ogImageHeight: () => ogImage.value?.height,
  ogImageAlt: () => productTitle.value,
  ogUrl: () => canonicalUrl.value,
  ogSiteName: siteConfig.name,
  ogLocale: () => dateLocale.value,

  twitterCard: 'summary_large_image',
  twitterImageAlt: () => productTitle.value,
})
// 'product' is a valid OG type per the OpenGraph spec for product detail pages;
// rich structured data is conveyed via Schema.org in useSchemaOrg below.
// Set via useHead because @unhead/vue's UseSeoMetaInput union omits 'product'.
useHead({ meta: [{ property: 'og:type', content: 'product' }] })

// The LCP photograph is preloaded by the gallery itself, at the exact
// URL and srcset its <img> asks for; preloading the 1200x630 social
// card here fetched an image no element on the page shows.
useHead({
  meta: [
    {
      name: 'keywords',
      content: extractTranslated(product.value, 'seoKeywords', locale.value)
        || productTitle.value,
    },
  ],
})

useSchemaOrg([
  // The product's first photograph, not the store's logo, which the
  // schema module puts there when the page names nothing.
  defineWebPage(computed(() => ({ primaryImageOfPage: catalogueImageUrls.value[0] }))),
  // Object-valued schema properties (image, offers, aggregateRating,
  // review) may no longer be per-property getters since the
  // @unhead/schema-org v3 definer-type rewrite — reactive nodes must be
  // a single computed() over plain values instead.
  defineProduct(computed(() => productSchemaOrg({
    product: product.value!,
    name: productName.value,
    description: htmlToPlainText(extractTranslated(product.value, 'description', locale.value) || ''),
    url: canonicalUrl.value,
    imageUrls: catalogueImageUrls.value,
    storeName: tenantStore.siteName,
    currency: tenantStore.defaultCurrency,
    // The category's trail by name, the form Google reads.
    category: categoryPath.value.map(node => node.label).join(' > '),
    variantGroup: variantGroupSchema.value,
    // Only what the page shows (Google's review snippet rules): none without their section.
    reviews: reviewsShown.value ? (productReviews.value?.results ?? []) : null,
    anonymousReviewer: t('reviews.anonymous'),
    reviewComment: review => extractTranslated(review, 'comment', locale.value),
  }))),

  // Where the page stands, for search engines: said whether the store shows the trail or not.
  defineBreadcrumb(computed(() => ({
    itemListElement: [
      {
        name: t('breadcrumb.items.index.label'),
        item: localePath('index'),
      },
      ...parentCrumbs.value.map(crumb => ({
        name: crumb.label,
        item: localePath(pathLocation(crumb.to)),
      })),
      {
        name: productName.value,
        item: canonicalUrl.value,
      },
    ],
  }))),
])
useFaqSchema(extractTranslated(product.value, 'description', locale.value))
</script>

<template>
  <LazyStorefrontSavedPage
    v-if="page"
    page-type="product"
    v-bind="frameAttrs"
    :sections="saved"
  >
    <template #trail>
      <component
        :is="recordTrail"
        :trail="breadcrumb"
      />
    </template>
  </LazyStorefrontSavedPage>
  <component
    :is="standardPage"
    v-else
    :trail="breadcrumb"
  />
</template>

<i18n lang="yaml">
el:
  breadcrumb:
    items:
      products:
        label: Προϊόντα
  reviews:
    anonymous: Ανώνυμος πελάτης
  weight: Βάρος
en:
  breadcrumb:
    items:
      products:
        label: Products
  reviews:
    anonymous: Anonymous shopper
  weight: Weight
</i18n>
