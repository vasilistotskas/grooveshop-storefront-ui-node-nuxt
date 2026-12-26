<script lang="ts">
import { h } from 'vue'
import Page from '~/components/Storefront/CartPage.vue'
import Cart from '~/components/Storefront/Cart.vue'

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
const { t } = useStoreI18n('components/Storefront/Cart')
const { getStockStatusMessage, clearCart } = cartStore
const toast = useToast()
const { notify } = useApiError()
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
  toast.add({
    title: t('payment_lookup_failed_title'),
    description: t('payment_lookup_failed_description'),
    color: 'error',
  })
  router.replace({ query: { ...route.query, paymentError: undefined } })
    .catch(() => {})
})

const breadcrumb = computed(() => [{ label: t('shopping_cart') }])

// Free delivery: the cart's own progress, Django's cheapest route to it.
const freeDeliveryUnlocked = computed(() => cart.value?.freeShippingProgress?.free === true)

const total = computed(() => cart.value?.payableTotal ?? 0)

const isConfirmingClear = ref(false)
const clearing = ref(false)

const onClearCart = async () => {
  clearing.value = true
  try {
    await clearCart()
    isConfirmingClear.value = false
  }
  catch (error) {
    log.error({ action: 'cart:clearPage', error })
    notify('Cart:1', error, { title: t('clear.error_title') })
  }
  finally {
    clearing.value = false
  }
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
  <!-- `data-action-bar` tells the footer to keep its last line clear of
       the floating checkout bar (Chrome/Footer.vue). -->
  <div :data-action-bar="!initialLoading && cart?.items?.length ? '' : undefined">
    <UContainer
      class="
        flex flex-col gap-6 pt-6 pb-14
        lg:gap-8 lg:pb-22
      "
    >
      <PageBreadcrumb :items="breadcrumb" />

      <header class="flex flex-col gap-2">
        <h1
          class="
            font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
            text-highlighted
            lg:text-[2.25rem]/[1.1]
          "
        >
          {{ t('title') }}
        </h1>
        <p
          v-if="!initialLoading && cart?.totalItems"
          class="text-toned"
        >
          {{ t('items_in_cart', { count: cart.totalItems }, cart.totalItems) }}
          <span
            v-if="freeDeliveryUnlocked"
            class="lg:hidden"
          >· {{ t('free_delivery_unlocked') }}</span>
        </p>
        <USkeleton
          v-else-if="initialLoading"
          class="h-6 w-24"
        />
      </header>

      <OrderAwaitingPaymentReminder />

      <UAlert
        v-if="showRecoveredBanner"
        color="info"
        variant="soft"
        icon="i-lucide-shopping-cart"
        :title="t('recovered.title')"
        :description="t(recoveredDescription)"
        :close="true"
        @update:open="(open: boolean) => !open && (wasRecovered = false)"
      />

      <UAlert
        v-if="!initialLoading && hasStockIssues"
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        :title="t('stock_alert.title')"
      />

      <LazyEmptyState
        v-if="!initialLoading && !cart?.items?.length"
        class="w-full"
        :title="t('empty.title')"
        :description="t('empty.description_long')"
      >
        <template #icon>
          <UIcon
            name="i-lucide-shopping-cart"
            size="xl"
          />
        </template>
        <template #actions>
          <UButton
            :to="localePath('index')"
            color="secondary"
            variant="solid"
            size="lg"
            icon="i-lucide-arrow-right"
            trailing
          >
            {{ t('empty.description') }}
          </UButton>
        </template>
      </LazyEmptyState>

      <div
        v-else
        class="
          grid grid-cols-[minmax(0,1fr)] gap-6
          lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10
        "
      >
        <div class="flex min-w-0 flex-col gap-4">
          <template v-if="!initialLoading && cart?.items?.length">
            <CartBanners
              :progress="cart.freeShippingProgress"
              :near-misses="getOfferNearMisses"
            />

            <ul class="flex flex-col divide-y divide-default">
              <li
                v-for="cartItem in cart.items"
                :key="cartItem.id"
                class="flex flex-col gap-3 py-5"
              >
                <UAlert
                  v-if="getStockStatusMessage(cartItem)"
                  :color="getStockStatusMessage(cartItem)?.severity === 'error' ? 'error' : 'warning'"
                  variant="soft"
                  :icon="getStockStatusMessage(cartItem)?.severity === 'error' ? 'i-lucide-circle-x' : 'i-lucide-triangle-alert'"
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

                <CartItemCard :cart-item="cartItem" />
              </li>
            </ul>

            <CartExtras :group="extras">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <UButton
                  :to="localePath('products')"
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-chevron-left"
                >
                  {{ t('continue_shopping') }}
                </UButton>
                <UButton
                  color="neutral"
                  variant="ghost"
                  @click="() => { isConfirmingClear = true }"
                >
                  {{ t('clear.cta') }}
                </UButton>
              </div>
            </CartExtras>
          </template>

          <div
            v-else
            class="flex flex-col divide-y divide-default"
          >
            <div
              v-for="index in (cart?.items?.length || 2)"
              :key="index"
              class="flex gap-4 py-5"
            >
              <USkeleton class="size-24 shrink-0 rounded-xl" />
              <div class="flex flex-1 flex-col gap-3">
                <USkeleton class="h-5 w-48" />
                <USkeleton class="h-4 w-32" />
                <USkeleton class="h-8 w-32" />
              </div>
            </div>
          </div>
        </div>

        <div class="lg:sticky lg:top-24 lg:self-start">
          <CartSummary v-if="!initialLoading && cart?.items?.length" />
          <div
            v-else
            class="
              flex flex-col gap-4 rounded-[1.25rem] bg-default p-5 ring
              ring-default
            "
          >
            <USkeleton class="h-7 w-40" />
            <USkeleton class="h-5 w-full" />
            <USkeleton class="h-5 w-full" />
            <USkeleton class="h-11 w-full" />
          </div>
        </div>
      </div>

      <LazyProductSuggestions
        v-if="!saved && suggestionsEnabled && getCartProductIds.length"
        surface="cart"
        :seed-ids="getCartProductIds"
        hydrate-on-visible
      />
      <LazyProductSuggestions
        v-else-if="!saved && suggestionsEnabled && !initialLoading && !cart?.items?.length"
        surface="empty_cart"
        hydrate-on-visible
      />
    </UContainer>

    <ClientOnly>
      <CartActionBar
        v-if="!initialLoading && cart?.items?.length"
        :total="total"
        :blocked="hasStockIssues"
      />
    </ClientOnly>

    <UModal
      v-model:open="isConfirmingClear"
      :title="t('clear.title')"
      :description="t('clear.description')"
      :dismissible="!clearing"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <UButton
            color="neutral"
            variant="ghost"
            :disabled="clearing"
            @click="() => { isConfirmingClear = false }"
          >
            {{ t('clear.cancel') }}
          </UButton>
          <UButton
            color="error"
            variant="outline"
            icon="i-lucide-trash-2"
            :loading="clearing"
            @click="onClearCart"
          >
            {{ t('clear.confirm') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  payment_lookup_failed_title: Σφάλμα επαλήθευσης πληρωμής
  payment_lookup_failed_description: Δεν μπορέσαμε να εντοπίσουμε την παραγγελία σου. Αν χρεώθηκες, θα λάβεις email επιβεβαίωσης — αλλιώς επικοινώνησε με την υποστήριξη.
  shopping_cart: Καλάθι Αγορών
  title: Το καλάθι σου
  items_in_cart: "{count} προϊόν | {count} προϊόντα"
  free_delivery_unlocked: δωρεάν μεταφορικά
  continue_shopping: Συνέχεια αγορών
  empty:
    title: Το καλάθι σου είναι άδειο
    description: Συνέχεια
    description_long: Δεν έχεις προσθέσει ακόμα προϊόντα στο καλάθι σου
  clear:
    cta: Άδειασμα καλαθιού
    title: Να αδειάσει το καλάθι;
    description: Θα αφαιρεθούν όλα τα προϊόντα από το καλάθι σου.
    cancel: Άκυρο
    confirm: Άδειασμα καλαθιού
    error_title: Το καλάθι δεν άδειασε
  stock_status:
    out_of_stock: Το προϊόν δεν είναι διαθέσιμο
    limited_stock: "Διαθέσιμα μόνο {available} τεμάχια (έχετε {requested} στο καλάθι)"
    unavailable_title: Μη Διαθέσιμο
    limited_title: Περιορισμένη Διαθεσιμότητα
  stock_alert:
    title: Προβλήματα Διαθεσιμότητας
  recovered:
    title: Καλωσόρισες πίσω!
    description: Κρατήσαμε το καλάθι σου. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.
    merged_description: Προσθέσαμε προϊόντα από το αποθηκευμένο σου καλάθι σε αυτό που είχες. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.
en:
  payment_lookup_failed_title: Could not verify the payment
  payment_lookup_failed_description: We could not find your order. If you were charged you will get a confirmation email — otherwise please contact support.
  shopping_cart: Shopping Cart
  title: Your cart
  items_in_cart: "{count} item | {count} items"
  free_delivery_unlocked: free delivery unlocked
  continue_shopping: Continue shopping
  empty:
    title: Your cart is empty
    description: Keep shopping
    description_long: You have not added anything to your cart yet
  clear:
    cta: Empty cart
    title: Empty your cart?
    description: Every item will be removed from your cart.
    cancel: Cancel
    confirm: Empty cart
    error_title: The cart could not be emptied
  stock_status:
    out_of_stock: This product is unavailable
    limited_stock: "Only {available} in stock (you have {requested} in your cart)"
    unavailable_title: Unavailable
    limited_title: Limited Stock
  stock_alert:
    title: Stock Problems
  recovered:
    title: Welcome back
    description: We kept your cart. Check the items before any of them sell out.
    merged_description: We added items from your saved cart to the one you had. Check the items before any of them sell out.
</i18n>
