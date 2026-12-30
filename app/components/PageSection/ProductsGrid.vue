<script lang="ts" setup>
/**
 * Products as a grid rather than a rail.
 *
 * The same list as `products_slider` — a band the operator wants read
 * in one glance instead of swiped. The products arrive read (`products`,
 * a data setting the page route resolved), so the band fetches nothing and
 * draws the same on the server and in the browser.
 *
 * The whole band disappears when the list comes back empty: its block
 * declares that, and a heading over nothing is what a brand-new store used
 * to show.
 *
 * The list is the design's (`product_grid`, `resolvePart`): its own card in the
 * columns that card was laid out for.
 */
const props = withDefaults(defineProps<{
  eyebrow?: string
  heading?: string
  subheading?: string
  /** The "see all" `button` part (`static`); hidden, none. */
  seeAllButton?: ButtonElementProps
  showAddToCart?: boolean
  surface?: 'default' | 'muted'
  colorScheme?: SectionColorScheme
  /** How many of the products a phone shows, the first ones; all of them when unset. */
  phoneLimit?: number
  /** The categories a last tile of the grid lists, on a desk (`PageSection/ProductsCategoryTile`). */
  categoryTile?: ResolvedQuery<ProductCategory, DataDescriptor<'category'>>
  /** The category tile's small line above its heading; left out, the tile's own. */
  categoryTileEyebrow?: string
  /** The category tile's heading; left out, the tile's own. */
  categoryTileTitle?: string
  /** The text of the category tile's link to the whole shop; left out, the tile's own. */
  categoryTileLinkLabel?: string
  /** The band's bold look (`PageSection/BandBold`): on a phone its link is a button under the grid. */
  look?: 'bold'
  /** What the band lists: the products, and the rule or hand-picked list they came from. */
  products: ResolvedQuery<ProductCard, DataDescriptor<'product'>>
}>(), {
  showAddToCart: true,
})

const { t } = useStoreI18n('components/PageSection/ProductsGrid')
const localePath = useLocalePath()
const buttonElement = useButtonElement()
const grid = useDesignPart('product_grid')

const list = computed<ProductGridPartInput>(() => ({
  items: props.products.items,
  showAddToCart: props.showAddToCart,
  phoneLimit: props.phoneLimit,
  categories: props.categoryTile?.items ?? [],
  tile: {
    eyebrow: props.categoryTileEyebrow,
    title: props.categoryTileTitle,
    linkLabel: props.categoryTileLinkLabel,
  },
}))

/** "See all", the `seeAllButton` part: left empty, all products, filtered to what is in stock when the rule hides sold-out ones. */
const seeAll = computed(() => buttonElement(props.seeAllButton, bandButtonLook(props.surface, props.look), {
  label: t('all_products'),
  to: localePath({ path: '/products', query: productRailStockQuery(props.products.descriptor) }),
}))

const label = computed(
  () => props.heading || t(`heading.${productRailKind(props.products.descriptor)}`),
)

// The store's own heading, else the rail's kind: a translated fallback would split one list by language.
useItemListTracking(() => undefined, () => props.heading || productRailKind(props.products.descriptor), () => props.products.items, () => 0)
</script>

<template>
  <PageSectionBand
    v-if="products.items.length"
    ref="listElement"
    :eyebrow="eyebrow"
    :heading="label"
    :subheading="subheading"
    :button="seeAll"
    :surface="surface"
    :color-scheme="colorScheme"
    :look="look"
    :phone-cta="look === 'bold' ? 'below' : undefined"
    :phone-cta-text="seeAllButton?.label ? undefined : t('all_products_phone')"
    :texts="BAND_TEXTS"
  >
    <component
      :is="grid.component"
      v-bind="grid.props(list)"
    />
  </PageSectionBand>
</template>

<i18n lang="yaml">
el:
  all_products: Όλα τα προϊόντα
  all_products_phone: Δες όλα τα προϊόντα
  heading:
    picked: Επιλεγμένα προϊόντα
    newest: Νέες αφίξεις
    mostViewed: Δημοφιλή
    mostLiked: Αγαπημένα
    topRated: Κορυφαίες αξιολογήσεις
    discounted: Σε προσφορά
    priceAsc: Οι καλύτερες τιμές
    priceDesc: Premium επιλογές
en:
  all_products: All products
  all_products_phone: See all products
  heading:
    picked: Selected products
    newest: New arrivals
    mostViewed: Most popular
    mostLiked: Customer favourites
    topRated: Top rated
    discounted: On offer
    priceAsc: Best prices
    priceDesc: Premium picks
</i18n>
