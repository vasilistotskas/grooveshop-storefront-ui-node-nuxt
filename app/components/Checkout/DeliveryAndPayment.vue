<script setup lang="ts">
/**
 * Where the store delivers, with any limit, and how it takes payment: said
 * before the order (Directive 2011/83/EU art. 8(3); ν. 2251/1994 art. 3δ(3)),
 * beside the cart page's checkout button and above the checkout's first step,
 * the one place every order passes. One component for every design, painted
 * with tokens. Everything is read, never typed, and its words are locked
 * (`shared/constants/lockedTexts.ts`): a reworded one could drop a limit.
 *
 * A shipping policy or a list of pay ways that cannot be read says so in place
 * of its line; the order is never held up by it.
 */
const { t, locale } = useStoreI18n('components/Checkout/DeliveryAndPayment')
const cartEnabled = useStoreFeature('cart')
const giftCardsEnabled = useStoreFeature('giftCards')
const { getPaymentMethodName } = usePaymentMethod()

// Never awaited: the page does not wait for a sentence.
const { data: policy, error: policyError } = useShippingPolicy()
const { data: payWays, error: payWaysError } = useStorePayWays()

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
    const weight = (key: string, grams: number | null) => {
      if (grams !== null) parts.push(t(key, { kg: kilograms.format(grams / 1000) }))
    }
    // One limit for the country where both kinds share it, or where there is
    // one kind; else each kind its own.
    const { home, pickup, homeMaxWeightGrams, pickupMaxWeightGrams } = country
    if (home && pickup && homeMaxWeightGrams !== pickupMaxWeightGrams) {
      weight('home_up_to', homeMaxWeightGrams)
      weight('pickup_up_to', pickupMaxWeightGrams)
    }
    else {
      weight('up_to', home ? homeMaxWeightGrams : pickupMaxWeightGrams)
    }
    return parts.length ? [t('limit', { country: nameOf(country.code), limits: parts.join(', ') })] : []
  })

  return [t('countries', { countries: list(countries.map(country => nameOf(country.code))) }), ...limits].join(' ')
})

const payment = computed(() => {
  if (payWaysError.value) return t('payment_unknown')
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
  home_regions_else_pickup: "παράδοση στη διεύθυνση μόνο σε ορισμένες περιοχές ({regions}), αλλού σε σημείο παραλαβής"
  regions_only: "μόνο σε ορισμένες περιοχές ({regions})"
  # \_ is YAML's no-break space: the number never wraps away from its unit.
  up_to: "έως {kg}\_kg"
  home_up_to: "στη διεύθυνση έως {kg}\_kg"
  pickup_up_to: "σε σημείο παραλαβής έως {kg}\_kg"
  delivery_unknown: Οι επιλογές παράδοσης εμφανίζονται κατά την ολοκλήρωση της παραγγελίας.
  payment_unknown: Οι τρόποι πληρωμής εμφανίζονται κατά την ολοκλήρωση της παραγγελίας.
  payment: "Τρόποι πληρωμής: {ways}."
  gift_card: Δωροκάρτα
en:
  countries: "We deliver to: {countries}."
  limit: "{country}: {limits}."
  pickup_only: pickup points only
  home_regions_else_pickup: "home delivery only to {regions}, elsewhere to a pickup point"
  regions_only: "only to {regions}"
  up_to: "up to {kg}\_kg"
  home_up_to: "to an address up to {kg}\_kg"
  pickup_up_to: "to a pickup point up to {kg}\_kg"
  delivery_unknown: Delivery options are shown while you check out.
  payment_unknown: Ways to pay are shown while you check out.
  payment: "Ways to pay: {ways}."
  gift_card: Gift card
</i18n>
