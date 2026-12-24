<script lang="ts" setup>
import type { AccordionItem, TabsItem } from '#ui/types'

const { t, locale, n } = useStoreI18n('components/Storefront/ProductDetail')
const route = useRoute(`products-id-slug___${locale.value}`)

const { isMobileOrTablet } = useDevice()
// A browse-only store takes no orders: no quantity, no add-to-cart, no
// sticky buy bar, no free-shipping meter. Prices and product info stay.
const cartEnabled = useStoreFeature('cart')
const stickyAddToCartPreferred = useStorePreference('stickyAddToCart')
const stickyAddToCartEnabled = computed(() => cartEnabled.value && stickyAddToCartPreferred.value)
const productAlertsEnabled = useStoreFeature('productAlerts')
const suggestionsEnabled = useStoreFeature('productSuggestions')
const priceHistoryEnabled = useStoreFeature('priceHistory')
const tenantStore = useTenantStore()

const { user } = useUserSession()

const { dateLocale } = useDateLocale()
const localePath = useLocalePath()
const siteConfig = useSiteConfig()
const { productUrl } = useUrls()
const { declare, canonicalUrl } = useDocumentLocales()
const cartStore = useCartStore()

const selectorQuantity = ref(1)

const productId = String(route.params.id)

// The sticky bar takes over once the buy row has scrolled up out of
// view — not merely off-screen: on a phone the row starts below the
// fold, under the photograph, and the bar must not cover it there.
const buyRow = useTemplateRef<HTMLElement>('buyRow')
const { bottom: buyRowBottom } = useElementBounding(buyRow)
const showStickyAddToCart = computed(() => buyRowBottom.value < 0)

// Where the product sits in the catalogue (Home › Charging › Power banks
// › the product): the breadcrumb and the structured data's category.
// Started beside the product's own requests.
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

// The canonical and the hreflang set are built from the product's OWN
// id+slug (useDocumentLocales -> setupPageHeader), in the tenant's own
// origin, and name only the locales the product is written in.
declare(
  translatedLocales(product.value?.translations, 'name'),
  productUrl(product.value!.id, product.value!.slug),
)

const breadcrumb = computed(() => [...parentCrumbs.value, { label: productName.value }])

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

/**
 * The stock line under the variants. The dot carries the status colour
 * (a fill); the words stay in the default text colour, since the status
 * colours do not reach AA as text.
 */
const stockLine = computed(() => {
  if (productStock.value <= 0) return { label: t('out_of_stock'), dot: 'bg-error' }
  const left = product.value ? lowStockLeft(product.value) : null
  if (left) return { label: t('low_stock', { count: left }, left), dot: 'bg-warning' }
  return { label: t('in_stock'), dot: 'bg-success' }
})

/** What the announced reduction saves against its prior price, beside the struck price. */
const saving = computed(() =>
  announcement.value && displayFinalPrice.value !== undefined
    ? announcement.value.priorPrice - displayFinalPrice.value
    : 0,
)

const priceDropOffered = computed(() =>
  productAlertsEnabled.value
  && !!product.value?.priceDropAlertsEnabled
  && (product.value ? productCurrentPrice(product.value) : 0) > 0,
)

/**
 * The alerts dialog, mounted on its first open. The shopper's alerts are
 * one read per page (`useProductActiveAlert`): unless a sold-out card on
 * the page has read them already, they are read then.
 */
const notify = reactive({ mounted: false, open: false, kind: 'restock' as ProductAlertKindEnum })

// The price trend dialog, mounted on its first open like the alerts one:
// its body asks for the history only then.
const priceTrend = reactive({ mounted: false, open: false })
function openPriceTrend() {
  priceTrend.mounted = true
  priceTrend.open = true
}
function openNotify(kind: ProductAlertKindEnum) {
  notify.kind = kind
  notify.mounted = true
  notify.open = true
}

