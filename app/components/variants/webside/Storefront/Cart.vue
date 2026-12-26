<script lang="ts">
import { h } from 'vue'
import Page from '~/components/Storefront/CartPage.vue'
import Cart from '~/components/variants/webside/Storefront/Cart.vue'

/** The page every design shares, around this design's cart: in this file, so the page is one request. The cycle is read when the page renders. */
export const CartPage = () => h(Page, { body: Cart })
</script>

<script lang="ts" setup>
/** The cart's working part (`cart_main`), all of it always drawn. */
defineProps<{
  /** The store saved the page: the suggestions are one of its sections, below this. */
  saved?: boolean
  /** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
  extras?: ElementGroupProps
}>()

const cartStore = useCartStore()
const localePath = useLocalePath()
const {
  cart,
  pending,
  initialLoading,
  hasStockIssues,
  getOfferNearMisses,
  getCartProductIds,
} = storeToRefs(cartStore)
const { t } = useStoreI18n('components/variants/webside/Storefront/Cart')
const { $i18n } = useNuxtApp()
const { hasStockIssue, getStockStatusMessage } = cartStore

/** Reward products shown per near-miss teaser; the teaser is a nudge, not a listing. */
const NEAR_MISS_REWARD_CHIPS = 3
// The delivery row: "Δωρεάν" once delivery costs nothing, "από X" until then.
const { from: shippingFrom, free: shippingFree } = useCartShippingFrom()
// Cross-sell strip. It asks the engine, seeded with every basket line, when
// it scrolls into view (the cart payload carries no suggestions). An empty
// cart has no line to seed from: its strip fetches the store-wide
// ``empty_cart`` answer.
const suggestionsEnabled = useStoreFeature('productSuggestions')
useTrackViewCart()

// A recovery link forwards here with ``?recovered=1``, or ``merged`` when
// products of the saved cart were added to the ones the shopper already had.
// We surface a one-shot welcome banner so the shopper sees affirmation
// that their cart was preserved (stock reservations are NOT restored —
// items may have sold out in the interim, which the existing
// ``hasStockIssues`` alert below will flag naturally).
//
// Only render once the cart has loaded AND has at least one item —
// otherwise the "we kept your cart" copy is actively misleading for
// shoppers whose cart was emptied between email send and click. Once
// shown, we strip the ``recovered`` query param from the URL so a
// subsequent back-nav or reload doesn't re-trigger the banner.
const route = useRoute()
const router = useRouter()
const recovered = route.query.recovered
const wasRecovered = ref(recovered === '1' || recovered === 'merged')
const recoveredDescription = recovered === 'merged' ? 'recovered.merged_description' : 'recovered.description'
const showRecoveredBanner = computed(() =>
  wasRecovered.value
  && !pending.value
  && (cart.value?.items?.length ?? 0) > 0,
)

// Immediate, in the browser only: the cart is usually loaded before the page
// mounts, and a replace while the server renders would be a redirect.
onMounted(() => {
  watch(showRecoveredBanner, (isShown) => {
    if (!isShown) return
    // Fire-and-forget: removing the query param is a nice-to-have for
    // back-nav; blocking the banner render on it would be a regression.
    router.replace({ query: { ...route.query, recovered: undefined } })
      .catch(() => {})
  }, { immediate: true })
})

// The Viva return route forwards here with ``?paymentError=<code>``
// when it cannot resolve the post-payment redirect to an order
// (garbage/forged params). Surface a toast instead of dropping the
// shopper silently — /checkout can't host this feedback because its
// empty-cart middleware bounces to the homepage before any toast
// renders.
onMounted(() => {
  if (!route.query.paymentError) return
  const toast = useToast()
  toast.add({
    title: t('payment_lookup_failed_title'),
    description: t('payment_lookup_failed_description'),
    color: 'error',
  })
  router.replace({ query: { ...route.query, paymentError: undefined } })
    .catch(() => {})
})

const breadcrumb = computed(() => [
  {
    label: t('home'),
    to: localePath('index'),
    icon: 'i-heroicons-home',
  },
  {
    label: t('shopping_cart'),
    to: localePath('cart'),
    icon: 'i-heroicons-shopping-cart',
  },
])

// What the shopper pays for the lines: the summary's total and the phone
// bar's.
const total = computed(() => cart.value?.payableTotal ?? 0)

const cardConfig = {
  color: 'primary' as const,
  variant: 'outline' as const,
}

const mainCardUI = (cartItem?: CartItem) => ({
  root: `w-full p-4 ${cartItem && hasStockIssue(cartItem) ? 'bg-primary-50 dark:bg-primary-900' : ''}`,
  body: 'p-0 sm:p-0',
})

const summaryCardUI = {
  root: 'p-2',
}

// Without a page-level title, setupPageHeader() falls back to the
// raw appTitle, which the siteName template then pads with
// " - <siteName>" on top, producing a duplicated brand suffix.
// Set a proper cart title so the document title reads
// "Καλάθι Αγορών - <siteName>".
useSeoMeta({
  title: () => t('shopping_cart'),
})
</script>

<template>
  <WebsidePageWrapper class="max-w-6xl">
    <UBreadcrumb
      :items="breadcrumb"
      divider="chevron"
      class="mb-8"
    />

    <OrderAwaitingPaymentReminder class="mb-6" />

    <UAlert
      v-if="showRecoveredBanner"
      color="info"
      variant="soft"
      icon="i-heroicons-shopping-cart"
      :title="t('recovered.title')"
      :description="t(recoveredDescription)"
      :close="true"
      class="mb-6"
      @update:open="(open: boolean) => !open && (wasRecovered = false)"
    />

    <UAlert
      v-if="!initialLoading && hasStockIssues"
      color="warning"
      variant="soft"
      icon="i-heroicons-exclamation-triangle"
      class="mb-6"
    >
      <template #title>
        {{ t('stock_alert.title') }}
      </template>
    </UAlert>

    <div
      class="
        relative flex w-full flex-col gap-4
        lg:flex-row lg:gap-8
      "
    >
      <div class="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-6">
        <div
          class="
            flex flex-col gap-2
            sm:flex-row sm:items-center sm:justify-between
          "
        >
          <h1 class="text-2xl font-bold">
            {{ t('shopping_cart') }}
          </h1>
          <p
            v-if="!initialLoading && cart?.totalItems"
            class="text-toned"
          >
            {{ t('items_in_cart', { count: cart.totalItems }) }}
          </p>
          <USkeleton
            v-else-if="initialLoading"
            class="h-6 w-24"
          />
        </div>

        <CartExtras
          v-if="!initialLoading && cart?.items?.length"
          :group="extras"
        >
          <div class="flex w-full flex-col gap-4">
            <UCard
              v-for="cartItem in cart.items"
              :key="cartItem.id"
              v-bind="cardConfig"
              :ui="mainCardUI(cartItem)"
            >
              <UAlert
                v-if="getStockStatusMessage(cartItem)"
                :color="getStockStatusMessage(cartItem)?.severity === 'error' ? 'error' : 'warning'"
                variant="soft"
                :icon="getStockStatusMessage(cartItem)?.severity === 'error' ? 'i-heroicons-x-circle' : 'i-heroicons-exclamation-triangle'"
                class="mb-4"
              >
                <template #title>
                  {{ getStockStatusMessage(cartItem)?.severity === 'error' ? t('stock_status.unavailable_title') : t('stock_status.limited_title') }}
                </template>
                <template #description>
                  <div v-if="getStockStatusMessage(cartItem)?.type === 'limited_stock'">
                    {{ t('stock_status.limited_stock', {
                      available: getStockStatusMessage(cartItem)?.available,
                      requested: getStockStatusMessage(cartItem)?.requested,
                    }) }}
                  </div>
                  <div v-else>
                    {{ t('stock_status.out_of_stock') }}
                  </div>
                </template>
              </UAlert>

              <WebsideCartItemCard :cart-item="cartItem" />
            </UCard>
          </div>
        </CartExtras>

        <LazyWebsideEmptyState
          v-else-if="!initialLoading && !cart?.items?.length"
          class="w-full"
          :title="t('empty.title')"
          :description="t('empty.description_long')"
        >
          <template #icon>
            <UIcon
              name="i-heroicons-shopping-cart"
              size="xl"
            />
          </template>
          <template #actions>
            <UButton
              :to="localePath('index')"
              color="secondary"
              variant="solid"
              size="lg"
              icon="i-heroicons-arrow-right"
              trailing
            >
              {{ t('empty.description') }}
            </UButton>
          </template>
        </LazyWebsideEmptyState>

        <div
          v-else
          class="flex w-full flex-col gap-4"
        >
          <UCard
            v-for="index in (cart?.items?.length || 2)"
            :key="index"
            v-bind="cardConfig"
            :ui="mainCardUI()"
          >
            <div
              class="
                flex flex-col gap-4
                sm:flex-row sm:gap-6
              "
            >
              <USkeleton
                class="
                  h-24 w-full shrink-0 rounded-lg
                  sm:w-24
                "
              />

              <div class="flex-1">
                <div
                  class="
                    flex flex-col gap-4
                    sm:flex-row sm:justify-between sm:gap-0
                  "
                >
                  <div class="space-y-2">
                    <USkeleton class="h-5 w-48" />
                    <USkeleton class="h-4 w-32" />
                  </div>
                  <USkeleton class="size-8" />
                </div>
                <div
                  class="
                    mt-4 flex flex-col gap-4
                    sm:flex-row sm:justify-between sm:gap-0
                  "
                >
                  <USkeleton class="h-8 w-32" />
                  <USkeleton class="h-5 w-24" />
                </div>
              </div>
            </div>
          </UCard>
        </div>
      </div>

      <div
        v-if="!initialLoading && cart?.items?.length"
        class="
          w-full
          lg:max-w-md
        "
      >
        <UCard
          v-bind="cardConfig"
          :ui="summaryCardUI"
        >
          <template #header>
            <h2 class="text-xl font-semibold">
              {{ t('order_summary') }}
            </h2>
          </template>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="grid grid-cols-[minmax(0,1fr)] gap-4"
          >
            <!-- Wholesale badge — line prices/totals below are already
                 server-computed with the group pricing. -->
            <UBadge
              v-if="cart.b2bPricing?.applied"
              color="info"
              variant="subtle"
              icon="i-heroicons-briefcase"
              class="w-full justify-center"
            >
              {{ cart.b2bPricing.groupName
                ? t('b2b_pricing_applied', { group: cart.b2bPricing.groupName })
                : t('b2b_pricing_applied_generic') }}
            </UBadge>
            <UAlert
              v-if="cart.b2bPricing?.belowMinimum"
              color="warning"
              variant="subtle"
              icon="i-heroicons-exclamation-triangle"
              :description="t('b2b_below_minimum', {
                minimum: $i18n.n(Number(cart.b2bPricing.minOrderValue ?? 0), 'currency'),
              })"
            />
            <div class="flex justify-between">
              <span>{{ t('subtotal', cart.totalItems) }}</span>
              <span>{{ $i18n.n(cart.totalPrice - cart.totalVatValue, 'currency') }}</span>
            </div>
            <div class="flex justify-between">
              <span>{{ t('vat') }}</span>
              <span>{{ $i18n.n(cart.totalVatValue, 'currency') }}</span>
            </div>
            <!-- Catalogue markdown. It is ALREADY inside the line
                 prices above and is never subtracted again, so it is
                 styled as information, not as money coming off here. -->
            <div
              v-if="cart.totalDiscountValue > 0"
              class="flex justify-between text-sm opacity-75"
            >
              <span>{{ t('discount') }}</span>
              <span>-{{ $i18n.n(cart.totalDiscountValue, 'currency') }}</span>
            </div>
            <!-- One line per offer that actually took money off, so the
                 shopper can see WHICH offers applied instead of a
                 single lump sum. The amounts always sum to
                 promotionDiscount (the engine clamps each entry). -->
            <div
              v-for="promo in cart.appliedPromotions || []"
              :key="`promo-${promo.promotionId}-${promo.code ?? 'auto'}`"
              class="flex items-start justify-between gap-3 text-green-600"
            >
              <span class="flex flex-wrap items-center gap-1.5">
                {{ promo.name || t('promotion_discount') }}
                <UBadge
                  v-if="promo.code"
                  color="success"
                  variant="soft"
                  size="sm"
                  class="font-mono"
                >
                  {{ promo.code }}
                </UBadge>
              </span>
              <span class="shrink-0">-{{ $i18n.n(Number(promo.amount ?? 0), 'currency') }}</span>
            </div>
            <WebsideCheckoutGiftItem
              v-for="gift in cart.promotionGiftItems || []"
              :key="`gift-${gift.promotionId}-${gift.productId}`"
              :gift="gift"
            />
            <div
              v-if="shippingFree || shippingFrom"
              class="flex justify-between"
            >
              <span>{{ t('shipping') }}</span>
              <span v-if="shippingFree">{{ t('shipping_free') }}</span>
              <span v-else-if="shippingFrom">{{ t('shipping_from', { price: $i18n.n(shippingFrom.price, { key: 'currency', currency: shippingFrom.currency }) }) }}</span>
            </div>
            <USeparator />
            <div class="flex justify-between text-lg font-semibold">
              <span>{{ t('total') }}</span>
              <span>{{ $i18n.n(total, 'currency') }}</span>
            </div>

            <WebsideCheckoutCouponInput />

            <!-- One teaser per offer the cart is just short of: one of the
                 reward products, a few more items, or a few more euros. -->
            <UAlert
              v-for="miss in getOfferNearMisses"
              :key="`miss-${miss.promotionId}`"
              icon="i-heroicons-sparkles"
              color="info"
              variant="subtle"
            >
              <template #description>
                <div class="flex flex-col gap-2">
                  <p v-if="miss.rewardProducts.length">
                    {{ t('near_miss_reward', { name: miss.name }, miss.rewardProducts.length) }}
                  </p>
                  <p v-else-if="miss.remainingQuantity !== null">
                    {{ t('near_miss_quantity', { count: miss.remainingQuantity, name: miss.name }, miss.remainingQuantity) }}
                  </p>
                  <p v-else-if="miss.remainingAmount !== null">
                    {{ t('near_miss', { amount: $i18n.n(miss.remainingAmount, 'currency'), name: miss.name }) }}
                  </p>
                  <ul
                    v-if="miss.rewardProducts.length"
                    class="flex flex-wrap gap-2"
                  >
                    <li
                      v-for="product in miss.rewardProducts.slice(0, NEAR_MISS_REWARD_CHIPS)"
                      :key="`reward-${miss.promotionId}-${product.id}`"
                      class="min-w-0"
                    >
                      <WebsideOffersProductChip :product="product" />
                    </li>
                  </ul>
                </div>
              </template>
            </UAlert>

            <WebsideShippingFreeShippingNotice :progress="cart.freeShippingProgress" />
          </div>

          <template #footer>
            <UButton
              :to="localePath('checkout')"
              :disabled="hasStockIssues"
              :color="hasStockIssues ? 'warning' : 'secondary'"
              size="xl"
              block
            >
              {{ hasStockIssues ? t('fix_stock_issues_first') : t('proceed_to_checkout') }}
            </UButton>
            <CheckoutDeliveryAndPayment class="mt-3" />
          </template>
        </UCard>
      </div>
      <div
        v-else-if="initialLoading"
        class="
          w-full
          lg:max-w-md
        "
      >
        <UCard
          v-bind="cardConfig"
          :ui="summaryCardUI"
        >
          <template #header>
            <USkeleton class="h-7 w-40" />
          </template>

          <div class="grid gap-4">
            <div class="flex justify-between">
              <USkeleton class="h-5 w-20" />
              <USkeleton class="h-5 w-24" />
            </div>
            <div class="flex justify-between">
              <USkeleton class="h-5 w-16" />
              <USkeleton class="h-5 w-24" />
            </div>
            <USeparator />
            <div class="flex justify-between">
              <USkeleton class="h-6 w-16" />
              <USkeleton class="h-6 w-28" />
            </div>
          </div>

          <template #footer>
            <USkeleton class="h-11 w-full" />
          </template>
        </UCard>
      </div>
    </div>

    <LazyWebsideProductSuggestions
      v-if="!saved && suggestionsEnabled && getCartProductIds.length"
      surface="cart"
      :seed-ids="getCartProductIds"
      hydrate-on-visible
      class="mt-10"
    />
    <LazyWebsideProductSuggestions
      v-else-if="!saved && suggestionsEnabled && !initialLoading && !cart?.items?.length"
      surface="empty_cart"
      hydrate-on-visible
      class="mt-10"
    />

    <ClientOnly>
      <WebsideCartActionBar
        v-if="!initialLoading && cart?.items?.length"
        :total="total"
        :blocked="hasStockIssues"
      />
    </ClientOnly>
  </WebsidePageWrapper>
