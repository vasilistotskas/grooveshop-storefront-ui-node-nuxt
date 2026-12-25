<script lang="ts" setup>
const props = defineProps({
  // The checkout's quote (``useCheckoutQuote``), ``null`` until Django
  // answered one. Every figure below is its own: the rows, and the
  // total the order is placed at, which reads "at payment" until the
  // quote prices the delivery and the pay way.
  quote: { type: Object as PropType<CartQuote | null>, default: null },
  // Whether a delivery method is chosen, so its quoted price counts
  // instead of the cheapest-delivery estimate.
  includeShipping: { type: Boolean, required: true },
  // The country the form names (alpha-2): the delivery estimate shows
  // only for the country it was priced for.
  shippingCountry: { type: String, default: '' },
  // Why Django refused the quote, said where the total would be; ``null``
  // while it answers.
  quoteRefusal: { type: String as PropType<string | null>, default: null },
  // The choices the quote priced (``useCheckoutQuote``'s ``quotedFor``):
  // the fee row is named after its pay way, never after a selection the
  // next quote has not priced yet.
  quotedFor: { type: Object as PropType<CartQuoteRequestRequest | null>, default: null },
  // Selected shipping method context — surfaced as a "selected"
  // callout on the payment step so the shopper can verify what
  // they picked at step 2 without scrolling back. Pass ``null`` (or
  // omit) on earlier steps to hide the alert.
  shippingSummary: {
    type: Object as PropType<{
      method: ShippingMethodKey
      lockerName?: string | null
      lockerId?: string | null
      lockerAddress?: string | null
      /**
       * Operator-uploaded logo media path from ``/api/v1/shipping/options``.
       * Pass ``ShippingOption.logoPath`` here so the summary mirrors
       * the picker. Falls back to the bundled per-method default
       * when null/undefined.
       */
      logoPath?: string | null
    } | null>,
    default: null,
  },
})

const { $i18n } = useNuxtApp()
const cartStore = useCartStore()
const { cart } = storeToRefs(cartStore)
const localePath = useLocalePath()
const { t } = useStoreI18n('components/variants/webside/Checkout/Sidebar')
const { getPaymentMethodName } = usePaymentMethod()
const { rejectionMessage } = usePromotionOffer()
const { from: shippingFrom, free: shippingEstimateFree } = useCartShippingFrom({
  country: () => props.shippingCountry,
})

const shippingSummaryView = computed(() => {
  const summary = props.shippingSummary
  if (!summary) return null
  const meta = getShippingMethodMeta(summary.method)
  const titleKey = `shipping_method_label.${summary.method}`
  return {
    icon: meta.icon,
    logo: resolveShippingLogo(summary.logoPath),
    title: t(titleKey),
    lockerName: summary.lockerName ?? null,
    lockerId: summary.lockerId ?? null,
    lockerAddress: summary.lockerAddress ?? null,
  }
})

// The quote's rows. Before a delivery method is chosen, the shipping
// row shows Django's cheapest-delivery estimate (``useCartShippingFrom``)
// or "Calculated next" when none is available.
const appliedPromotions = computed(() => props.quote?.appliedPromotions ?? [])
const effectiveShippingPrice = computed(() => props.quote?.shipping?.price ?? null)
const payWayCost = computed(() => props.quote?.paymentMethodFee?.amount ?? 0)
const loyaltyDiscount = computed(() => props.quote?.loyaltyDiscount ?? 0)
const giftCardAmount = computed(() => props.quote?.giftCardAmount ?? 0)
const checkoutTotal = computed(() => props.quote?.amountDue ?? null)

const emit = defineEmits<{
  /** Ask for the quote again with the same choices. */
  'retry-quote': []
}>()

// The pay way the quote priced. One without a key in this language
// (parler allows a blank one) is named generically.
const payWayName = computed(() => {
  const key = props.quote?.payWays?.find(row => row.id === props.quotedFor?.payWayId)?.key
  return key ? getPaymentMethodName(key) : t('pay_way_fee')
})

defineSlots<{
  'pay-ways'(props: object): any
  'items'(props: object): any
  'offer'(props: object): any
  'coupon'(props: object): any
  'gift-card'(props: object): any
  'loyalty'(props: object): any
  'points-earned'(props: object): any
  'button'(props: object): any
}>()
</script>

