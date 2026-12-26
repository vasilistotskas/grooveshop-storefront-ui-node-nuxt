<script lang="ts" setup>
import type { PropType } from 'vue'

/**
 * One product, wherever products are listed.
 *
 * Four things decide whether a shopper clicks: the photograph, what it
 * is, what it costs, and whether it is worth buying. So the card is the
 * photograph on a sunken tile, and under it the brand, the name, the
 * rating and the price — nothing boxed around them.
 *
 * The photograph carries one badge, by priority (sold out, the percentage
 * of an announced reduction, new); stock running low is a line under the
 * price, where the shopper is deciding. The buy button is ALWAYS visible, not revealed on hover —
 * a hover-only control does not exist on a touch screen: an "Add" pill
 * on the photograph from `sm` up, an icon button beside the price on a
 * phone, as the design draws them. A sold-out product offers the restock
 * alert in both places instead, when the store sends alerts.
 *
 * Renders only the fields the payload has: a product without a brand or
 * reviews shows no brand line or stars. Search hits carry the same
 * `brandName`, `reviewCount`, `createdAt` and `lowStockThreshold` as a
 * product, so a listing card is the home card.
 */
const props = defineProps({
  product: { type: Object as PropType<Product | ProductCard>, required: true },
  /**
   * The element the card renders as. `li` inside the `<ul>`/`<ol>` of a
   * listing, `div` inside a carousel or a grid that is not a list —
   * an `<li>` with no list parent is invalid markup and assistive
   * technology announces it as a list of one.
   */
  as: { type: String, required: false, default: 'li' },
  showAddToFavouriteButton: { type: Boolean, required: false, default: true },
  showAddToCartButton: { type: Boolean, required: false, default: true },
  imgWidth: { type: Number, required: false, default: 420 },
  imgHeight: { type: Number, required: false, default: 357 },
  imgLoading: {
    type: String as PropType<ImageLoading>,
    required: false,
    default: undefined,
    validator: (value: string) => ['lazy', 'eager'].includes(value),
  },
  /**
   * The first card of a listing is the page's LCP: its photograph is
   * preloaded and fetched at high priority. `preload` also sets the
   * priority of the preload link; the `<img>` takes `imgFetchPriority`.
   */
  imgFetchPriority: {
    type: String as PropType<'high' | 'low' | 'auto'>,
    required: false,
    default: undefined,
  },
  preload: { type: Boolean, required: false, default: false },
})

const emit = defineEmits<{
  (e: 'favourite-delete'): void
}>()

/**
 * How long a product reads as new. Long enough that a fortnightly
 * restock is still "new" when a shopper comes back, short enough that
 * the badge means something.
 */
// Off, reviews are gone everywhere — the stars on a card with them.
const productReviewsEnabled = useStoreFeature('productReviews')

const NEW_FOR_DAYS = 21

const localePath = useLocalePath()
const { productUrl } = useUrls()
const { t, locale } = useStoreI18n('components/Product/Card')
const { $i18n } = useNuxtApp()
const { user } = useUserSession()
const userStore = useUserStore()
const { getFavouriteIdByProductId } = userStore
const productAlertsEnabled = useStoreFeature('productAlerts')

const { product } = toRefs(props)
const selectProduct = useProductSelection()

// Search results (`ProductMeiliSearchResult`) carry the product's id in
// `master`; everything else carries it in `id`.
const productId = computed(() => {
  if ('master' in product.value && typeof product.value.master === 'number') {
    return product.value.master
  }
  return product.value.id
})

const productName = computed(() => {
  if (!product.value) return undefined
  if ('name' in product.value && typeof product.value.name === 'string') {
    return product.value.name
  }
  return extractTranslated(product.value, 'name', locale.value)
})

// `useUrls` returns locale-less route paths; the card linked every
// English shopper to the Greek product page.
const to = computed(() => localePath({ path: productUrl(productId.value, product.value.slug) }))