</template>

<i18n lang="yaml">
el:
  home: Αρχική
  payment_lookup_failed_title: Σφάλμα επαλήθευσης πληρωμής
  payment_lookup_failed_description: Δεν μπορέσαμε να εντοπίσουμε την παραγγελία σου. Αν χρεώθηκες, θα λάβεις email επιβεβαίωσης — αλλιώς επικοινώνησε με την υποστήριξη.
  shopping_cart: Καλάθι Αγορών
  items_in_cart: "{count} προϊόντα"
  empty:
    title: Το καλάθι σου είναι άδειο
    description: Συνέχεια
    description_long: Δεν έχεις προσθέσει ακόμα προϊόντα στο καλάθι σου
  order_summary: Σύνοψη Παραγγελίας
  b2b_pricing_applied: 'Τιμές χονδρικής: {group}'
  b2b_pricing_applied_generic: Τιμές χονδρικής
  b2b_below_minimum: Η ελάχιστη αξία παραγγελίας χονδρικής είναι {minimum}. Πρόσθεσε προϊόντα για να ολοκληρώσεις την παραγγελία.
  subtotal: Κόστος Προϊόντος | Κόστος Προϊόντων
  shipping: Μεταφορικά
  shipping_from: από {price}
  shipping_free: Δωρεάν
  vat: ΦΠΑ
  discount: Έκπτωση προϊόντων (ήδη στις τιμές)
  promotion_discount: Έκπτωση προσφοράς
  near_miss: Προσθέστε {amount} ακόμη για να ξεκλειδώσετε «{name}»
  near_miss_quantity: 'Προσθέστε {count} ακόμη τεμάχιο για να ξεκλειδώσετε «{name}» | Προσθέστε {count} ακόμη τεμάχια για να ξεκλειδώσετε «{name}»'
  near_miss_reward: 'Προσθέστε αυτό για να ξεκλειδώσετε «{name}» | Προσθέστε ένα από αυτά για να ξεκλειδώσετε «{name}»'
  total: Σύνολο
  proceed_to_checkout: Ολοκλήρωση Παραγγελίας
  fix_stock_issues_first: Διόρθωσε τα προβλήματα
  stock_status:
    out_of_stock: Το προϊόν δεν είναι διαθέσιμο
    limited_stock: "Διαθέσιμα μόνο {available} τεμάχια (έχετε {requested} στο καλάθι)"
    unavailable_title: Μη Διαθέσιμο
    limited_title: Περιορισμένη Διαθεσιμότητα
  stock_alert:
    title: Προβλήματα Διαθεσιμότητας
    description: Κάποια προϊόντα στο καλάθι σου δεν είναι διαθέσιμα στην επιθυμητή ποσότητα.
    fix_button: Αυτόματη Διόρθωση
  stock_fix:
    success_title: Το καλάθι ενημερώθηκε
    success_description: Οι ποσότητες προσαρμόστηκαν στη διαθέσιμη προϊόντα.
  recovered:
    title: Καλωσόρισες πίσω!
    description: Κρατήσαμε το καλάθι σου. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.
    merged_description: Προσθέσαμε προϊόντα από το αποθηκευμένο σου καλάθι σε αυτό που είχες. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.
