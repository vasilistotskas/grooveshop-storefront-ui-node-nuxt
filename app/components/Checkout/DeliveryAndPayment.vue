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

const countries = computed(() => deliveryByCountry(
  policy.value ?? [],
  region => extractTranslated(region, 'name', locale.value) ?? undefined,
))

const countryName = computed(() => {
  const names = new Intl.DisplayNames([locale.value], { type: 'region' })
  return (code: string) => names.of(code) ?? code
})

const delivery = computed(() => {
  if (policyError.value) return t('delivery_unknown')
  if (!countries.value.length) return undefined
  const kilograms = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 3 })
  const kg = (grams: number) => kilograms.format(grams / 1000)

  const limits = countries.value.flatMap((country) => {
    const parts: string[] = []
    const { home, pickup, homeRegions, excludedRegions, homeMaxWeightGrams, pickupMaxWeightGrams } = country
    if (!home) parts.push(t('pickup_only'))
    else if (homeRegions.length) {
      parts.push(t(pickup ? 'home_regions_else_pickup' : 'regions_only', { regions: list(homeRegions) }))
    }
    else if (excludedRegions.length) {
      parts.push(t(pickup ? 'home_except_else_pickup' : 'regions_except', { regions: list(excludedRegions) }))
    }
    const weight = (key: string, grams: number | null) => {
      if (grams !== null) parts.push(t(key, { kg: kg(grams) }))
    }
    // One limit for the country where both kinds share it, or where there is
    // one kind; else each kind its own.
    if (home && pickup && homeMaxWeightGrams !== pickupMaxWeightGrams) {
      weight('home_up_to', homeMaxWeightGrams)
      weight('pickup_up_to', pickupMaxWeightGrams)
    }
    else {
      weight('up_to', home ? homeMaxWeightGrams : pickupMaxWeightGrams)
    }
    for (const { regions, maxWeightGrams } of country.lighterRegions) {
      parts.push(t('regions_up_to', { regions: list(regions), kg: kg(maxWeightGrams) }))
    }
    return parts.length ? [t('limit', { country: countryName.value(country.code), limits: parts.join(', ') })] : []
  })

  return [t('countries', { countries: list(countries.value.map(country => countryName.value(country.code))) }), ...limits].join(' ')
})

/** The store's ways to pay that `keys` name, or all of them, and its gift card. */
const waysFor = (keys?: ReadonlySet<string>) => acceptedPayments(
  (payWays.value?.results ?? []).filter(payWay => !keys || (payWay.key && keys.has(payWay.key))),
  getPaymentMethodName,
  giftCardsEnabled.value ? t('gift_card') : null,
)

// The ways some delivery takes, then each country that takes fewer. Until the
// policy has answered, nothing: a list that then narrows was a wrong one.
const payment = computed(() => {
  if (payWaysError.value) return t('payment_unknown')
  if (!policy.value && !policyError.value) return undefined
  const taken = countries.value.length
    ? new Set(countries.value.flatMap(country => country.payWayKeys))
    : undefined
  const ways = waysFor(taken)
  if (!ways.length) return undefined

  const fewer = countries.value.flatMap((country) => {
    const here = waysFor(new Set(country.payWayKeys))
    if (here.length === ways.length) return []
    const name = countryName.value(country.code)
    return [here.length ? t('only_ways', { country: name, ways: here.join(', ') }) : t('no_way', { country: name })]
  })

  return [t('payment', { ways: ways.join(', ') }), ...fewer].join(' ')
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
  home_except_else_pickup: "παράδοση στη διεύθυνση εκτός από ορισμένες περιοχές ({regions}), όπου μόνο σε σημείο παραλαβής"
  regions_except: "εκτός από ορισμένες περιοχές ({regions})"
  regions_up_to: "στη διεύθυνση σε ορισμένες περιοχές ({regions}) έως {kg}\_kg"
  only_ways: "{country}: μόνο {ways}."
  no_way: "{country}: κανένας διαθέσιμος τρόπος πληρωμής."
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
  home_except_else_pickup: "home delivery everywhere but {regions}, where pickup points only"
  regions_except: "everywhere but {regions}"
  regions_up_to: "to an address in {regions} up to {kg}\_kg"
  only_ways: "{country}: {ways} only."
  no_way: "{country}: no way to pay available."
  home_up_to: "to an address up to {kg}\_kg"
  pickup_up_to: "to a pickup point up to {kg}\_kg"
  delivery_unknown: Delivery options are shown while you check out.
  payment_unknown: Ways to pay are shown while you check out.
  payment: "Ways to pay: {ways}."
  gift_card: Gift card
</i18n>