// TabsItem's value may be a number, AccordionItem's may not: two lists.
const productTabs = computed<TabsItem[]>(() => [
  { label: t('description'), value: 'description', slot: 'description' },
  { label: t('specifications'), value: 'specifications', slot: 'specifications' },
])
const productAccordionItems = computed<AccordionItem[]>(() => [
  { label: t('description'), value: 'description' },
  { label: t('specifications'), value: 'specifications' },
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
    reviews: productReviewsEnabled.value ? (productReviews.value?.results ?? []) : null,
    anonymousReviewer: t('reviews.anonymous'),
    reviewComment: review => extractTranslated(review, 'comment', locale.value),
  }))),

  // The trail the page shows.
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
  <!-- `data-action-bar` tells the footer to keep its last line clear of
       the sticky buy bar (Chrome/Footer.vue). -->
  <div
    v-if="product"
    :data-action-bar="stickyAddToCartEnabled ? '' : undefined"
  >
    <UContainer
      class="
        pt-6
        max-sm:hidden
      "
    >
      <PageBreadcrumb :items="breadcrumb" />
    </UContainer>

    <!-- The two columns of a product page: what it looks like, and
         everything needed to decide. -->
    <UContainer
      class="
        pb-14
        sm:pt-6
        lg:pb-22
      "
    >
      <div
        class="
          grid gap-5
          lg:grid-cols-[7fr_5fr] lg:gap-16
        "
      >
        <ProductImages
          :product="product"
          :product-name="productName"
        />

        <!-- min-w-0: below lg this is a grid item in an implicit `auto`
             track, whose min-width:auto otherwise inflates the track to
             the min-content of its widest row and blows the page out
             sideways on a phone. -->
        <div
          class="
            flex min-w-0 flex-col gap-5.5
            lg:sticky lg:top-24 lg:self-start
          "
        >
          <div class="flex flex-col gap-2.5">
            <p
              v-if="product.brandName"
              class="text-xs font-bold tracking-[0.08em] text-muted uppercase"
            >
              {{ product.brandName }}
            </p>

            <h1
              class="
                font-display text-[1.875rem]/[1.08] font-bold tracking-[-0.02em]
                text-balance text-highlighted
                lg:text-[2.5rem]/[1.08]
              "
            >
              {{ productName }}
            </h1>

            <div
              v-if="productReviewsEnabled || priceHistoryEnabled"
              class="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              <ProductRating
                v-if="productReviewsEnabled"
                :average="product.reviewAverage"
                :count="product.reviewCount"
                href="#reviews"
                verbose
              />
              <UButton
                v-if="priceHistoryEnabled"
                :label="t('price_trend')"
                icon="i-lucide-chart-line"
                color="neutral"
                variant="link"
                size="sm"
                class="
                  p-0
                  max-sm:min-h-11
                "
                aria-haspopup="dialog"
                @click="openPriceTrend"
              />
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center gap-3">
              <div class="flex flex-wrap items-baseline gap-x-2">
                <span
                  class="
                    font-mono text-[1.875rem] font-bold text-highlighted
                    tabular-nums
                    lg:text-4xl
                  "
                >
                  {{ formatProductPrice(displayFinalPrice) }}
                </span>
                <ProductPriorPrice
                  v-if="announcement"
                  :price="announcement.priorPrice"
                  class="
                    font-mono text-[1.4375rem] text-muted tabular-nums
                    lg:text-[1.6875rem]
                  "
                />
                <s
                  v-else-if="wasPrice"
                  class="
                    font-mono text-[1.4375rem] text-muted tabular-nums
                    lg:text-[1.6875rem]
                  "
                >
                  {{ formatProductPrice(wasPrice) }}
                </s>
              </div>
              <UBadge
                v-if="saving > 0"
                :label="t('save', { amount: formatProductPrice(saving) })"
                color="neutral"
                class="bg-volt text-on-volt"
              />
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[0.8125rem] text-muted">{{ t('vat_included') }}</span>
              <LoyaltyPointsBadge
                :product-id="product.id"
                :potential-points="product.potentialPoints"
              />
            </div>
          </div>

          <!-- Colour / length / capacity. Renders nothing unless the
               product belongs to a variant group. -->
          <ProductVariantSelector :product="product" />

          <div
            class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <p
              class="flex items-center gap-2 text-sm font-bold text-default"
            >
              <span
                class="size-2 rounded-full"
                :class="stockLine.dot"
              />
              {{ stockLine.label }}
            </p>
            <p
              v-if="dispatchCutoff"
              class="text-sm text-toned"
            >
              {{ t('dispatch_before', { time: dispatchCutoff }) }}
            </p>
            <!-- Out of stock is a dead end; the restock alert is offered
                 where the shopper learns the news. -->
            <UButton
              v-if="productAlertsEnabled && productStock === 0"
              :label="t('notify_me')"
              icon="i-lucide-bell"
              color="neutral"
              variant="outline"
              size="sm"
              class="max-sm:min-h-11"
              @click="openNotify('restock')"
            />
          </div>

          <div
            ref="buyRow"
            class="flex flex-wrap items-stretch gap-2.5"
          >
            <template v-if="cartEnabled">
              <!-- No quantity for a product that cannot be bought. -->
              <template v-if="productStock > 0">
                <label
                  class="sr-only"
                  for="quantity"
                >{{ t('qty') }}</label>
                <UInputNumber
                  id="quantity"
                  v-model="selectorQuantity"
                  :min="1"
                  :max="product.stock"
                  :increment="{ color: 'neutral', variant: 'ghost', size: 'md', class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
                  :decrement="{ color: 'neutral', variant: 'ghost', size: 'md', class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
                  :ui="{
                    root: 'w-32 shrink-0',
                    base: `
                      h-13 rounded-full bg-default text-center font-mono
                      font-bold
                    `,
                  }"
                />
              </template>
              <ButtonProductAddToCart
                :product="product"
                :quantity="selectorQuantity || 1"
                :text="t('add_to_cart')"
                size="lg"
                :class="[
                  'min-h-13 min-w-0 flex-1',
                  // On a phone the stepper (128px) and the favourite leave this
                  // button about 144px, which «Στο καλάθι» and its icon do not
                  // fit on one line: it takes a row of its own under them.
                  productStock > 0 && 'max-sm:order-last max-sm:basis-full',
                ]"
              />
            </template>
            <ButtonProductAddToFavourite
              :favourite-id="favouriteId"
              :product-id="product.id"
              :product-name="productName ?? ''"
              :user-id="user?.id"
              size="lg"
              variant="outline"
              square
              class="max-sm:min-h-11 max-sm:min-w-11"
            />
          </div>

          <LegalGuaranteeReminder />

          <ProductAssurances
            :rows="assurances.rows.value"
            :label="assurances.label.value"
          />

          <!-- The cart is per visitor and this page is cached. A visitor
               without a cart is 0 € into the threshold. The assurances box
               states the same threshold, so it stands in for this notice. -->
          <ClientOnly>
            <ShippingFreeShippingNotice v-if="cartEnabled && cartStore.loaded && !assurances.coversFreeShipping.value" />
          </ClientOnly>

          <!-- Promotions that apply to THIS product, resolved by Django
               against the same rules the cart engine uses. BELOW the buy
               controls: nothing in the panel is worth the primary action
               of the page (test/unit/source-rules/buy-box-order.spec.ts). -->
          <ProductOffers :product-id="product.id" />

          <div class="flex flex-wrap gap-2">
            <ClientOnly>
              <UButton
                v-if="isSupported"
                :label="t('share')"
                icon="i-lucide-share-2"
                color="neutral"
                variant="ghost"
                size="sm"
                class="max-sm:min-h-11"
                @click="startShare"
              />
              <ShareLinks
                v-else
                :title="shareOptions.title"
                :url="shareOptions.url"
                size="sm"
                variant="ghost"
              />
            </ClientOnly>
            <!-- Price-drop alerts are opt-in per product: the merchant
                 chooses which products can promise one. -->
            <UButton
              v-if="priceDropOffered"
              :label="t('price_drop_alert')"
              icon="i-lucide-bell"
              color="neutral"
              variant="ghost"
              size="sm"
              class="max-sm:min-h-11"
              @click="openNotify('price_drop')"
            />
          </div>
        </div>
      </div>
    </UContainer>

    <!-- Desk: tabs on a white band, the description beside the
         specifications. Phone: the same as an accordion on the ground. -->
    <PageSectionBand v-if="!isMobileOrTablet">
      <UTabs
        :items="productTabs"
        default-value="description"
        color="neutral"
        variant="link"
        :unmount-on-hide="false"
        class="w-full gap-8"
        :ui="{
          list: 'gap-7 p-0',
          trigger: 'h-10 px-1 py-0 text-[0.9375rem] font-semibold',
          indicator: 'h-0.5',
        }"
      >
        <template #description>
          <div
            class="grid gap-16"
            :class="productSpecifications.length ? 'grid-cols-[1.2fr_1fr]' : undefined"
          >
            <ProductDescriptionPanel
              :html="sanitizedDescription"
              :embedded-videos="product?.embeddedVideos ?? []"
            />
            <ProductSpecificationsPanel
              v-if="productSpecifications.length"
              :specifications="productSpecifications"
            />
          </div>
        </template>
        <template #specifications>
          <div class="max-w-3xl">
            <ProductSpecificationsPanel :specifications="productSpecifications" />
          </div>
        </template>
      </UTabs>
    </PageSectionBand>
    <UContainer
      v-else
      class="pt-8"
    >
      <UAccordion
        :items="productAccordionItems"
        default-value="description"
        type="single"
        :unmount-on-hide="false"
        :ui="{
          root: 'border-t border-default',
          item: 'border-b border-default',
          trigger: 'py-4.5 text-base font-bold text-highlighted',
          body: 'pb-4.5',
        }"
      >
        <template #body="{ item }">
          <ProductDescriptionPanel
            v-if="item.value === 'description'"
            :html="sanitizedDescription"
            :embedded-videos="product?.embeddedVideos ?? []"
          />
          <ProductSpecificationsPanel
            v-else-if="item.value === 'specifications'"
            :specifications="productSpecifications"
          />
        </template>
      </UAccordion>
    </UContainer>

    <!-- Who makes it and its warnings (EU 2023/988 art. 19): on its own,
         open, below the description's tabs or accordion. -->
    <UContainer
      v-if="product.productSafety"
      class="
        pt-10 pb-8
        lg:pb-12
      "
    >
      <ProductSafety
        :safety="product.productSafety"
        :embedded-videos="product.embeddedVideos"
        class="max-w-3xl"
      />
    </UContainer>

    <PageSectionBand
      v-if="productReviewsEnabled"
      surface="muted"
    >
      <ProductReviewsSection
        :product="product"
        :product-name="productName"
        :first-page="productReviews"
        @changed="onReviewChanged"
      />
    </PageSectionBand>

    <!-- A product that cannot be bought gets replacements instead of
         related items; the engine's own slot decides which. -->
    <LazyProductSuggestions
      v-if="suggestionsEnabled"
      band
      :surface="productStock === 0 ? 'out_of_stock' : 'pdp'"
      :seed-id="product.id"
      hydrate-on-visible
    />

    <LazyProductPriceTrendDialog
      v-if="priceTrend.mounted"
      v-model:open="priceTrend.open"
      :product-id="product.id"
      :product-name="productName"
    />

    <LazyProductNotifyMe
      v-if="notify.mounted"
      v-model:open="notify.open"
      v-model:kind="notify.kind"
      :product-id="product.id"
      :product-name="productName"
      :product-image="product.mainImagePath"
      :sold-out="productStock === 0"
      :price-drop="priceDropOffered"
      :current-price="displayFinalPrice ?? null"
    />

    <!-- The buy bar that follows the shopper once the buy row has
         scrolled away: a floating card above the phone's tab bar, centred
         at the foot of a desktop. Client-only: it depends on the scroll
         position, which no cached anonymous render can know. -->
    <ClientOnly>
      <Transition
        enter-active-class="transition duration-200"
        enter-from-class="translate-y-[calc(100%+1.5rem)] opacity-0"
        leave-active-class="transition duration-150"
        leave-to-class="translate-y-[calc(100%+1.5rem)] opacity-0"
      >
        <div
          v-if="stickyAddToCartEnabled && showStickyAddToCart"
          data-dock="bar"
          class="
            fixed inset-x-3 bottom-[calc(var(--dock-base)+var(--dock-tabbar))]
            z-40 flex h-(--dock-bar-height) items-center gap-3
            rounded-[1.125rem] border border-default bg-default ps-4 pe-2.5
            shadow-(--ui-overlay-shadow)
            lg:inset-x-0 lg:mx-auto lg:w-xl
          "
        >
          <span
            class="
              hidden size-11 shrink-0 overflow-hidden rounded-[0.625rem]
              bg-elevated
              lg:block
            "
          >
            <ProductImage
              v-if="productImages?.[0]"
              :image="productImages[0]"
              alt=""
              :width="44"
              :height="44"
              class="size-full object-cover"
            />
          </span>
          <div class="flex min-w-0 flex-1 flex-col">
            <p class="truncate text-[0.8125rem] font-semibold text-highlighted">
              {{ productName }}
            </p>
            <p
              class="
                font-mono text-base font-bold text-highlighted tabular-nums
              "
            >
              {{ formatProductPrice(displayFinalPrice) }}
            </p>
          </div>
          <ButtonProductAddToCart
            :product="product"
            :quantity="selectorQuantity || 1"
            :text="t('add_to_cart')"
            size="md"
            :block="false"
            class="
              shrink-0
              max-sm:min-h-11
            "
          />
        </div>
      </Transition>
    </ClientOnly>
  </div>