<template>
  <!--
    Plain <div> (no role) — axe flagged "Aside should not be
    contained in another landmark" because the checkout layout
    renders this sidebar inside <UMain> (the page's <main>
    landmark). Both <aside> and role="complementary" register as
    landmarks, so the only way to stop the nesting violation is to
    drop the landmark semantics entirely. The sidebar is a summary
    of the checkout form it sits next to, not tangential content,
    so losing the landmark role is also the right semantic call.
  -->
  <div id="checkout-sidebar">
    <UCard
      class="w-full"
      :ui="{
        body: `
          py-1
          sm:py-2
        `,
      }"
    >
      <template #header>
        <div class="flex items-center">
          <h3
            class="
              text-lg font-semibold text-primary-950
              dark:text-primary-50
            "
          >
            {{ t('title') }}
          </h3>
        </div>
      </template>

      <div class="space-y-4">
        <div
          class="
            border-primary-200
            dark:border-primary-800
          "
        >
          <slot name="items" />
        </div>

        <!-- The product the checkout offers to add -->
        <slot name="offer" />

        <!-- Selected shipping method recap. Renders on the payment
             step so the shopper can verify their pick from step 2
             without scrolling back. ``shippingSummary`` is null on
             earlier steps. -->
        <UAlert
          v-if="shippingSummaryView"
          color="success"
          variant="subtle"
          :title="shippingSummaryView.title"
        >
          <template #leading>
            <ImgWithFallback
              v-if="shippingSummaryView.logo"
              :src="shippingSummaryView.logo"
              alt=""
              width="40"
              height="28"
              fit="contain"
              format="webp"
              :modifiers="{ background: 'transparent' }"
              class="h-7 w-10 shrink-0 object-contain"
            />
            <UIcon
              v-else
              :name="shippingSummaryView.icon"
              class="size-5"
            />
          </template>
          <template
            v-if="shippingSummaryView.lockerName || shippingSummaryView.lockerAddress"
            #description
          >
            <div class="space-y-0.5 text-sm">
              <p v-if="shippingSummaryView.lockerName" class="font-medium">
                {{ shippingSummaryView.lockerName }}
                <span
                  v-if="shippingSummaryView.lockerId"
                  class="ms-1 text-xs opacity-80"
                >· {{ t('locker_id_short', { id: shippingSummaryView.lockerId }) }}</span>
              </p>
              <p
                v-if="shippingSummaryView.lockerAddress"
                class="text-xs opacity-80"
              >
                {{ shippingSummaryView.lockerAddress }}
              </p>
            </div>
          </template>
        </UAlert>

        <!-- Coupon Code Slot -->
        <template v-if="$slots.coupon">
          <slot name="coupon" />
        </template>

        <!-- Gift Card Slot -->
        <template v-if="$slots['gift-card']">
          <slot name="gift-card" />
        </template>

        <!-- Loyalty Points Redemption Slot -->
        <template v-if="$slots.loyalty">
          <slot name="loyalty" />
        </template>

        <!-- Wholesale badge — the line prices above already carry the
             group pricing (server-computed on the cart), this just says
             WHY they differ from the catalogue. -->
        <UBadge
          v-if="cart?.b2bPricing?.applied"
          color="info"
          variant="subtle"
          icon="i-heroicons-briefcase"
          class="w-full justify-center"
        >
          {{ cart.b2bPricing.groupName
            ? t('b2b_pricing_applied', { group: cart.b2bPricing.groupName })
            : t('b2b_pricing_applied_generic') }}
        </UBadge>
        <!-- A coupon attached to the cart that order creation would
             refuse (the quote's ``blockingCoupon``): said before Place
             order, with Django's reason, so the order is not refused. -->
        <UAlert
          v-if="quote?.blockingCoupon"
          color="warning"
          variant="subtle"
          icon="i-heroicons-ticket"
          :title="t('coupon_blocked', { code: quote.blockingCoupon.code })"
          :description="`${rejectionMessage(quote.blockingCoupon.reason)}. ${t('coupon_blocked_hint')}`"
        />
        <UAlert
          v-if="cart?.b2bPricing?.belowMinimum"
          color="warning"
          variant="subtle"
          icon="i-heroicons-exclamation-triangle"
          :description="t('b2b_below_minimum', {
            minimum: $i18n.n(Number(cart.b2bPricing.minOrderValue ?? 0), 'currency'),
          })"
        />

        <div
          class="
            space-y-3 border-t border-primary-200 pt-4
            dark:border-primary-800
          "
        >
          <div class="flex items-center justify-between">
            <span
              class="
                text-primary-950
                dark:text-primary-50
              "
            >{{ t('items_unique') }}</span>
            <span
              class="
                font-bold text-primary-950
                dark:text-primary-50
              "
            >{{ cart?.totalItemsUnique }}</span>
          </div>
          <div class="flex items-center justify-between">
            <span
              class="
                text-primary-950
                dark:text-primary-50
              "
            >{{ t('subtotal') }}</span>
            <span
              class="
                font-bold text-primary-950
                dark:text-primary-50
              "
            >{{ quote ? $i18n.n(quote.itemsSubtotal, 'currency') : '—' }}</span>
          </div>
          <div class="flex items-center justify-between">
            <span
              class="
                text-primary-950
                dark:text-primary-50
              "
            >
              {{ t('shipping') }}
            </span>
            <template v-if="!includeShipping">
              <span
                v-if="shippingEstimateFree"
                class="font-bold text-success"
              >{{ t('free') }}</span>
              <span
                v-else-if="shippingFrom"
                class="
                  font-bold text-primary-950
                  dark:text-primary-50
                "
              >{{ t('shipping_from', { price: $i18n.n(shippingFrom.price, { key: 'currency', currency: shippingFrom.currency }) }) }}</span>
              <span
                v-else
                class="
                  text-sm text-primary-950
                  dark:text-primary-50
                "
              >{{ t('calculated_next') }}</span>
            </template>
            <span
              v-else-if="effectiveShippingPrice === null"
              class="
                font-bold text-primary-950
                dark:text-primary-50
              "
            >—</span>
            <span
              v-else-if="effectiveShippingPrice === 0"
              class="font-bold text-success"
            >{{ t('free') }}</span>
            <span
              v-else
              class="
                font-bold text-primary-950
                dark:text-primary-50
              "
            >{{ $i18n.n(effectiveShippingPrice, 'currency') }}</span>
          </div>
          <div
            v-if="payWayCost > 0"
            class="flex items-center justify-between"
          >
            <span
              class="
                text-primary-950
                dark:text-primary-50
              "
            >{{ payWayName }}</span>
            <span
              class="
                font-bold text-primary-950
                dark:text-primary-50
              "
            >{{ $i18n.n(payWayCost, 'currency') }}</span>
          </div>
          <!-- One row per offer that took money off — the shopper sees
               WHICH offers applied, and a coupon is credited only with
               what it earned. The amounts sum to promotionDiscount. -->
          <div
            v-for="promo in appliedPromotions"
            :key="`promo-${promo.promotionId}-${promo.code ?? 'auto'}`"
            class="flex items-start justify-between gap-3"
          >
            <span class="flex flex-wrap items-center gap-1.5 text-success">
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
            <span class="shrink-0 font-bold text-success">-{{ $i18n.n(Number(promo.amount ?? 0), 'currency') }}</span>
          </div>
          <WebsideCheckoutGiftItem
            v-for="gift in cart?.promotionGiftItems || []"
            :key="`gift-${gift.promotionId}-${gift.productId}`"
            :gift="gift"
          />
          <div
            v-if="loyaltyDiscount > 0"
            class="flex items-center justify-between"
          >
            <span class="text-success">{{ t('loyalty_discount') }}</span>
            <span class="font-bold text-success">-{{ $i18n.n(loyaltyDiscount, 'currency') }}</span>
          </div>
          <div
            v-if="giftCardAmount > 0"
            class="flex items-center justify-between"
          >
            <span class="text-success">{{ t('gift_card') }}</span>
            <span class="font-bold text-success">-{{ $i18n.n(giftCardAmount, 'currency') }}</span>
          </div>
        </div>

        <!-- Points Earned Slot -->
        <template v-if="$slots['points-earned']">
          <slot name="points-earned" />
        </template>

        <div
          class="
            flex items-center justify-between border-t border-primary-200 pt-4
            dark:border-primary-800
          "
        >
          <span
            class="
              text-lg font-bold text-primary-950
              dark:text-primary-50
            "
          >{{ t('total') }}</span>
          <span
            v-if="checkoutTotal !== null"
            class="
              text-xl font-bold text-primary-600
              dark:text-primary-400
            "
          >{{ $i18n.n(checkoutTotal, 'currency') }}</span>
          <span
            v-else-if="quoteRefusal"
            class="
              text-xl font-bold text-primary-950
              dark:text-primary-50
            "
          >—</span>
          <span
            v-else
            class="
              text-sm text-primary-950
              dark:text-primary-50
            "
          >{{ t('calculated_at_payment') }}</span>
        </div>
        <div
          v-if="checkoutTotal === null && quoteRefusal"
          class="flex items-start justify-between gap-3"
        >
          <p
            role="status"
            class="text-sm text-warning"
          >
            {{ t('quote_refused', { reason: quoteRefusal }) }}
          </p>
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            class="shrink-0 p-0"
            @click="() => emit('retry-quote')"
          >
            {{ t('retry_quote') }}
          </UButton>
        </div>
      </div>

      <template #footer>
        <div class="space-y-4">
          <slot name="button" />

          <UButton
            color="info"
            variant="ghost"
            size="sm"
            icon="i-heroicons-question-mark-circle"
            block
            :to="localePath('contact')"
            target="_blank"
          >
            {{ t('need_help') }}
          </UButton>
        </div>
      </template>
    </UCard>
  </div>
