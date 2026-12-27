<script lang="ts" setup>
/**
 * The cart drawer, as the boards draw it: a slideover on a desktop, a
 * bottom sheet on a phone (`useCartDrawer().desktop`). "Cart {n}", the
 * line just added when an add opened it, the free-delivery meter, the
 * lines as compact rows, a "finishing touch" the engine suggests for the
 * basket, and the subtotal after offers, what delivery costs from while the
 * cart does not ship free (`useCartShippingFrom`), with "View cart" and
 * "Checkout".
 *
 * Every design's cart: mounted by the layout (`Cart/DrawerHost`) once it is
 * first opened, so a page nobody opens a cart on never loads it. The
 * suggestions need the `productSuggestions` store feature, like the cart
 * page's, and the store's `cartDrawerSuggestions` preference (webside keeps
 * its drawer to the cart's own lines); they are asked for only while the
 * drawer is open.
 */
const { t, n, locale } = useStoreI18n('components/Cart/Drawer')
const localePath = useLocalePath()
const { open, added, desktop, close, restoreFocus } = useCartDrawer()
const cartStore = useCartStore()
const { cart, loaded, hasProblems, getCartProductIds } = storeToRefs(cartStore)
useFreshCart({ shown: open, justChanged: () => added.value !== null })
const suggestionsFeature = useStoreFeature('productSuggestions')
const suggestionsInDrawer = useStorePreference('cartDrawerSuggestions')
const suggestionsEnabled = computed(() => suggestionsFeature.value && suggestionsInDrawer.value)

const items = computed(() => cart.value?.items ?? [])
const count = computed(() => Number(cart.value?.totalItems ?? 0))

/** The subtotal after the cart's offers, as checkout starts from it. */
const subtotal = computed(() => cart.value?.payableTotal ?? 0)

// "Μεταφορικά από X" while the cart does not ship free.
const { from: shippingFrom } = useCartShippingFrom()

const appliedNote = computed(() => {
  const codes = cart.value?.appliedCouponCodes ?? []
  const gifts = (cart.value?.promotionGiftItems ?? []).length > 0
  if (codes.length && gifts) return t('applied.code_and_gift', { codes: codes.join(', ') })
  if (codes.length) return t('applied.code', { codes: codes.join(', ') })
  if (gifts) return t('applied.gift')
  if ((cart.value?.promotionDiscount ?? 0) > 0) return t('applied.offers')
  return ''
})

/** At most two suggestions: the drawer is a glance, the cart page has the strip. */
const SUGGESTION_LIMIT = 2
const { data: suggested, onCardClick } = useProductSuggestions(reactive({
  surface: 'cart' as const,
  limit: SUGGESTION_LIMIT,
  seedIds: getCartProductIds,
  enabled: computed(() => open.value && suggestionsEnabled.value),
}))
const suggestions = computed(() => (suggested.value?.items ?? []).map(item => item.product))

// Wholesale price hydration, as on every strip: the answer is cached and
// anonymous, so a wholesale price is swapped in on the client.
const { register: registerB2BPrice, pricingOf } = useB2BPricing()
watch(suggestions, (products) => {
  registerB2BPrice(products.map(product => product.id))
}, { immediate: true })
const priceOf = (product: Product) => pricingOf(product.id, product).price
const perUnitOf = (product: Product) => pricingOf(product.id, product).perUnit

const nameOf = (product: Product) => extractTranslated(product, 'name', locale.value) ?? ''

// "View cart", "Checkout" and a product link all navigate; the drawer
// would otherwise stay open over the next page.
const route = useRoute()
watch(() => route.fullPath, () => close())

// Nuxt resolves these literal names to the components at build time.
const USlideover = resolveComponent('USlideover')
const UDrawer = resolveComponent('UDrawer')
</script>