</template>

<i18n lang="yaml">
el:
  breadcrumb:
    items:
      products:
        label: Προϊόντα
  qty: Ποσότητα
  share: Κοινοποίηση
  price_drop_alert: Ειδοποίηση πτώσης τιμής
  notify_me: Ειδοποίησέ με
  save: Κερδίζεις {amount}
  reviews:
    anonymous: Ανώνυμος πελάτης
  weight: Βάρος
  description: Περιγραφή
  specifications: Προδιαγραφές
  add_to_cart: Στο καλάθι
  out_of_stock: Εξαντλήθηκε
  low_stock: "Έμεινε μόνο {count} | Έμειναν μόνο {count}"
  in_stock: Διαθέσιμο
  dispatch_before: "Παράγγειλε πριν τις {time} (ώρα Ελλάδας) και αποστέλλεται την ίδια εργάσιμη"
  price_trend: Εξέλιξη τιμής
  vat_included: Με ΦΠΑ
en:
  breadcrumb:
    items:
      products:
        label: Products
  qty: Quantity
  share: Share
  price_drop_alert: Price-drop alert
  notify_me: Notify me
  save: Save {amount}
  reviews:
    anonymous: Anonymous shopper
  weight: Weight
  description: Description
  specifications: Specifications
  add_to_cart: Add to cart
  out_of_stock: Sold out
  low_stock: "Only {count} left | Only {count} left"
  in_stock: In stock
  dispatch_before: "Order before {time} Greek time and it ships the same business day"
  price_trend: Price history
  vat_included: VAT included
</i18n>
