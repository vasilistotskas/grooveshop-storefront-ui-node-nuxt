<script lang="ts" setup>
import type { AccordionItem, ButtonProps } from '#ui/types'

const { t, locale, n } = useStoreI18n('components/variants/webside/Storefront/ProductDetail')
const route = useRoute(`products-id-slug___${locale.value}`)

// A browse-only store takes no orders: no quantity, no add-to-cart, no
// sticky buy bar. Prices and product info stay.
const cartEnabled = useStoreFeature('cart')
const stickyAddToCartPreferred = useStorePreference('stickyAddToCart')
const stickyAddToCartEnabled = computed(() => cartEnabled.value && stickyAddToCartPreferred.value)
const productAlertsEnabled = useStoreFeature('productAlerts')
const suggestionsEnabled = useStoreFeature('productSuggestions')
const priceHistoryEnabled = useStoreFeature('priceHistory')
const tenantStore = useTenantStore()

// The price trend dialog mounts on the first open, and only then asks
// for the history.
const priceTrend = reactive({ mounted: false, open: false })
function openPriceTrend() {
  priceTrend.mounted = true
  priceTrend.open = true
}

const { user, loggedIn } = useUserSession()

const toast = useToast()
const { dateLocale } = useDateLocale()
const localePath = useLocalePath()
const siteConfig = useSiteConfig()
const { productUrl } = useUrls()
const { declare, canonicalUrl } = useDocumentLocales()

const selectorQuantity = ref(1)

const productId = String(route.params.id)

// Show the sticky buy bar whenever the page's buy row is outside the
// viewport (below the fold at load on a phone, or scrolled past above).
// The tab bar covers the viewport's bottom edge, so a buy row under it is
// outside too: the root ends at the tab bar's top, `--dock-floor`
// (app/assets/css/main.css), measured on a probe because `rootMargin`
// takes no `calc()`.
// `initialValue: true` keeps SSR and desktop's first paint free of a
// flash before IntersectionObserver reports the real visibility.
const buyRow = useTemplateRef<HTMLElement>('buyRow')
const dockFloor = useTemplateRef<HTMLElement>('dockFloor')
const { height: dockFloorHeight } = useElementSize(dockFloor, undefined, { box: 'border-box' })
const buyRowVisible = useElementVisibility(buyRow, {
  initialValue: true,
  rootMargin: () => `0px 0px -${dockFloorHeight.value}px 0px`,
})
const showStickyAddToCart = computed(() => !buyRowVisible.value)

// Where the product sits in the catalogue (Home › Power banks › the
// product): the breadcrumb and the structured data's category. Started
// beside the product's own requests.
const { categoryPath, parentCrumbs, ready: categoriesReady } = useProductCategoryPath(
  () => product.value?.category,
  () => t('breadcrumb.items.products.label'),
)

const {
  product,
  productImages,
  productReviews,
  productReviewsEnabled,
  onReviewChanged,
  productName,
  productTitle,
  productDescription,
  sanitizedDescription,
  productStock,
  productSpecifications,
  displayFinalPrice,
  wasPrice,
  announcement,
  favouriteId,
  ogImage,
  catalogueImageUrls,
  variantGroupSchema,
} = await useProductDetail(productId, t)
await categoriesReady
const assurances = await useProductAssurances(productId)
const dispatchCutoff = useDispatchCutoff(() => productStock.value > 0)

const formatProductPrice = (price?: number) => {
  return n(price || 0, 'currency')
}

const incrementQuantity = () => {
  if (selectorQuantity.value < productStock.value) {
    selectorQuantity.value++
  }
  else {
    toast.add({
      title: t('max_quantity_reached'),
      color: 'error',
    })
  }
}

const decrementQuantity = () => {
  if (selectorQuantity.value > 1) {
    selectorQuantity.value--
  }
}

// The canonical and the hreflang set are built from the product's OWN
// id+slug (useDocumentLocales -> setupPageHeader), in the tenant's own
// origin, and name only the locales the product is written in.
declare(
  translatedLocales(product.value?.translations, 'name'),
  productUrl(product.value!.id, product.value!.slug),
)

const items = computed(() => [
  {
    to: localePath('index'),
    label: t('breadcrumb.items.index.label'),
    icon: t('breadcrumb.items.index.icon'),
  },
  ...parentCrumbs.value.map(crumb => ({
    to: localePath(pathLocation(crumb.to)),
    label: crumb.label,
  })),
  {
    to: localePath({
      name: 'products-id-slug',
      params: { id: productId, slug: product.value?.slug ?? '' },
    }),
    label: productName.value,
  },
])