<template>
  <component
    :is="desktop ? USlideover : UDrawer"
    v-model:open="open"
    :content="{ onCloseAutoFocus: restoreFocus }"
    :title="count ? t('title_count', { count }, count) : t('title')"
    :description="t('description')"
    v-bind="desktop ? { side: 'right' } : { direction: 'bottom', handle: true }"
    :ui="{ content: desktop ? 'max-w-md' : 'max-h-[92dvh]',
           body: `
             flex flex-col gap-4 p-4
             sm:p-6
           `,
           header: `hidden`,
           footer: `
             flex-col items-stretch gap-3 border-t border-default bg-muted p-4
             sm:px-6
           ` }"
  >
    <template #body>
      <div class="flex items-center justify-between gap-3">
        <!-- What the boards draw; the dialog's own (hidden) title names
             it for a screen reader, count included. -->
        <p
          aria-hidden="true"
          class="
            flex items-baseline gap-2 font-display text-2xl font-bold
            text-highlighted
          "
        >
          {{ t('title') }}
          <span
            v-if="count"
            class="text-base font-medium text-toned"
          >{{ count }}</span>
        </p>
        <UButton
          :aria-label="t('close')"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          square
          class="max-sm:min-h-11 max-sm:min-w-11"
          @click="close"
        />
      </div>

      <UAlert
        v-if="added"
        :title="t('added', { name: added })"
        icon="i-lucide-check"
        color="success"
        variant="soft"
      />

      <div
        v-if="!loaded"
        class="flex flex-col gap-3"
      >
        <USkeleton
          v-for="index in 2"
          :key="index"
          class="h-20 rounded-[0.75rem]"
        />
      </div>

      <div
        v-else-if="!items.length"
        class="flex flex-col items-start gap-3 py-6"
      >
        <p class="text-toned">
          {{ t('empty') }}
        </p>
        <UButton
          :label="t('continue')"
          :to="localePath('products')"
          color="neutral"
          variant="outline"
        />
      </div>

      <template v-else>
        <ShippingFreeShippingNotice />

        <ul class="flex flex-col divide-y divide-default">
          <li
            v-for="item in items"
            :key="item.id"
            class="
              flex flex-col gap-3 py-4
              first:pt-0
            "
          >
            <CartLineProblem :cart-item="item" />
            <CartItemCard
              :cart-item="item"
              compact
            />
          </li>
        </ul>

        <section
          v-if="suggestions.length"
          ref="suggestionStrip"
          class="flex flex-col gap-3"
        >
          <h3 class="text-sm font-semibold text-highlighted">
            {{ t('finishing_touch') }}
          </h3>
          <ul class="flex flex-col gap-3">
            <li
              v-for="(product, index) in suggestions"
              :key="product.id"
              class="flex items-center gap-3"
              @click.capture="onCardClick(index)"
            >
              <ImgWithFallback
                :src="product.mainImagePath"
                :alt="nameOf(product)"
                :width="52"
                :height="52"
                fit="cover"
                loading="lazy"
                densities="x1 x2"
                class="
                  size-13 shrink-0 rounded-[0.625rem] bg-elevated object-cover
                "
              />
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="line-clamp-1 text-sm font-medium text-highlighted">{{ nameOf(product) }}</span>
                <span class="font-mono text-sm font-bold text-highlighted">{{ n(priceOf(product), 'currency') }}</span>
                <ProductPricePerUnit
                  v-if="perUnitOf(product)"
                  :amount="perUnitOf(product)!.amount"
                  :per="perUnitOf(product)!.per"
                  class="font-mono text-sm text-highlighted"
                />
              </div>
              <ButtonProductAddToCart
                :product="product"
                :text="t('add_named', { name: nameOf(product) })"
                icon="i-lucide-plus"
                color="neutral"
                size="sm"
                icon-only
                class="max-sm:min-h-11 max-sm:min-w-11"
              />
            </li>
          </ul>
        </section>
      </template>
    </template>

    <template
      v-if="items.length"
      #footer
    >
      <div class="flex items-baseline justify-between gap-3">
        <span class="font-semibold text-highlighted">{{ t('subtotal') }}</span>
        <span class="font-mono text-lg font-bold text-highlighted">{{ n(subtotal, 'currency') }}</span>
      </div>
      <p
        v-if="appliedNote"
        class="-mt-2 text-xs text-toned"
      >
        {{ appliedNote }}
      </p>
      <p
        v-if="shippingFrom"
        class="-mt-2 text-xs text-toned"
      >
        {{ t('shipping_from', { price: n(shippingFrom.price, { key: 'currency', currency: shippingFrom.currency }) }) }}
      </p>
      <!-- Decided by the footer's own width, not the viewport's. The primary button
           needs its label «Ολοκλήρωση» (128px) + icon (20) + gap (8) + both paddings
           (24) = 180px, and gets 1.4/2.4 of the row less the 8px gap: that is 180px
           from a 317px row, so side by side from 336px (21rem; 11px to spare) and
           stacked below, each full width, the primary first. «Καλάθι» needs 82px, the
           English labels less. A word cannot wrap, so below that width it has no
           room beside the other button. `minmax(0, …)` keeps a track from growing
           to its button's one-line label; the labels wrap when they have words. -->
      <div class="@container">
        <div
          class="
            grid grid-cols-1 gap-2
            @min-[21rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]
          "
        >
          <UButton
            :to="localePath('cart')"
            color="neutral"
            variant="outline"
            size="lg"
            block
          >
            <span class="min-w-0 text-center text-balance">{{ t('view_cart') }}</span>
          </UButton>
          <!-- Blocked like the cart summary's: checkout sends a cart with a
             stock problem straight back to the cart. -->
          <UButton
            :to="localePath('checkout')"
            :disabled="hasProblems"
            :color="hasProblems ? 'warning' : 'secondary'"
            icon="i-lucide-lock"
            size="lg"
            block
            class="
              order-first
              @min-[21rem]:order-0
            "
          >
            <span class="min-w-0 text-center text-balance">{{ hasProblems ? t('fix_stock_issues_first') : t('checkout') }}</span>
          </UButton>
        </div>
      </div>
    </template>
  </component>
