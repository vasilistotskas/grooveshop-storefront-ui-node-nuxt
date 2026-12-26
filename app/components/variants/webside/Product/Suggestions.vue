<script lang="ts" setup>
const cartEnabled = useStoreFeature('cart')

const props = defineProps<{
  /**
   * Which slot the engine answers for. Selects the merchant's chain,
   * limit and minimum fill for this placement.
   */
  surface: SurfaceEnum
  /**
   * The product the shopper is looking at. Without one (and without
   * ``seedIds``) the strip asks for the surface's store-wide answer —
   * the empty cart.
   */
  seedId?: number
  /**
   * The basket the engine answers for — the cart page passes the cart's
   * product ids. An empty list asks nothing.
   */
  seedIds?: readonly number[]
  /**
   * Override the slot's limit (capped at 12 by the API).
   */
  limit?: number
  /**
   * Hide the section heading where the surrounding layout already
   * gives the strip enough context.
   */
  hideTitle?: boolean
}>()

const { t, locale } = useStoreI18n('components/variants/webside/Product/Suggestions')
const { productUrl } = useUrls()
// Off, reviews are gone everywhere — the stars on a card with them.
const productReviewsEnabled = useStoreFeature('productReviews')
const { $i18n } = useNuxtApp()
const { user } = useUserSession()
const { getFavouriteIdByProductId } = useUserStore()

type Tile = { product: Product, reason: RecommendationReason }

// `Product.name` lives under `translations.<locale>`, as on every
// parler model — the same reader as Product/Card.
const productName = (product: Product) =>
  extractTranslated(product, 'name', locale.value) ?? ''

const { data, onCardClick } = useProductSuggestions(props)

const tiles = computed<Tile[]>(() =>
  (data.value?.items ?? []).map(item => ({ product: item.product, reason: item.reason })))
const hasItems = computed(() => tiles.value.length > 0)
const titleId = `product-suggestions-${props.surface}`

// The relation type is the more specific label when a merchant set
// one ("Goes well with"); otherwise the strategy that produced it.
// Keyed by enum, never free text, so the storefront owns the wording.
const reasonLabel = (reason: RecommendationReason) =>
  reason.relationType
    ? t(`relation.${reason.relationType}`)
    : t(`strategy.${reason.strategy}`)

// Wholesale price hydration — the same client-only swap as
// Product/Card; the cached, anonymous HTML never carries a
// per-customer price.
const { register: registerB2BPrice, pricingOf } = useB2BPricing()
watch(tiles, (items) => {
  registerB2BPrice(items.map(tile => tile.product.id))
}, { immediate: true })
const displayPrice = (product: Product) => pricingOf(product.id, product).price
const wasPrice = (product: Product) => pricingOf(product.id, product).wasPrice
const announcement = (product: Product) => pricingOf(product.id, product).announcement
const perUnit = (product: Product) => pricingOf(product.id, product).perUnit

// Two tiles per view on a phone (as the catalogue grid), three on a
// tablet, four on desktop, with a peek of the next; arrows only where
// there is a pointer, drawn inside the viewport so the page's content
// frame is never overrun. One mobile-first config — no user-agent
// branching, so the layout stays right in device emulation where the
// UA says "desktop" at 375px.
const carouselUI = {
  root: 'w-full max-w-full',
  viewport: 'overflow-hidden w-full',
  container: 'flex w-full items-stretch',
  item: `
    min-w-0 shrink-0 grow-0 basis-1/2 h-full
    md:basis-1/3
    lg:basis-1/4
  `,
  prev: 'hidden md:inline-flex start-2 sm:start-2',
  next: 'hidden md:inline-flex end-2 sm:end-2',
}
const arrowButton = {
  color: 'neutral',
  variant: 'solid',
  size: 'lg',
  square: true,
} as const

const selectItem = useItemListTracking(() => titleId, () => 'Product suggestions', () => tiles.value.map(tile => tile.product), () => 0)
</script>