const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(productId, product)

const outOfStock = computed(() => (product.value?.stock ?? 0) <= 0)

const lowStockCount = computed(() => lowStockLeft(product.value))

// Sold out, with the store's alerts on: the way to hear when it is back.
const restockAlert = computed(() => outOfStock.value && productAlertsEnabled.value)

const isNew = computed(() => {
  const createdAt = (product.value as { createdAt?: string })?.createdAt
  if (!createdAt) return false
  const age = Date.now() - new Date(createdAt).getTime()
  return age >= 0 && age < NEW_FOR_DAYS * 24 * 60 * 60 * 1000
})

/**
 * The one thing worth saying in a corner of the photograph, most urgent
 * first: you cannot buy it, it is cheaper than usual, it is new.
 */
const badge = computed(() => {
  if (outOfStock.value) {
    return { label: t('sold_out'), color: 'neutral' as const, variant: 'soft' as const, class: undefined }
  }
  // Only an announced reduction names a percentage, computed from its
  // prior price; a product with none is not on offer as far as the
  // photograph says.
  if (announcement.value) {
    return {
      // U+2212, the minus sign the design sets, not a hyphen.
      label: `−${announcement.value.percent}%`,
      color: 'neutral' as const,
      variant: 'solid' as const,
      class: 'bg-volt text-on-volt',
    }
  }
  if (isNew.value) {
    return { label: t('new'), color: 'primary' as const, variant: 'solid' as const, class: undefined }
  }
  return undefined
})

const addToCartName = computed(() => t('add_named', { name: productName.value ?? '' }))

const favouriteId = computed(() => getFavouriteIdByProductId(productId.value))

const onFavouriteDelete = () => emit('favourite-delete')
</script>