const shareOptions = reactive({
  title: productName.value,
  text: extractTranslated(product.value, 'description', locale.value) || '',
  url: import.meta.client
    ? new URL(localePath({ path: productUrl(product.value!.id, product.value!.slug) }), window.location.origin).href
    : '',
})

const { share, isSupported } = useShare(shareOptions)

const startShare = async () => {
  try {
    await share()
  }
  catch (error) {
    log.error({ action: 'share:failed', error })
  }
}

// Low stock is the product's own threshold (lowStockLeft), as on every
// store; webside draws it as its badge, in the buy box and in the sticky
// bar alike (owner decision 2026-10-26).
const lowStockCount = computed(() => (product.value ? lowStockLeft(product.value) : null))
const stockStatus = computed(() => {
  if (productStock.value <= 0) {
    return { label: t('out_of_stock'), color: 'error', icon: 'i-heroicons-x-circle' } as { label: string, color: ButtonProps['color'], icon: string }
  }
  if (lowStockCount.value) {
    return { label: t('low_stock', { count: lowStockCount.value }), color: 'warning', icon: 'i-heroicons-exclamation-triangle' } as { label: string, color: ButtonProps['color'], icon: string }
  }
  return { label: t('in_stock'), color: 'success', icon: 'i-heroicons-check-circle' } as { label: string, color: ButtonProps['color'], icon: string }
})

// Both sections open, and both in the HTML: the specifications are what
// search engines and the page's .md twin read, so a closed or unmounted
// panel hid them (the store's request, 2026-11-03).
const PRODUCT_SECTIONS_OPEN = ['description', 'specifications']
const productAccordionItems = computed<AccordionItem[]>(() => [
  {
    label: t('description'),
    icon: 'i-heroicons-document-text',
    value: 'description',
  },
  {
    label: t('specifications'),
    icon: 'i-heroicons-cpu-chip',
    value: 'specifications',
  },
])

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