</template>

<i18n lang="yaml">
el:
  title: Ολοκλήρωση αγοράς
  items_unique: Προϊόντα
  subtotal: Υποσύνολο
  shipping: Μεταφορικά
  shipping_from: από {price}
  calculated_next: Στο επόμενο βήμα
  free: Δωρεάν
  total: Σύνολο
  calculated_at_payment: Υπολογίζεται στην πληρωμή
  quote_refused: "Δεν υπολογίστηκε το σύνολο: {reason}"
  retry_quote: Δοκίμασε ξανά
  coupon_blocked: Το κουπόνι {code} δεν ισχύει για αυτή την παραγγελία
  coupon_blocked_hint: Αφαίρεσέ το από το καλάθι για να ολοκληρώσεις την παραγγελία.
  pay_way_fee: Προμήθεια Τρόπου πληρωμής
  loyalty_discount: Έκπτωση πόντων
  promotion_discount: Έκπτωση προσφοράς
  gift_card: Δωροκάρτα
  b2b_pricing_applied: 'Τιμές χονδρικής: {group}'
  b2b_pricing_applied_generic: Τιμές χονδρικής
  b2b_below_minimum: Η ελάχιστη αξία παραγγελίας χονδρικής είναι {minimum}. Πρόσθεσε προϊόντα για να ολοκληρώσεις την παραγγελία.
  need_help: Χρειάζεσαι βοήθεια;
  shipping_method_label:
    home_delivery: Παράδοση στη διεύθυνσή σας
    box_now_locker: BOX NOW Locker
    acs_smartpoint: ACS Smartpoint
  locker_id_short: 'ID {id}'
en:
  title: Checkout
  items_unique: Products
  subtotal: Subtotal
  shipping: Shipping
  shipping_from: from {price}
  calculated_next: Calculated next
  free: Free
  total: Total
  calculated_at_payment: Calculated at payment
  quote_refused: "The total could not be worked out: {reason}"
  retry_quote: Try again
  coupon_blocked: Coupon {code} cannot be used with this order
  coupon_blocked_hint: Remove it from your cart to place the order.
  pay_way_fee: Payment method fee
  loyalty_discount: Points discount
  promotion_discount: Offer discount
  gift_card: Gift card
  b2b_pricing_applied: 'Wholesale prices: {group}'
  b2b_pricing_applied_generic: Wholesale prices
  b2b_below_minimum: The minimum wholesale order value is {minimum}. Add more items to place the order.
  need_help: Need help?
  shipping_method_label:
    home_delivery: Delivery to your address
    box_now_locker: BOX NOW Locker
    acs_smartpoint: ACS Smartpoint
  locker_id_short: 'ID {id}'
</i18n>