<template>
  <component
    :is="as"
    class="
      group relative flex w-full max-w-full min-w-0 flex-col gap-2.5
      sm:gap-3.5
    "
  >
    <div
      class="
        relative aspect-[4/3.4] overflow-hidden rounded-[0.875rem] bg-elevated
      "
    >
      <!-- Not a link of its own: the title's stretched link already
           covers the whole card, and a second one here would be a
           second tab stop to the same page. -->
      <ImgWithFallback
        :loading="imgLoading"
        :fetchpriority="imgFetchPriority"
        :preload="preload"
        class="
          size-full object-cover transition-transform duration-300
          group-hover:scale-[1.03]
        "
        :class="outOfStock && 'opacity-60 grayscale'"
        :src="product.mainImagePath"
        :width="imgWidth"
        :height="imgHeight"
        fit="cover"
        :alt="productName"
        densities="x1 x2"
        sizes="xs:50vw md:33vw lg:25vw"
      />

      <UBadge
        v-if="badge"
        :label="badge.label"
        :color="badge.color"
        :variant="badge.variant"
        :class="badge.class"
        class="absolute inset-s-2.5 top-2.5 z-10"
      />

      <!-- Per-visitor: a cached anonymous card must not carry this
           shopper's favourites. -->
      <ClientOnly>
        <LazyButtonProductAddToFavourite
          v-if="showAddToFavouriteButton"
          :product-id="productId"
          :product-name="productName ?? ''"
          :user-id="user?.id"
          :favourite-id="favouriteId"
          size="sm"
          class="
            absolute inset-e-2 top-2 z-10 bg-default/90 ring-0
            after:absolute after:-inset-2
            hover:bg-default
          "
          @favourite-delete="onFavouriteDelete"
        />
      </ClientOnly>

      <!-- Sold out, the restock alert takes the add-to-cart button's
           places: this pill, and the icon beside the price on a phone. -->
      <ProductRestockAlert
        v-if="restockAlert"
        :product-id="productId"
        :product-name="productName ?? ''"
        :product-image="product.mainImagePath"
        class="
          absolute inset-e-2.5 bottom-2.5 z-10 hidden
          sm:inline-flex
        "
      />
      <LazyButtonProductAddToCart
        v-else-if="showAddToCartButton"
        :product="product"
        :quantity="1"
        :text="addToCartName"
        :label="t('add')"
        icon="i-heroicons-plus"
        color="primary"
        size="sm"
        :block="false"
        class="
          absolute inset-e-2.5 bottom-2.5 z-10 hidden
          sm:inline-flex
        "
      />
    </div>

    <div class="flex flex-col gap-1 px-0.5">
      <p
        v-if="product.brandName"
        class="
          text-[0.6875rem] font-bold tracking-[0.08em] text-muted uppercase
        "
      >
        {{ product.brandName }}
      </p>

      <NuxtLink
        :to="to"
        :aria-label="`${t('view_product')}: ${productName}`"
        class="
          text-highlighted
          after:absolute after:inset-0
          focus-visible:outline-2 focus-visible:outline-secondary
        "
        @click="selectProduct?.(product.id)"
      >
        <!-- The link stretches over the whole card, so the card is one
             target instead of three. The controls above it sit on a
             higher layer and stay clickable. -->
        <h3
          class="
            line-clamp-2 text-sm/[1.35] font-semibold text-pretty wrap-anywhere
            sm:text-[0.9375rem]
          "
        >
          {{ productName }}
        </h3>
      </NuxtLink>

      <ProductRating
        v-if="productReviewsEnabled"
        :average="product.reviewAverage"
        :count="product.reviewCount"
      />

      <div class="mt-0.5 flex items-center justify-between gap-2">
        <div class="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span
            class="
              font-mono text-base font-bold text-highlighted tabular-nums
              sm:text-lg
            "
          >
            {{ $i18n.n(displayFinalPrice, 'currency') }}
          </span>
          <ProductPriorPrice
            v-if="announcement"
            :price="announcement.priorPrice"
            class="font-mono text-sm text-muted tabular-nums"
          />
          <s
            v-else-if="wasPrice"
            class="font-mono text-sm text-muted tabular-nums"
          >
            {{ $i18n.n(wasPrice, 'currency') }}
          </s>
        </div>
        <ProductRestockAlert
          v-if="restockAlert"
          :product-id="productId"
          :product-name="productName ?? ''"
          :product-image="product.mainImagePath"
          icon-only
          class="
            relative z-10 min-w-11 shrink-0
            sm:hidden
          "
        />
        <LazyButtonProductAddToCart
          v-else-if="showAddToCartButton"
          :product="product"
          :quantity="1"
          :text="addToCartName"
          icon="i-heroicons-plus"
          color="primary"
          size="sm"
          icon-only
          class="
            relative z-10 min-h-11 min-w-11 shrink-0
            sm:hidden
          "
        />
      </div>
      <ProductPricePerUnit
        v-if="perUnit"
        :amount="perUnit.amount"
        :prior-amount="perUnit.priorAmount"
        :per="perUnit.per"
        prior-class="text-sm text-muted"
        class="
          font-mono text-base text-highlighted tabular-nums
          sm:text-lg
        "
      />

      <p
        v-if="lowStockCount"
        class="text-xs font-bold text-default"
      >
        {{ t('only_n_left', { count: lowStockCount }, lowStockCount) }}
      </p>
    </div>
  </component>
</template>

<i18n lang="yaml">
el:
  add: Προσθήκη
  add_named: 'Προσθήκη του «{name}» στο καλάθι'
  sold_out: Εξαντλήθηκε
  new: Νέο
  only_n_left: 'Μόνο {count} απέμεινε | Μόνο {count} απέμειναν'
  view_product: Προβολή προϊόντος
en:
  add: Add
  add_named: 'Add {name} to cart'
  sold_out: Sold out
  new: New
  only_n_left: 'Only {count} left | Only {count} left'
  view_product: View product
</i18n>
