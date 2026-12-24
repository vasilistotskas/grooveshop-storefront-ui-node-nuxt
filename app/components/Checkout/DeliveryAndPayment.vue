<script setup lang="ts">
/**
 * Where the store delivers, with any limit, and how it takes payment: said
 * before the order (Directive 2011/83/EU art. 8(3); ν. 2251/1994 art. 3δ(3)),
 * beside the cart page's checkout button and above the checkout's first step,
 * the one place every order passes. One component for every design, painted
 * with tokens. Everything is read, never typed, and its words are locked
 * (`shared/constants/lockedTexts.ts`): a reworded one could drop a limit.
 *
 * A shipping policy that cannot be read says so in place of the delivery
 * line; the order is never held up by it.
 */
const { t, locale } = useStoreI18n('components/Checkout/DeliveryAndPayment')
const cartEnabled = useStoreFeature('cart')
const giftCardsEnabled = useStoreFeature('giftCards')
const { getPaymentMethodName } = usePaymentMethod()

// Never awaited: the page does not wait for a sentence.
const { data: policy, error: policyError } = useShippingPolicy()
const { data: payWays } = useStorePayWays()

const list = (items: string[]) => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(items)

const delivery = computed(() => {
  if (policyError.value) return t('delivery_unknown')
  const countries = deliveryByCountry(
    policy.value ?? [],
    region => extractTranslated(region, 'name', locale.value) ?? undefined,
  )
  if (!countries.length) return undefined
  const names = new Intl.DisplayNames([locale.value], { type: 'region' })
  const nameOf = (code: string) => names.of(code) ?? code
  const kilograms = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 3 })

  const limits = countries.flatMap((country) => {
    const parts: string[] = []
    if (!country.home) parts.push(t('pickup_only'))
    else if (country.homeRegions.length) {
      parts.push(t(country.pickup ? 'home_regions_else_pickup' : 'regions_only', { regions: list(country.homeRegions) }))
    }
    if (country.maxWeightGrams !== null) parts.push(t('up_to', { kg: kilograms.format(country.maxWeightGrams / 1000) }))
    return parts.length ? [t('limit', { country: nameOf(country.code), limits: parts.join(', ') })] : []
  })

  return [t('countries', { countries: list(countries.map(country => nameOf(country.code))) }), ...limits].join(' ')
})

const payment = computed(() => {
  const ways = acceptedPayments(
    payWays.value?.results ?? [],
    getPaymentMethodName,
    giftCardsEnabled.value ? t('gift_card') : null,
  )
  return ways.length ? t('payment', { ways: ways.join(', ') }) : undefined
})
</script>

<template>
  <div
    v-if="cartEnabled && (delivery || payment)"
    class="flex flex-col gap-1 text-sm text-toned"
    data-testid="delivery-and-payment"
  >
    <p v-if="delivery">
      {{ delivery }}
    </p>
    <p v-if="payment">
      {{ payment }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  countries: "Χώρες παράδοσης: {countries}."
  limit: "{country}: {limits}."
  pickup_only: μόνο σε σημείο παραλαβής
  home_regions_else_pickup: "παράδοση στη διεύθυνση μόνο σε {regions}, αλλού σε σημείο παραλαβής"
  regions_only: "μόνο σε {regions}"
  # \_ is YAML's no-break space: the number never wraps away from its unit.
  up_to: "έως {kg}\_kg"
  delivery_unknown: Οι επιλογές παράδοσης εμφανίζονται στο επόμενο βήμα.
  payment: "Τρόποι πληρωμής: {ways}."
  gift_card: Δωροκάρτα
en:
  countries: "We deliver to: {countries}."
  limit: "{country}: {limits}."
  pickup_only: pickup points only
  home_regions_else_pickup: "home delivery only to {regions}, elsewhere to a pickup point"
  regions_only: "only to {regions}"
  up_to: "up to {kg}\_kg"
  delivery_unknown: Delivery options are shown on the next step.
  payment: "Ways to pay: {ways}."
  gift_card: Gift card
</i18n>