// No preload of the 1200x630 social card: no element on the page shows
// it, so it only competed with the gallery's own photograph, which asks
// for itself at fetchpriority=high (owner decision 2026-10-26).
useHead({
  meta: [
    {
      name: 'keywords',
      content: extractTranslated(product.value, 'seoKeywords', locale.value) || productTitle.value,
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
    reviews: productReviewsEnabled.value ? (productReviews.value?.results ?? []) : null,
    anonymousReviewer: t('reviews.anonymous'),
    reviewComment: review => extractTranslated(review, 'comment', locale.value),
  }))),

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
  <WebsidePageWrapper>
    <section
      v-if="product" id="product" class="md:mb-24"
    >
      <div
        class="
          mx-auto max-w-7xl
          sm:px-6
          md:pb-6
          lg:px-8
        "
      >
        <UBreadcrumb
          :items="items"
          :ui="{
            item: `
              text-primary-950
              dark:text-primary-50
            `,
            root: `
              text-xs
              md:text-base
            `,
          }"
          class="mb-5"
        />

        <div
          class="
            grid gap-6
            md:gap-8
            lg:grid-cols-2
          "
        >
          <WebsideProductImages :product="product" :product-name="productName" />

          <!-- min-w-0: below lg this is a grid item in an implicit ``auto``
               track, whose min-width:auto otherwise inflates the track to the
               min-content of the non-wrapping variant carousel (5 cards ≈
               600px) and blows the page out sideways on mobile. Zeroing it
               lets the carousel scroll inside the viewport instead. -->
          <div
            class="
              flex min-w-0 flex-col gap-4
              md:gap-6
            "
          >
            <div>
              <h1
                class="
                  text-2xl font-bold tracking-tight text-primary-950
                  sm:text-3xl
                  lg:text-4xl
                  dark:text-primary-50
                "
              >
                {{ productName }}
              </h1>

              <ProductRating
                v-if="productReviewsEnabled"
                :average="product.reviewAverage"
                :count="product.reviewCount"
                href="#reviews"
                verbose
                class="mt-2"
              />

              <UButton
                v-if="priceHistoryEnabled"
                :label="t('price_trend')"
                icon="i-lucide-chart-line"
                color="neutral"
                variant="link"
                size="sm"
                class="
                  mt-2 p-0
                  max-sm:min-h-11
                "
                aria-haspopup="dialog"
                @click="openPriceTrend"
              />

              <div class="mt-3 flex items-center gap-2">
                <UBadge
                  :color="stockStatus.color"
                  :icon="stockStatus.icon"
                  size="lg"
                  variant="soft"
                >
                  {{ stockStatus.label }}
                </UBadge>

                <UBadge
                  v-if="announcement"
                  color="info"
                  size="lg"
                  variant="soft"
                >
                  -{{ announcement.percent }}%
                </UBadge>
              </div>

              <!-- The store's dispatch cutoff, under the stock badge it
                   follows from. Renders nothing without one, or when the
                   product has no stock to dispatch. -->
              <p
                v-if="dispatchCutoff"
                class="
                  mt-2 flex items-center gap-2 text-sm text-primary-700
                  dark:text-primary-300
                "
              >
                <UIcon
                  name="i-heroicons-truck"
                  class="size-5 shrink-0"
                  aria-hidden="true"
                />
                {{ t('dispatch_before', { time: dispatchCutoff }) }}
              </p>
            </div>

            <USeparator />

            <div class="flex flex-wrap items-end gap-4">
              <div class="flex flex-col">
                <span
                  class="
                    bg-linear-to-r from-neutral-600 to-secondary-900
                    bg-clip-text text-3xl font-bold text-transparent
                    sm:text-4xl
                    dark:from-neutral-400 dark:to-secondary-400
                  "
                >
                  {{ formatProductPrice(displayFinalPrice) }}
                </span>

                <ProductPriorPrice
                  v-if="announcement"
                  :price="announcement.priorPrice"
                  class="
                    text-lg text-gray-500
                    dark:text-gray-200
                  "
                />

                <span
                  v-else-if="wasPrice"
                  class="
                    text-lg text-gray-500 line-through
                    dark:text-gray-200
                  "
                >
                  {{ formatProductPrice(wasPrice) }}
                </span>

                <span
                  class="
                    text-xs text-gray-500
                    dark:text-gray-400
                  "
                >
                  {{ t('vat_included') }}
                </span>
              </div>
            </div>

            <!-- Variant selectors (colour / memory / …). Renders nothing
                 unless the product belongs to a variant group. -->
            <WebsideProductVariantSelector v-if="product" :product="product" />

            <!-- Promotions that apply to THIS product, resolved by
                 Django against the same scope/exclusion rules the cart
                 engine uses. Sits with the other value messaging, right
                 above add-to-cart: an automatic offer is otherwise
                 invisible until the cart already qualifies for it.
                 Renders nothing when the store has promotions off or
                 nothing touches this product. -->
            <WebsideProductOffers v-if="product?.id" :product-id="product.id" />

            <!-- Loyalty Points Badge (logged in) / Guest CTA -->
            <WebsideLoyaltyPointsBadge
              v-if="loggedIn && product?.id"
              :product-id="product.id"
            />
            <WebsideProductGuestLoyaltyCTA
              v-else-if="product"
              :potential-points="product.potentialPoints"
            />

            <USeparator />

            <div class="flex flex-wrap items-center gap-3">
              <ClientOnly>
                <UButton
                  v-if="isSupported"
                  :disabled="!isSupported"
                  :title="t('share')"
                  color="neutral"
                  variant="ghost"
                  size="lg"
                  icon="i-heroicons-share"
                  class="max-sm:min-h-11"
                  @click="startShare"
                >
                  {{ t('share') }}
                </UButton>
                <ShareLinks
                  v-else
                  :title="shareOptions.title"
                  :url="shareOptions.url"
                  size="lg"
                  variant="ghost"
                />
                <template #fallback>
                  <USkeleton class="h-9 w-full max-w-34" />
                </template>
              </ClientOnly>

              <WebsideButtonProductAddToFavourite
                :favourite-id="favouriteId"
                :product-id="product?.id"
                :product-name="productName ?? ''"
                :user-id="user?.id"
                class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
              />
            </div>

            <USeparator v-if="cartEnabled" />

            <div
              v-if="cartEnabled"
              ref="buyRow"
              class="
                flex items-center gap-4
                sm:flex-row
              "
            >
              <!-- No quantity for a product that cannot be bought. -->
              <div
                v-if="productStock > 0"
                class="flex h-full"
              >
                <label
                  class="sr-only mb-2 text-sm font-medium" for="quantity"
                >
                  {{ t('qty') }}
                </label>
                <UInputNumber
                  id="quantity"
                  v-model="selectorQuantity"
                  class="h-full"
                  :min="1"
                  :max="product?.stock"
                  :increment="{ class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
                  :decrement="{ class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
                  :ui="{
                    root: 'h-full',
                    base: 'h-full',
                  }"
                />
              </div>

              <div class="flex size-full">
                <label class="sr-only mb-2 block text-sm font-medium opacity-0">
                  {{ t('add_to_cart') }}
                </label>
                <WebsideButtonProductAddToCart
                  :product="product"
                  :quantity="selectorQuantity || 1"
                  :text="t('add_to_cart')"
                  class="
                    w-full
                    max-sm:min-h-11
                  "
                />
              </div>
            </div>

            <LegalGuaranteeReminder />

            <WebsideProductAssurances
              :rows="assurances.rows.value"
              :label="assurances.label.value"
            />

            <!-- The assurances box states the same threshold, so it stands in
                 for this notice. -->
            <WebsideShippingFreeShippingNotice v-if="cartEnabled && !assurances.coversFreeShipping.value" />

            <!-- Out-of-stock subscribers: let the shopper opt into a
                 restock email. The backend ProductAlert infra handles
                 one-shot delivery + dedupe per user/email+kind. -->
            <WebsideProductNotifyMe
              v-if="productAlertsEnabled && productStock === 0 && product?.id"
              :product-id="product.id"
              kind="restock"
            />

            <!-- Out of stock is a dead end: rescue it right where the
                 shopper learns the news, with the engine's
                 ``out_of_stock`` slot (curated replacements first). -->
            <LazyWebsideProductSuggestions
              v-if="suggestionsEnabled && productStock === 0 && product?.id"
              surface="out_of_stock"
              :seed-id="product.id"
              hydrate-on-visible
            />

            <!-- Price-drop subscribers: independent of stock — a shopper
                 may want to watch the price even for out-of-stock items.
                 Target price is validated below the current final price
                 so the alert doesn't fire immediately.
                 Gated on ``product.priceDropAlertsEnabled``: admins opt
                 individual SKUs into the feature (default off) so we
                 don't promise an alert we can't honour for products
                 whose pricing is too volatile or manually managed. -->
            <WebsideProductNotifyMe
              v-if="productAlertsEnabled && product?.id && product?.priceDropAlertsEnabled && (product?.finalPrice ?? 0) > 0"
              :product-id="product.id"
              kind="price_drop"
              :current-price="product.finalPrice"
            />

            <USeparator class="my-2" />

            <UAccordion
              :items="productAccordionItems"
              :default-value="PRODUCT_SECTIONS_OPEN"
              type="multiple"
              :unmount-on-hide="false"
              class="w-full"
            >
              <template #body="{ item }">
                <WebsideProductDescriptionPanel
                  v-if="item.value === 'description'"
                  :html="sanitizedDescription"
                  :embedded-videos="product?.embeddedVideos ?? []"
                />
                <WebsideProductSpecificationsPanel
                  v-else-if="item.value === 'specifications'"
                  :specifications="productSpecifications"
                />
              </template>
            </UAccordion>

            <!-- Who makes it and its warnings (EU 2023/988 art. 19): on
                 its own and open, below the description. -->
            <template v-if="product.productSafety">
              <USeparator />
              <ProductSafety
                :safety="product.productSafety"
                :embedded-videos="product.embeddedVideos"
              />
            </template>
          </div>
        </div>

        <!-- Product-page suggestions. SSR-rendered from a Nitro-cached
             payload, hydrated on scroll so the impression is reported
             only when the strip is actually seen. The out-of-stock
             slot above replaces it for a product that cannot be bought. -->
        <LazyWebsideProductSuggestions
          v-if="suggestionsEnabled && productStock > 0 && product?.id"
          surface="pdp"
          :seed-id="product.id"
          hydrate-on-visible
          class="mt-10"
        />

        <USeparator v-if="productReviewsEnabled" class="my-10" />

        <ProductReviewsSection
          v-if="productReviewsEnabled"
          :product="product"
          :product-name="productName"
          :first-page="productReviews"
          @changed="onReviewChanged"
        />
      </div>

      <!-- As tall as what covers the screen's bottom edge under the sticky
           bar, for the buy row's `rootMargin` to measure. -->
      <div
        v-if="stickyAddToCartEnabled"
        ref="dockFloor"
        data-slot="dock-floor"
        aria-hidden="true"
        class="
          pointer-events-none invisible fixed bottom-0 left-0 h-(--dock-floor)
          w-0
        "
      />

      <!-- Docked edge to edge (`--dock-*` in app/assets/css/main.css):
           right on the tab bar when the store shows one, else on the
           screen's edge (or the floating funding strip) with the rest of
           the bottom inset padded inside it, at every width; the
           assistant stacks above it. It used to sit 72px up below `md`
           and at the bottom from it, so between 768 and 1023px the tab
           bar covered it, and with no tab bar it floated for nothing. -->
      <div
        v-if="stickyAddToCartEnabled && showStickyAddToCart"
        data-dock="bar"
        data-dock-flush
        class="
          fixed inset-x-0 bottom-(--dock-floor) z-40 flex
          h-[calc(var(--dock-bar-height)+var(--dock-floor-pad))] items-center
          border-t border-gray-200 bg-white/95 px-4 pb-(--dock-floor-pad)
          shadow-lg backdrop-blur-sm
          dark:border-gray-700 dark:bg-gray-900/95
        "
      >
        <div
          class="
            mx-auto flex w-full max-w-7xl items-center justify-between gap-4
          "
        >
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <WebsideProductImage
              v-if="productImages && productImages[0]"
              :key="product?.id"
              :image="productImages[0]"
              alt=""
              :width="64"
              :height="64"
              class="size-12 shrink-0 rounded-lg object-contain"
            />
            <div class="min-w-0 flex-1">
              <h3 class="truncate text-sm font-medium">
                {{ productName }}
              </h3>
              <div class="flex items-center gap-2">
                <span
                  class="
                    text-lg font-bold text-primary-600
                    dark:text-primary-400
                  "
                >
                  {{ formatProductPrice(displayFinalPrice) }}
                </span>
                <UBadge
                  v-if="lowStockCount"
                  :color="stockStatus.color"
                  size="sm"
                  variant="soft"
                >
                  {{ stockStatus.label }}
                </UBadge>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <div
              v-if="productStock > 0"
              class="
                hidden items-center gap-1
                sm:flex
              "
            >
              <UButton
                icon="i-heroicons-minus"
                :aria-label="t('decrease_quantity')"
                color="neutral"
                variant="ghost"
                size="sm"
                :disabled="selectorQuantity <= 1"
                @click="decrementQuantity"
              />
              <span class="min-w-8 text-center text-sm font-medium">
                {{ selectorQuantity }}
              </span>
              <UButton
                icon="i-heroicons-plus"
                :aria-label="t('increase_quantity')"
                color="neutral"
                variant="ghost"
                size="sm"
                :disabled="selectorQuantity >= productStock"
                @click="incrementQuantity"
              />
            </div>

            <WebsideButtonProductAddToCart
              :product="product"
              :quantity="selectorQuantity || 1"
              :text="t('add_to_cart')"
              size="xl"
              class="max-sm:min-h-11"
            />
          </div>
        </div>
      </div>
    </section>

    <LazyProductPriceTrendDialog
      v-if="priceTrend.mounted && product"
      v-model:open="priceTrend.open"
      :product-id="product.id"
      :product-name="productName"
    />
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  breadcrumb:
    items:
      products:
        label: Προϊόντα
  product_id: Αναγνωριστικό προϊόντος
  qty: Ποσότητα
  decrease_quantity: Μείωση ποσότητας
  increase_quantity: Αύξηση ποσότητας
  share: Μοιράσου το
  max_quantity_reached: Επιτεύχθηκε η μέγιστη ποσότητα
  reviews:
    anonymous: Ανώνυμος πελάτης
  weight: Βάρος
  description: Περιγραφή
  specifications: Προδιαγραφές
  no_description_available: Δεν υπάρχει διαθέσιμη περιγραφή
  no_specifications_available: Δεν υπάρχουν διαθέσιμες προδιαγραφές
  add_to_cart: Στο καλάθι
  out_of_stock: Μη διαθέσιμο
  low_stock: Χαμηλό απόθεμα ({count})
  in_stock: Διαθέσιμο
  dispatch_before: "Παράγγειλε πριν τις {time} (ώρα Ελλάδας) και αποστέλλεται την ίδια εργάσιμη"
  vat_included: Περιλαμβάνει ΦΠΑ
  price_trend: Εξέλιξη τιμής
en:
  breadcrumb:
    items:
      products:
        label: Products
  product_id: Product ID
  qty: Quantity
  decrease_quantity: Decrease quantity
  increase_quantity: Increase quantity
  share: Share it
  max_quantity_reached: Maximum quantity reached
  reviews:
    anonymous: Anonymous shopper
  weight: Weight
  description: Description
  specifications: Specifications
  no_description_available: No description available
  no_specifications_available: No specifications available
  add_to_cart: Add to cart
  out_of_stock: Unavailable
  low_stock: Low stock ({count})
  in_stock: In stock
  dispatch_before: "Order before {time} Greek time and it ships the same business day"
  vat_included: VAT included
  price_trend: Price history
</i18n>