</template>

<i18n lang="yaml">
el:
  title: Καλάθι
  title_count: "Καλάθι, {count} προϊόν | Καλάθι, {count} προϊόντα"
  description: Τα προϊόντα στο καλάθι σου
  close: Κλείσιμο
  added: "Προστέθηκε: {name}"
  empty: Το καλάθι σου είναι άδειο.
  continue: Συνέχεια αγορών
  finishing_touch: Η τελευταία πινελιά
  add_named: Προσθήκη του «{name}» στο καλάθι
  subtotal: Υποσύνολο
  shipping_from: Μεταφορικά από {price}
  view_cart: Καλάθι
  checkout: Ολοκλήρωση
  fix_stock_issues_first: Διόρθωσε τα προβλήματα
  applied:
    code_and_gift: Εφαρμόστηκαν το κουπόνι {codes} και το δώρο
    code: Εφαρμόστηκε το κουπόνι {codes}
    gift: Το δώρο σου είναι στο καλάθι
    offers: Οι προσφορές σου έχουν εφαρμοστεί
en:
  title: Cart
  title_count: "Cart, {count} item | Cart, {count} items"
  description: The items in your cart
  close: Close
  added: "Added: {name}"
  empty: Your cart is empty.
  continue: Continue shopping
  finishing_touch: Add the finishing touch
  add_named: Add “{name}” to the cart
  subtotal: Subtotal
  shipping_from: Delivery from {price}
  view_cart: View cart
  checkout: Checkout
  fix_stock_issues_first: Fix the problems first
  applied:
    code_and_gift: Coupon {codes} and free gift applied
    code: Coupon {codes} applied
    gift: Your free gift is in the cart
    offers: Your offers are applied
</i18n>