en:
  home: Home
  payment_lookup_failed_title: Could not verify the payment
  payment_lookup_failed_description: We could not find your order. If you were charged you will get a confirmation email — otherwise please contact support.
  shopping_cart: Shopping Cart
  items_in_cart: "{count} items"
  empty:
    title: Your cart is empty
    description: Keep shopping
    description_long: You have not added any products to your cart yet
  order_summary: Order Summary
  b2b_pricing_applied: 'Wholesale pricing: {group}'
  b2b_pricing_applied_generic: Wholesale pricing
  b2b_below_minimum: The minimum wholesale order value is {minimum}. Add products to complete your order.
  subtotal: Subtotal
  shipping: Shipping
  shipping_from: from {price}
  shipping_free: Free
  vat: VAT
  discount: Product discount (already in prices)
  promotion_discount: Promotion discount
  near_miss: Add {amount} more to unlock {name}
  near_miss_quantity: 'Add {count} more item to unlock {name} | Add {count} more items to unlock {name}'
  near_miss_reward: 'Add this to unlock {name} | Add one of these to unlock {name}'
  total: Total
  proceed_to_checkout: Proceed to Checkout
  fix_stock_issues_first: Fix the problems
  stock_status:
    out_of_stock: This product is unavailable
    limited_stock: "Only {available} in stock (you have {requested} in your cart)"
    unavailable_title: Unavailable
    limited_title: Limited Stock
  stock_alert:
    title: Stock Problems
    description: Some products in your cart are not available in the requested quantity.
    fix_button: Auto Fix
  stock_fix:
    success_title: Cart updated
    success_description: Quantities were adjusted to the available stock.
  recovered:
    title: Welcome back!
    description: We kept your cart. Check the items before any of them sell out.
    merged_description: We added items from your saved cart to the one you had. Check the items before any of them sell out.
</i18n>