<template>
  <section
    v-if="hasItems"
    ref="suggestionStrip"
    :aria-labelledby="hideTitle ? undefined : titleId"
    :aria-label="hideTitle ? t(`title.${surface}`) : undefined"
    class="w-full max-w-full space-y-4"
  >
    <header v-if="!hideTitle" class="flex items-center justify-between gap-3">
      <h2
        :id="titleId"
        class="
          text-2xl font-bold text-neutral-950
          dark:text-neutral-50
        "
      >
        {{ t(`title.${surface}`) }}
      </h2>
    </header>

    <LazyUCarousel
      ref="listElement"
      v-slot="{ item, index }"
      :items="tiles"
      :ui="carouselUI"
      arrows
      :prev="arrowButton"
      :next="arrowButton"
      align="start"
      contain-scroll="trimSnaps"
      class="w-full max-w-full"
    >
      <article
        class="group flex h-full flex-col gap-2"
        @click.capture="onCardClick(index)"
      >
        <div
          class="
            relative aspect-square overflow-hidden rounded-xl bg-neutral-100
            dark:bg-neutral-800
          "
        >
          <NuxtLinkLocale
            :to="{ path: productUrl(item.product.id, item.product.slug) }"
            :aria-label="`${t('view_product')}: ${productName(item.product)}`"
            class="block size-full"
            @click="selectItem(index)"
          >
            <ImgWithFallback
              :src="item.product.mainImagePath || undefined"
              :alt="productName(item.product)"
              :width="320"
              :height="320"
              fit="contain"
              :background="'transparent'"
              sizes="xs:50vw md:33vw lg:25vw xl:300px"
              densities="x1 x2"
              loading="lazy"
              class="
                size-full object-contain transition-transform duration-200
                group-hover:scale-105
              "
            />
          </NuxtLinkLocale>
          <div class="absolute top-2 right-2">
            <LazyWebsideButtonProductAddToFavourite
              :product-id="item.product.id"
              :product-name="productName(item.product)"
              :user-id="user?.id"
              :favourite-id="getFavouriteIdByProductId(item.product.id)"
              size="sm"
              class="
                relative
                after:absolute after:-inset-2
              "
            />
          </div>
          <div
            v-if="cartEnabled"
            class="absolute right-0 bottom-0"
          >
            <!-- 36px, with a 44px hit area: the ::after grows up and to
                 the left only, since the picture clips what passes its
                 corner. -->
            <LazyWebsideButtonProductAddToCart
              :product="item.product"
              :quantity="1"
              :text="t('add_to_cart')"
              size="lg"
              icon-only
              class="
                relative
                after:absolute after:-top-2 after:right-0 after:bottom-0
                after:-left-2
              "
            />
          </div>
        </div>

        <p
          v-if="item.reason"
          class="
            text-xs text-neutral-600
            dark:text-neutral-400
          "
        >
          {{ reasonLabel(item.reason) }}
        </p>

        <NuxtLinkLocale
          :to="{ path: productUrl(item.product.id, item.product.slug) }"
          class="group/link"
          @click="selectItem(index)"
        >
          <h3
            class="
              line-clamp-2 text-sm leading-snug font-semibold text-neutral-950
              transition-colors
              group-hover/link:text-primary-600
              dark:text-neutral-50
              dark:group-hover/link:text-primary-400
            "
          >
            {{ productName(item.product) }}
          </h3>
        </NuxtLinkLocale>

        <ProductRating
          v-if="productReviewsEnabled"
          :average="item.product.reviewAverage"
          :count="item.product.reviewCount"
        />

        <div class="mt-auto flex items-baseline gap-2">
          <ProductPriorPrice
            v-if="announcement(item.product)"
            :price="announcement(item.product)!.priorPrice"
            class="
              text-xs text-neutral-600
              dark:text-neutral-400
            "
          />
          <span
            v-else-if="wasPrice(item.product)"
            class="
              text-xs text-neutral-600 line-through
              dark:text-neutral-400
            "
          >
            {{ $i18n.n(wasPrice(item.product)!, 'currency') }}
          </span>
          <span
            class="
              text-base font-bold text-neutral-950
              dark:text-neutral-50
            "
          >
            {{ $i18n.n(displayPrice(item.product), 'currency') }}
          </span>
        </div>
        <ProductPricePerUnit
          v-if="perUnit(item.product)"
          :amount="perUnit(item.product)!.amount"
          :prior-amount="perUnit(item.product)!.priorAmount"
          :per="perUnit(item.product)!.per"
          prior-class="text-xs text-neutral-600 dark:text-neutral-400"
          class="
            text-base text-neutral-950
            dark:text-neutral-50
          "
        />
      </article>
    </LazyUCarousel>
  </section>
</template>

<i18n lang="yaml">
el:
  add_to_cart: "Στο καλάθι"
  view_product: "Προβολή προϊόντος"
  title:
    pdp: "Μπορεί να σου αρέσουν"
    cart: "Πρόσθεσε στην παραγγελία σου"
    out_of_stock: "Διαθέσιμες εναλλακτικές"
    empty_cart: "Δημοφιλή προϊόντα"
    order_email: "Μπορεί να σε ενδιαφέρουν"
  relation:
    similar: "Παρόμοιο"
    complementary: "Ταιριάζει με"
    accessory: "Αξεσουάρ"
    replacement: "Αντικατάσταση"
    bundle: "Πακέτο"
  strategy:
    curated: "Επιλογή του καταστήματος"
    variant_group: "Άλλη παραλλαγή"
    category: "Ίδια κατηγορία"
    attributes: "Παρόμοια χαρακτηριστικά"
    co_purchase: "Αγοράζονται μαζί"
    popular: "Δημοφιλές"
en:
  add_to_cart: "Add to cart"
  view_product: "View product"
  title:
    pdp: "You may also like"
    cart: "Complete your order"
    out_of_stock: "Available alternatives"
    empty_cart: "Popular products"
    order_email: "You might be interested in"
  relation:
    similar: "Similar"
    complementary: "Goes well with"
    accessory: "Accessory"
    replacement: "Replacement"
    bundle: "Bundle"
  strategy:
    curated: "Store pick"
    variant_group: "Another variant"
    category: "Same category"
    attributes: "Similar features"
    co_purchase: "Bought together"
    popular: "Popular"
</i18n>
