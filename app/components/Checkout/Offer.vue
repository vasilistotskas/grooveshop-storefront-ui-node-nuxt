<script lang="ts" setup>
/**
 * The one product the checkout offers to add to the order (the quote's
 * `checkoutOffer`, `useCheckoutSubmit`), under the lines of the summary.
 * One component for every design, painted with tokens.
 *
 * Nothing is added or ticked beforehand: only the press adds it (Directive
 * 2011/83/EU art. 22). It is a tied offer, not a price reduction (Commission
 * notice 2021/C 526/02), so the line says its condition and what the other
 * price is, with no percentage and no struck-through price. Goods sold by
 * weight or volume say beside each of the two what a unit costs
 * (`pricePerUnit`, whose `priorAmount` is that of `price`); that text and the
 * line above it are locked (`shared/constants/lockedTexts.ts`). Both prices are Django's. The
 * offer's own name is the store's and may hold a "-50%", so it goes to the
 * events and is not shown.
 *
 * The button is never `disabled` (nor `loading`, which disables it): that
 * drops the keyboard's focus. The row leaves once the product is in the cart,
 * and the focus with it, so the line that says it was added takes both the
 * row's place and the focus.
 */
const props = defineProps<{
  offer: QuoteCheckoutOffer | null
  /** The quote's currency. */
  currency?: string
  /** The offer cannot be added now: the quote is on its way, or an order is. */
  busy: boolean
  /** Adds one unit, and rejects with Django's refusal. */
  add: () => Promise<void>
}>()

const { t, n } = useStoreI18n('components/Checkout/Offer')
const ga4 = useGA4()
const headingId = useId()

const row = useTemplateRef<HTMLElement>('row')
const outcomeLine = useTemplateRef<HTMLElement>('outcomeLine')
const outcome = ref<{ text: string, failed: boolean } | null>(null)
// The next quote takes the row away before the add is over: the live region
// stays between the two, as one made with its text already in it is not read.
const adding = ref(false)

/** What a unit of it costs at each of the two prices; none for a product whose pack states no quantity. */
const perUnit = computed(() => props.offer?.pricePerUnit ?? null)

const price = (amount: number) => n(amount, { key: 'currency', currency: props.currency })

const promotionOf = (offer: QuoteCheckoutOffer): GA4PromotionData => ({
  promotion_id: String(offer.promotionId),
  promotion_name: offer.name,
  creative_name: offer.product.name,
  creative_slot: 'checkout_summary',
})

const viewed = reactive(new Set<number>())
useGA4Visibility(
  ga4.canTrack,
  () => row.value && props.offer && !viewed.has(props.offer.promotionId) ? [row.value] : [],
  () => {
    if (!props.offer) return
    ga4.trackViewPromotion(promotionOf(props.offer))
    viewed.add(props.offer.promotionId)
  },
)

async function onAdd() {
  const offered = props.offer
  if (!offered || props.busy) return
  outcome.value = null
  adding.value = true
  ga4.trackSelectPromotion(promotionOf(offered))
  try {
    await props.add()
    outcome.value = { text: t('added', { name: offered.product.name }), failed: false }
  }
  catch (error: unknown) {
    outcome.value = { text: describeApiError(error, { fallback: t('failed') }).description, failed: true }
  }
  finally {
    adding.value = false
  }
  await nextTick()
  // The button went with its row while it had the focus. A shopper who moved
  // on meanwhile keeps their place, and the live region tells them.
  if (props.offer?.product.id !== offered.product.id && document.activeElement === document.body) {
    outcomeLine.value?.focus({ preventScroll: true })
  }
}
</script>

<template>
  <div
    v-if="offer || outcome || adding"
    class="flex flex-col gap-3"
    data-testid="checkout-offer"
  >
    <!-- Keyed: the next offer is another button, which a second press meant
         for this one must not reach. -->
    <div
      v-if="offer"
      :key="offer.product.id"
      ref="row"
      role="group"
      :aria-labelledby="headingId"
      class="flex gap-3 rounded-lg border border-dashed border-accented p-3"
    >
      <span class="size-14 shrink-0 overflow-hidden rounded-lg bg-elevated">
        <ImgWithFallback
          :src="offer.product.mainImagePath"
          alt=""
          :width="56"
          :height="56"
          fit="contain"
          background="transparent"
          loading="lazy"
          densities="x1 x2"
          class="size-full object-contain"
        />
      </span>
      <div class="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p
          :id="headingId"
          class="text-xs text-toned"
        >
          {{ t('heading') }}
        </p>
        <p class="text-sm font-medium wrap-anywhere text-highlighted">
          {{ offer.product.name }}
        </p>
        <!-- Each price per unit right after its own price, both as words of the
             sentence: neither is a reduction of the other, so none is struck through. -->
        <i18n-t
          keypath="prices"
          tag="p"
          class="text-sm text-default"
        >
          <template #offerPrice>
            <span>{{ price(offer.offerPrice) }}</span><template v-if="perUnit">
              <!-- The brackets stay with what they hold. -->
              {{ ' ' }}<span class="inline-block">(<ProductPricePerUnit
                :amount="perUnit.amount"
                :per="perUnit.per"
                class="inline!"
              />)</span>
            </template>
          </template>
          <template #price>
            <span>{{ price(offer.price) }}</span><template v-if="perUnit && perUnit.priorAmount !== null">
              <!-- The brackets stay with what they hold. -->
              {{ ' ' }}<span class="inline-block">(<ProductPricePerUnit
                :amount="perUnit.priorAmount"
                :per="perUnit.per"
                class="inline!"
              />)</span>
            </template>
          </template>
        </i18n-t>
        <UButton
          :label="t('add')"
          :aria-label="t('add_product', { name: offer.product.name })"
          :icon="busy ? 'i-lucide-loader-circle' : 'i-lucide-plus'"
          :ui="{ leadingIcon: busy ? 'animate-spin' : '' }"
          :aria-disabled="busy"
          :aria-busy="busy"
          color="neutral"
          variant="outline"
          size="sm"
          class="
            mt-1
            max-lg:min-h-11
          "
          :class="{ 'cursor-not-allowed opacity-75': busy }"
          data-testid="checkout-offer-add"
          @click="onAdd"
        />
      </div>
    </div>

    <!-- In the page before it has something to say, or it is not announced. -->
    <p
      ref="outcomeLine"
      role="status"
      tabindex="-1"
      data-testid="checkout-offer-outcome"
      class="text-sm text-highlighted"
      :class="{ 'sr-only': !outcome }"
    >
      <template v-if="outcome">
        <UIcon
          :name="outcome.failed ? 'i-lucide-triangle-alert' : 'i-lucide-circle-check'"
          class="me-1.5 size-4 shrink-0 align-text-bottom"
          :class="outcome.failed ? 'text-warning' : 'text-success'"
          aria-hidden="true"
        />{{ outcome.text }}
      </template>
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  heading: Προσθέστε στην παραγγελία σας
  prices: "{offerPrice} μαζί με την παραγγελία σας, μόνο του {price}"
  add: Προσθήκη
  add_product: "Προσθήκη: {name}"
  added: "Προστέθηκε στην παραγγελία: {name}"
  failed: Το προϊόν δεν προστέθηκε.
en:
  heading: Add to your order
  prices: "{offerPrice} with your order, {price} on its own"
  add: Add
  add_product: "Add: {name}"
  added: "Added to your order: {name}"
  failed: The product was not added.
</i18n>
