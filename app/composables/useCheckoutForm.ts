import * as z from 'zod'

export async function useCheckoutForm() {
  const { $i18n } = useNuxtApp()
  const t = $i18n.t.bind($i18n)
  const n = $i18n.n.bind($i18n)
  const locale = computed(() => $i18n.locale.value)
  const toast = useToast()
  const { getPaymentMethodName } = usePaymentMethod()

  const cartStore = useCartStore()
  const { getCartItems, cart } = storeToRefs(cartStore)
  const tenantStore = useTenantStore()
  const wholesaleEnabled = useStoreFeature('wholesale')
  const { loggedIn, user } = useUserSession()
  // Every dial code, not only the shippable countries: the phone is
  // validated against the country picked in the phone field.
  const { data: phoneCountries } = usePhoneCountries()

  // Form state
  const formState = reactive({
    // Personal Info
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    // The phone country the shopper picked (alpha-2); empty while the
    // picker follows ``country``. ``phone`` itself is E.164.
    phoneCountry: '',
    // Address
    country: '',
    countryId: undefined as string | undefined,
    region: '',
    regionId: undefined as string | undefined,
    city: '',
    zipcode: '',
    street: '',
    streetNumber: '',
    // What the street line leaves out (apartment, floor, building):
    // optional, printed under the street for the courier.
    addressLine2: '',
    // What the street's field put on that line itself, kept as long as the
    // line is: a return to the step takes it back with its street.
    movedRest: null as MovedRest | null,
    customerNotes: '',
    // The buyer refuses the marketing email sent without asking first
    // (`MarketingOptOut`); it goes with the order alone.
    marketingOptOut: false,
    // Shipping method (Step 1 — new)
    shippingMethod: 'home_delivery' as ShippingMethodKey,
    boxnowLockerId: '' as string,
    boxnowLocker: null as BoxNowPickedLocker | null,
    // ACS Smartpoint locker pickup (Phase 2). Picker UI is server-side
    // — we hold both the externalId and the AcsStation row so the
    // selected-locker card can render without a follow-up fetch.
    acsStationExternalId: '' as string,
    acsStationBranch: '' as string,
    acsStation: null as AcsStation | null,
    // Routing metadata captured when the shopper applies the
    // "Did you mean…" suggestion in StepPersonalInfo. Forwarded to the
    // backend so ``ACS_Create_Voucher`` can use these IDs directly
    // instead of re-running ``ACS_Address_Validation`` server-side.
    // Null when the shopper either skipped the suggestion or hasn't
    // typed a complete address yet.
    acsResolvedAddress: null as {
      geoId: number | null
      lat: number | null
      lng: number | null
      stationId: string | null
      branchId: number | null
      providence: string | null
      addressId: string | null
    } | null,
    // Payment
    payWay: undefined as number | undefined,
    payWayId: undefined as number | undefined,
    documentType: zOrderCreateDocumentType.enum
      .RECEIPT as OrderCreateDocumentType,
    // B2B billing identity — only required when documentType=INVOICE.
    // Normalised server-side (strip EL/GR, uppercase country) but we
    // keep the raw value here and surface the validation error inline
    // via ``superRefine`` on step1Schema.
    billingVatId: '',
    billingCountry: '',
    // Company requisites for the Τιμολόγιο — prefilled from the
    // shopper's business profile when they have one; required (with
    // the ΑΦΜ checksum) once documentType=INVOICE.
    billingCompanyName: '',
    billingTaxOffice: '',
    billingActivity: '',
    // The company's registered address (έδρα). ``true`` copies the
    // delivery address client-side at submit; Django snapshots the
    // same fallback server-side for direct API callers.
    billingSameAsShipping: true,
    billingStreet: '',
    billingStreetNumber: '',
    billingCity: '',
    billingZipcode: '',
    items: [] as { product: number, quantity: number }[],
    // Optional "save this delivery address to my address book" toggle —
    // only reachable in the ``new address`` flow for logged-in users.
    // ``saveAddress`` false ⇒ ``addressTitle`` is irrelevant; true ⇒
    // ``addressTitle`` must be non-empty (enforced via superRefine on
    // step1Schema).
    saveAddress: false,
    addressTitle: '',
  })

  // Sync cart items with form state
  watch(getCartItems, (cartItems) => {
    formState.items = cartItems.map(item => ({
      product: item.product.id,
      quantity: item.quantity ?? 1,
    }))
  }, { immediate: true })

  const regions = ref<Pagination<Region> | null>(null)
  const selectedPayWay = useState<PayWay | null>('selectedPayWay', () => null)

  // Whether checkout offers an invoice (Τιμολόγιο); Django refuses
  // ``document_type=INVOICE`` on the same feature.
  const b2bInvoicingEnabled = useStoreFeature('b2bInvoicing')

  // Declare refs for fetched data (populated after await)
  const countries = ref<Pagination<Country> | null>(null)
  const payWays = ref<Pagination<PayWay> | null>(null)

  // The selected country's row carries its postcode format
  // (``postalCodePattern`` / ``postalCodeExample``) — the same row
  // Django validates the order against, so the inline check and the
  // server's agree.
  const selectedCountry = computed(() =>
    countries.value?.results?.find(c => c.alpha2 === formState.country))
  const postcodeExample = computed(() => selectedCountry.value?.postalCodeExample || '')
  const resetRegionFill = useRegionFromPostcode(formState, () => selectedCountry.value, () => regions.value?.results)

  // useRequestFetch forwards the incoming host during SSR. fetchRegions
  // is awaited in the SSR init path below, and a bare $fetch there
  // creates an internal request Nitro stamps with host: "localhost", so
  // tenant resolution 404s and the shopper gets an EMPTY region
  // dropdown on first paint.
  const requestFetch = useRequestApi()

  // Functions
  // Switching country quickly can leave an older country's regions
  // request finishing last and overwriting the newer country's list —
  // the dropdown then offered Greek regions for a Cypriot address. Only
  // the latest request may write. It resolves whether ``regions`` now
  // belongs to the selected country: false when a newer request
  // superseded it or when it failed and the previous country's list is
  // still in place, so a caller never validates a region against it.
  //
  // A failure stays on the page, beside the region it leaves empty
  // (``retryRegions``): a toast would time out on an earlier step.
  let regionsRequest = 0
  const regionsFailed = ref(false)
  const fetchRegions = async (): Promise<boolean> => {
    const request = ++regionsRequest
    try {
      const countryValue = formState.country
      const result = await requestFetch<ListRegionResponse>('/api/regions', {
        method: 'GET',
        query: {
          country: countryValue || undefined,
          languageCode: locale.value,
          // The regions a home delivery of this store reaches (its
          // shipping zones): the region belongs to the address a home
          // delivery goes to, and Django refuses any other.
          shippable: true,
        },
      })
      if (request !== regionsRequest) return false
      regions.value = result
      regionsFailed.value = false
      return true
    }
    catch (error) {
      if (request !== regionsRequest) return false
      log.warn({ tag: 'checkout/regions', message: 'Failed to fetch the regions', error })
      regionsFailed.value = true
      return false
    }
  }

  // No exported ``onCountryChange`` — the ``watch(() => formState
  // .country, ...)`` above handles all cascade paths (direct user
  // click, saved-address prefill, programmatic reset, first-render
  // fallback). Single source of truth, no event-chain timing
  // ambiguity.

  // Saved addresses exposed to the Step 1 component so users with
  // multiple saved addresses can pick one without re-typing. Only
  // populated for authenticated users — the server route rejects guests.
  const savedAddresses = ref<UserAddressDetail[]>([])
  const selectedSavedAddressId = ref<number | null>(null)

  // "saved" = a saved address card is selected → hide personal/address
  //            form sections (they'd just duplicate what's on the card);
  // "new"   = user wants to enter a fresh address → show the full form.
  // Guests and logged-in users without saved addresses start in 'new'.
  const addressEntryMode = ref<'saved' | 'new'>('new')

  /**
   * The form fields a saved address fills: its own values, a blank one
   * included. Falling back to what the form held carried the previously
   * picked address's phone and region onto the next one, so a pick
   * could pass with another recipient's phone.
   */
  const savedAddressFields = (address: UserAddressDetail) => ({
    firstName: address.firstName,
    lastName: address.lastName,
    // E.164; the phone field reads its country back out of it.
    phone: address.phone,
    phoneCountry: '',
    street: address.street,
    streetNumber: address.streetNumber,
    addressLine2: address.addressLine2 ?? '',
    movedRest: null,
    city: address.city,
    zipcode: address.zipcode,
    country: address.country,
    countryId: address.country,
    region: address.region ?? '',
    regionId: address.region ?? undefined,
  })

  /**
   * Apply a saved UserAddress to the checkout form state. Shared between
   * the "prefill main on mount" and "user picks an address from the
   * dropdown" code paths so the mapping stays consistent. Email comes
   * from the session (addresses don't carry one).
   */
  const applyAddressToFormState = (address: UserAddressDetail) => {
    Object.assign(formState, savedAddressFields(address))
    resetRegionFill()
    if (user.value?.email && !formState.email) {
      formState.email = user.value.email
    }
  }

  /** The fields among ``fields`` that ``schema`` refuses in ``state``. */
  const issuesIn = (schema: z.ZodType, state: object, fields: readonly string[]): string[] => {
    const result = schema.safeParse(state)
    if (result.success) return []
    const names = result.error.issues.map(issue => String(issue.path[0]))
    return [...new Set(names)].filter(name => fields.includes(name))
  }

  /**
   * The fields of ``state`` that fail step 1 among those a picked saved
   * address stands for (``SAVED_ADDRESS_FIELDS``) — the errors the
   * ``saved`` mode has no input to show under. Checked with
   * ``step1Schema`` itself, so the picker and «Continue» can never
   * disagree about what a usable address is.
   */
  const savedAddressIssues = (state: typeof formState): string[] =>
    issuesIn(step1Schema, state, SAVED_ADDRESS_FIELDS)

  /**
   * The address fields of ``state`` a home delivery refuses
   * (``DELIVERY_ADDRESS_FIELDS``): the delivery step shows them, and
   * marks them when it opens with a picked address.
   */
  const deliveryAddressIssues = (state: typeof formState): string[] =>
    issuesIn(step2Schema, { ...state, shippingMethod: 'home_delivery' }, DELIVERY_ADDRESS_FIELDS)

  /**
   * Saved addresses that fail checkout's rules: saved before a rule
   * existed, or seeded without a region and a phone (the demo
   * accounts, 2026-10-16). The picker marks them as needing an update,
   * and picking one opens the fields step 1 shows; the address's own
   * fields are marked on the delivery step. Each is checked with the
   * values ``applyAddressToFormState`` would put in the form.
   */
  const addressIdsNeedingUpdate = computed(() => savedAddresses.value
    .filter((address) => {
      const state = { ...formState, ...savedAddressFields(address) }
      return savedAddressIssues(state).length || deliveryAddressIssues(state).length
    })
    .map(address => address.id))

  /**
   * Verify an applied saved address before checkout relies on it.
   * Saved addresses can carry a stale region alpha (region renamed or
   * removed upstream), predate the delivery-address rules (a postcode
   * typed into the street-number field — prod order #316) or lack a
   * field checkout requires (no region, no phone). Each one is surfaced
   * instead of leaving «Continue» doing nothing over a hidden field:
   * switch to ``new`` mode so the fields are visible (the step marks
   * the failing ones while the address stays picked), and toast why.
   * Pre-filled values stay so the shopper only fixes what is wrong;
   * the stored address is not rewritten.
   */
  const validateAppliedAddress = async () => {
    // Countries here are already filtered to ``shippable: true``
    // (see the countries fetch above), so a saved address whose
    // country isn't in that list belongs to a country this store no
    // longer ships to (dropped country, or a store that never enabled
    // it). Fall back to the first shippable country and the blank
    // new-address form instead of leaving the shopper stuck in
    // ``saved`` mode with a country dropdown that can't represent
    // their stored value.
    if (formState.country && !selectedCountry.value) {
      const fallbackCountry = countries.value?.results?.[0]
      formState.country = fallbackCountry?.alpha2 ?? ''
      formState.countryId = fallbackCountry?.alpha2
      formState.region = ''
      formState.regionId = undefined
      addressEntryMode.value = 'new'
      if (formState.country) await fetchRegions()
      toast.add({
        title: t('saved_address_invalid_title'),
        description: t('saved_address_country_unavailable_description'),
        color: 'warning',
      })
      return
    }
    // A region renamed or removed upstream: cleared, so the delivery
    // step, where the region is chosen, asks for it again.
    const region = formState.region
    const validAlphas = regions.value?.results?.map(r => r.alpha) ?? []
    if (region && validAlphas.length && !validAlphas.includes(region)) {
      formState.region = ''
      formState.regionId = undefined
      toast.add({
        title: t('saved_address_invalid_title'),
        description: t('saved_address_invalid_description'),
        color: 'warning',
      })
      return
    }
    if (savedAddressIssues(formState).length) {
      addressEntryMode.value = 'new'
      toast.add({
        title: t('saved_address_invalid_title'),
        description: t('saved_address_invalid_fields_description'),
        color: 'warning',
      })
    }
  }

  /**
   * Open the picked saved address's fields, keeping it picked: the step
   * calls this when an error lands on a field the ``saved`` mode does
   * not render, so the error shows under its input.
   */
  const editSelectedAddress = () => {
    addressEntryMode.value = 'new'
  }

  /**
   * User-invoked address picker: set the selected address id, hydrate
   * the form from its values, and flip the form into "saved" mode so
   * the personal-info + address sections collapse into the card summary.
   */
  const selectSavedAddress = async (addressId: number | null) => {
    if (addressId === null) {
      selectedSavedAddressId.value = null
      addressEntryMode.value = 'new'
      return
    }
    const address = savedAddresses.value.find(a => a.id === addressId)
    // An address the store no longer delivers to at home is shown, not
    // chosen: its card says why (``SavedAddresses``).
    if (!address?.shippable) return
    selectedSavedAddressId.value = addressId
    applyAddressToFormState(address)
    addressEntryMode.value = 'saved'
    // Superseded when the address is in another country: the country
    // watcher fetched that country's regions and checks the address.
    if (!(await fetchRegions())) return
    await validateAppliedAddress()
  }

  /**
   * Explicit opt-out of the saved-address picker — e.g. the user clicks
   * the "Νέα διεύθυνση" card. Resets every address-derived field so
   * the newly-revealed form isn't pre-populated with the previously
   * selected address's values (that would be confusing — the shopper
   * opted into "new address" specifically to type something fresh).
   *
   * ``email`` stays because it's tied to the account/session; the
   * order-level extras (``customerNotes``, ``saveAddress``,
   * ``addressTitle``) keep whatever the user has set for this checkout.
   */
  const useNewAddress = async () => {
    selectedSavedAddressId.value = null
    addressEntryMode.value = 'new'

    formState.firstName = ''
    formState.lastName = ''
    formState.phone = ''
    formState.phoneCountry = ''
    formState.street = ''
    formState.streetNumber = ''
    formState.addressLine2 = ''
    formState.movedRest = null
    formState.city = ''
    formState.zipcode = ''
    formState.region = ''
    formState.regionId = undefined

    // Reset the country to the first listed option so the region
    // dropdown still has something to populate against — matches the
    // fresh-guest default rather than leaving the form in a half-state.
    const fallbackCountry = countries.value?.results?.[0]
    if (fallbackCountry) {
      formState.country = fallbackCountry.alpha2
      formState.countryId = fallbackCountry.alpha2
      await fetchRegions()
    }
    else {
      formState.country = ''
      formState.countryId = undefined
    }
  }

  // Register all watchers/lifecycle hooks BEFORE await (Vue context requirement)

  // Cascade: when ``formState.country`` changes, refresh the region
  // dropdown options. Watcher (not emit chain) so the cascade fires
  // for any change path: direct user click on the country select,
  // saved-address prefill, programmatic reset, the
  // first-render fallback that picks ``countries[0]``. The previous
  // ``@update:model-value="emit('country-change')"`` only fired on
  // direct user interaction, leaving the region dropdown stale on
  // reset/prefill paths.
  //
  // ``immediate: false`` because the bottom-of-setup block already
  // hydrates regions for the initial country once. ``flush: 'post'``
  // so we observe the value AFTER v-model has committed it — guards
  // against timing differences across Reka-ui select implementations.
  watch(
    () => formState.country,
    async (newCountry, oldCountry) => {
      if (newCountry === oldCountry) return
      // A picked locker belongs to the PREVIOUS country's network: every
      // carrier's catalogue is per country, so a locker id from one means
      // nothing in the other. Clear every carrier's pickup point so the
      // shipping step can never submit one that does not match the new
      // delivery country.
      for (const method of Object.keys(PICKUP_FORM_KEYS)) clearPickupPoint(formState, method)
      // A region the loaded list places in another country is the
      // previous country's: cleared now, with the country, so neither the
      // shipping options nor the quote ask for the new country with it
      // (Django refuses that: `region_country_mismatch`). A region the
      // list does not know is a saved address's, set with its country,
      // and is judged once the new country's list has loaded.
      const known = regions.value?.results?.find(region => region.alpha === formState.region)
      if (known && known.country !== newCountry) {
        formState.region = ''
        formState.regionId = undefined
      }
      if (newCountry && countries.value?.results) {
        const selectedCountry = countries.value.results.find(
          c => c.alpha2 === newCountry,
        )
        if (selectedCountry) {
          formState.countryId = selectedCountry.alpha2
        }
      }
      await loadRegions()
    },
    { flush: 'post' },
  )

  /** Read the country's regions, then check the chosen region against them. */
  async function loadRegions() {
    // Superseded by a newer country change, whose own run validates
    // the region against the list it fetched, or failed and left the
    // previous country's list in place.
    if (!(await fetchRegions())) return
    // Only clear ``region`` if the previously selected value is no
    // longer valid for the new country. Unconditionally clearing here
    // breaks saved-address prefill (which sets ``country`` and
    // ``region`` together): the watcher would clobber the just-set
    // region back to '', schema validation would silently fail (the
    // address fields are hidden in ``saved`` mode so the shopper sees
    // no error), and clicking "Continue" appears to do nothing.
    const currentRegion = formState.region
    if (currentRegion) {
      const stillValid = regions.value?.results?.some(
        r => r.alpha === currentRegion,
      )
      if (!stillValid) {
        formState.region = ''
        formState.regionId = undefined
      }
    }
    else {
      formState.regionId = undefined
    }
    // A saved address picked in another country: this run's request
    // superseded ``selectSavedAddress``'s, so the check it skipped
    // runs here, against the list just fetched.
    if (addressEntryMode.value === 'saved') await validateAppliedAddress()
  }

  watch(() => formState.payWay, (newPayWayId) => {
    if (newPayWayId && payWays.value?.results) {
      const payWay = payWays.value.results.find(pw => pw.id === newPayWayId)
      if (payWay) {
        selectedPayWay.value = payWay
        formState.payWayId = payWay.id
      }
    }
  })

  // Re-fetch pay ways whenever the shopper picks a different shipping
  // method or delivery country. Django's PayWayFilter dispatches
  // through the carrier registry — BoxNow rejects COD on locker
  // pickup; ACS allows COD on every kind — and applies the store's
  // exclusions, which can be scoped to one country (PAY ON THE GO is
  // offered to Greek lockers, not Cypriot ones). The filter request
  // sends ``(shippingProviderCode, shippingKind, country)`` derived
  // from the local form state. The Nuxt server route's cache key
  // includes the query so each combination gets its own cached list.
  //
  // A pay way left out is simply absent from step 3. Nothing on the
  // page names what was left out: a note listing "not available with
  // this shipping method: …" was tried and dropped at the merchant's
  // request (2026-09-12) — it read as an error on every locker checkout.
  /**
   * Load the pay ways valid for the CURRENT shipping method and
   * delivery country, and keep the selection inside that list.
   *
   * Called by the initial render (awaited: a watcher does not run
   * during SSR) and by the method and country watchers, which on the
   * client all fire for the same settled state — so a query identical
   * to the last one issued is skipped: its caller gets that request's
   * promise, so the initial render still waits for the list when a
   * watcher got there first. Method and country can change while a
   * request is in flight, so only the latest request may write the
   * list.
   */
  let payWaysRequest = 0
  let payWaysQuery = { key: '', done: Promise.resolve() }
  const applyPayWaysForShippingMethod = (): Promise<void> => {
    const method = formState.shippingMethod
    const carrier = carrierForMethod(method)
    const query = {
      languageCode: locale.value,
      // Empty for plain home_delivery without a registered carrier
      // — Django's filter is a no-op then (returns the full set).
      shippingProviderCode: carrier?.code,
      shippingKind: method === 'home_delivery' ? 'home_delivery' : 'pickup_point',
      country: formState.countryId
        ? String(formState.countryId).toUpperCase()
        : undefined,
    }
    const key = JSON.stringify(query)
    if (key === payWaysQuery.key) return payWaysQuery.done
    const request = ++payWaysRequest
    const done = (async () => {
      try {
        const fresh = await $api<Pagination<PayWay>>('/api/pay-way', {
          method: 'GET',
          query,
          headers: useRequestHeaders(),
        })
        if (request !== payWaysRequest) return
        payWays.value = fresh
        // If the previously selected pay way is no longer in the list
        // (e.g. user picked BoxNow and their COD selection was filtered
        // out), reset to the first valid option so step 3 doesn't render
        // with a stale/disabled selection — or to none when nothing is
        // offered, so the step's required rule stops the shopper.
        const stillValid = fresh.results?.some(
          pw => pw.id === formState.payWayId,
        )
        if (!stillValid) {
          const first = fresh.results?.[0]
          formState.payWay = first?.id
          formState.payWayId = first?.id
          selectedPayWay.value = first ?? null
        }
      }
      catch (error) {
        // Let the next trigger retry this query.
        if (request === payWaysRequest) payWaysQuery = { key: '', done: Promise.resolve() }
        log.warn({ tag: 'checkout', message: 'pay-way refetch failed', error })
      }
    })()
    payWaysQuery = { key, done }
    return done
  }

  watch(() => formState.shippingMethod, () => {
    void applyPayWaysForShippingMethod()
  })

  /**
   * Point ``shippingMethod`` at a method the store actually offers.
   *
   * The form opens on ``home_delivery`` because that is the common
   * case, but a store can offer none — a BoxNow-only tenant serves
   * lockers and nothing else. Nothing reconciled the two, so the
   * shopper saw an unselected "BOX NOW Lockers" row while the form
   * still believed home delivery, and step 3 listed that method's pay
   * ways: cash on delivery, pre-selected, for a locker order that can
   * never settle in cash. It disappeared only once the shopper clicked
   * the row by hand, which many never do.
   *
   * Returns whether the method moved, so the caller knows the pay-way
   * list is now stale.
   */
  const reconcileShippingMethod = (): boolean => {
    const next = resolveShippingMethod(
      shippingOptions.value,
      formState.shippingMethod,
    )
    if (!next) return false
    formState.shippingMethod = next as ShippingMethodKey
    return true
  }

  watch(() => formState.region, (newRegionAlpha) => {
    // Only clear ``regionId`` when the shopper explicitly empties the
    // region — NOT when regions haven't loaded yet. The previous
    // guard (``newRegionAlpha && regions.value?.results``) fell through
    // to the ``else`` branch during SSR, clobbering the regionId that
    // ``applyAddressToFormState`` had just set when restoring a saved
    // address. The result: order payload shipped without ``regionId``
    // so Django stored the order with ``region = null``, and Zod
    // rejected the response.
    if (!newRegionAlpha) {
      formState.regionId = undefined
      return
    }
    // Mirror the alpha into regionId. If regions are loaded we still
    // look up the canonical entry (defensive against typos), otherwise
    // we trust the value we just mirrored — it's a region alpha code
    // either way.
    const matched = regions.value?.results?.find(r => r.alpha === newRegionAlpha)
    formState.regionId = matched?.alpha ?? newRegionAlpha
  })

  // Computed properties (also before await).
  // Live shipping options from the backend — the SOLE source of truth
  // for per-(provider, kind) pricing (a resolved ``ShippingRate``, or
  // a live carrier quote when dynamic pricing is on). Keyed on
  // (country, region, total, weight) so the cache invalidates when the
  // shopper changes country or adds/removes items. A fetch failure
  // sets ``shippingOptionsError`` — there is no local flat-rate
  // fallback price anymore, so the step blocks advancing instead of
  // silently pricing wrong. What the order is charged is the checkout
  // quote's (``useCheckoutQuote``); these rows price the method cards.
  const shippingOptions = ref<ShippingOption[]>([])
  // BoxNow visibility — true when the backend's
  // ``ShippingProvider(code='boxnow').is_active`` flag is set, which
  // is the registry-side master switch and the same query
  // ``/api/v1/shipping/options`` already filters by.
  const boxnowEnabled = computed(() =>
    shippingOptions.value.some(o => o.providerCode === 'boxnow'),
  )
  // Same switch for ACS, and for a second reason: the address-validation
  // proxy answers 503 "ACS is not configured" for a tenant without
  // credentials, so asking at all meant a guaranteed-failing request on
  // every debounced keystroke of every checkout. Measured on the demo
  // store, which has BoxNow and the flat rate but no ACS contract.
  const acsEnabled = computed(() =>
    shippingOptions.value.some(o => o.providerCode === 'acs'),
  )
  // Set when the live options fetch fails — StepShipping renders a
  // full-width error + retry in place of the picker and the step
  // cannot advance while this is true, because there is no longer any
  // local fallback price to fall back to (pricing lives only in
  // ``ShippingRate`` now).
  const shippingOptionsError = ref(false)
  // Country and cart can change while a request is in flight, and the
  // responses can arrive in any order. Only the latest request may
  // write the options, or an older country's list would overwrite the
  // newer one. Resolves whether THIS request's result was applied.
  let shippingOptionsRequest = 0
  const fetchShippingOptions = async (): Promise<boolean> => {
    const request = ++shippingOptionsRequest
    try {
      // Django quotes delivery on the cart's `freeThresholdValue`, the one
      // value it judges free shipping on, never on the gross total.
      const freeThresholdValue = cart.value?.freeThresholdValue ?? 0
      const weightGrams = cart.value?.totalWeightGrams ?? 0
      const country = formState.countryId
        ? String(formState.countryId).toUpperCase()
        : undefined
      // A home delivery is priced by the shipping zone of the address's
      // region; without one, Django answers for the whole country.
      const regionId = formState.regionId || undefined
      if (!country) {
        // The options endpoint requires a country — nothing to quote
        // yet (guest whose country hasn't resolved). Not an error.
        shippingOptions.value = []
        shippingOptionsError.value = false
        return true
      }
      const options = await $api<ShippingOption[]>(
        '/api/shipping/options',
        {
          method: 'GET',
          query: {
            countryCode: country,
            orderValueAmount: freeThresholdValue,
            // The cart states the currency its totals are in; the
            // tenant default only covers the pre-cart case. Neither may
            // be a literal — a non-EUR store would price shipping in a
            // currency it does not sell in.
            currency: cart.value?.currency ?? tenantStore.defaultCurrency,
            weightGrams,
            regionId,
          },
          headers: useRequestHeaders(),
        },
      )
      if (request !== shippingOptionsRequest) return false
      shippingOptions.value = options
      shippingOptionsError.value = false
      return true
    }
    catch (error: unknown) {
      if (request !== shippingOptionsRequest) return false
      log.warn({
        tag: 'checkout/shippingOptions',
        message: 'Failed to fetch live shipping options',
        // The whole error object: a transport error has no body to name it.
        error,
      })
      shippingOptions.value = []
      shippingOptionsError.value = true
      return true
    }
  }
  const retryShippingOptions = () => fetchShippingOptions()

  // Re-fetch whenever a dep that affects the options changes. The
  // threshold value (which a coupon or an offer moves) and the weight
  // price them; country covers the address step. Whether the cart fits a
  // carrier's parcels depends on which products it holds and how many,
  // which a swap can change at the same value and weight. Cart has no
  // field that moves with its lines alone (`updatedAt` does not, and
  // `lastActivity` moves on every read), so the lines' ids and quantities
  // are the source, compared as a value: every reload replaces the cart
  // object, and a watched array would refetch on each one.
  watch(
    [
      () => cart.value?.freeThresholdValue,
      () => cart.value?.totalWeightGrams,
      () => formState.countryId,
      // The region picks the zone a home delivery is priced by: the
      // islands' own rate, or none where the store does not deliver.
      () => formState.regionId,
      () => cart.value?.items.map(item => `${item.id}:${item.quantity}`).join(),
    ],
    async () => {
      // A superseded response left the options to a newer request,
      // which reconciles when it lands.
      if (!(await fetchShippingOptions())) return
      // A new country or a heavier cart can drop the method the
      // shopper picked (a locker network that does not serve the
      // country, a carrier over its cap): move to one still offered.
      // The pay ways follow the method, and the country too — an
      // exclusion can apply to one country only. Unchanged, they are
      // not refetched.
      reconcileShippingMethod()
      await applyPayWaysForShippingMethod()
    },
    { immediate: false },
  )

  /** Match the live option row for the selected ``shippingMethod``.
   *  ``undefined`` while the live fetch hasn't populated, or when the
   *  method is not offered for this country: the method cannot be
   *  submitted then (``refetchShippingOptions``). */
  // The carrier the order is placed with (``methodCarrier``), the same
  // one the delivery card is priced and enabled by.
  const matchedShippingOption = computed<ShippingOption | undefined>(() =>
    methodCarrier(shippingOptions.value, formState.shippingMethod))

  // Set when the cart is over the weight cap of every method offered:
  // StepShipping explains it and cannot advance, and submit says so
  // instead of the generic "shipping unavailable".
  const shippingOverWeight = computed<ShippingOverWeight | null>(() => {
    const maxWeightGrams = exceededWeightCapGrams(shippingOptions.value)
    if (maxWeightGrams === null || !cart.value) return null
    return {
      cartWeight: n(cart.value.totalWeightGrams / 1000, 'weight'),
      maxWeight: n(maxWeightGrams / 1000, 'weight'),
    }
  })

  const countryOptions = computed(() => {
    return countries.value?.results?.map(country => ({
      label: extractTranslated(country, 'name', locale.value) ?? country.alpha2,
      value: country.alpha2,
    })) || []
  })

  const regionOptions = computed(() => {
    // A new country's request that failed leaves the previous country's
    // list in place: its regions are no choice for this one.
    return regions.value?.results
      ?.filter(region => region.country === formState.country)
      .map(region => ({
        label: extractTranslated(region, 'name', locale.value) ?? region.alpha,
        value: region.alpha,
      })) || []
  })
  /** Asks for the regions again; set only while there are none to choose from because the request failed. */
  const retryRegions = computed(() =>
    regionsFailed.value && !regionOptions.value.length ? loadRegions : undefined)

  // The pay ways as the payment step lists them. What each costs is the
  // checkout quote's (`useQuotedPayWayOptions`), never worked out here.
  const payWayOptions = computed(() => {
    return payWays.value?.results?.map((payWay) => {
      const name = payWay.key ? getPaymentMethodName(payWay.key) : undefined

      return {
        name: name ?? '',
        // The threshold the pay way's configuration waives its fee at,
        // named next to a fee the quote charges.
        freeThreshold: payWay.freeThreshold ?? 0,
        providerCode: payWay.providerCode,
        settlement: payWay.settlement,
        value: payWay.id,
        mainImagePath: payWay.mainImagePath,
        embeddedVideos: payWay.embeddedVideos,
        // Operator-authored in Django admin (PayWay → Περιγραφή /
        // Οδηγίες Πληρωμής). Both are TinyMCE HTML, so they are
        // sanitised at the render site like every other WYSIWYG field.
        // Until now nothing read them and the admin edited copy that
        // reached no one.
        description: extractTranslated(payWay, 'description', locale.value) ?? '',
        instructions: extractTranslated(payWay, 'instructions', locale.value) ?? '',
      }
    }) || []
  })

  // Validation schemas
  // Min/max bounds mirror OrderCreateFromCartSerializer — Django only
  // requires these fields non-empty (plus max_length), so a stricter
  // floor here (the old min 3) falsely rejected real customers
  // ("Bo", "Li Wei") that the saved-address form happily accepted.

  /** A required text field's issue, at the step that renders the field. */
  const requireText = (ctx: z.RefinementCtx, value: string | undefined, path: string, message = t('validation.required')) => {
    if (!(value ?? '').trim()) ctx.addIssue({ path: [path], code: 'custom', message })
  }

  // Step 1, the shopper: who orders and to which country. The address
  // is the delivery step's: a pickup order is delivered to the point and
  // takes none of the shopper's (Django's `_deliver_to_pickup_point`).
  const step1Schema = z.object({
    firstName: z.string({ error: t('validation.required') }).min(1, {
      error: t('validation.required'),
    }).max(150, { error: t('validation.max', { max: 150 }) }),
    lastName: z.string({ error: t('validation.required') }).min(1, {
      error: t('validation.required'),
    }).max(150, { error: t('validation.max', { max: 150 }) }),
    email: z.email({ error: t('validation.email.valid') }),
    // Plausibility (against ``phoneMetadata`` of the phone field's
    // country) is checked in ``superRefine`` below, on the value that actually
    // gets submitted (``normalizePhone`` output) — so the inline error
    // fires here, at the step where the field lives, not as a Django
    // 400 on the final "Ολοκλήρωση Παραγγελίας" click.
    phone: z.string({ error: t('validation.required') }).min(1, {
      error: t('validation.required'),
    }),
    country: z.string({ error: t('validation.required') }).min(1, {
      error: t('validation.required'),
    }),
    customerNotes: z.string().max(500, {
      error: t('validation.max', { max: 500 }),
    }).optional(),
    phoneCountry: z.string().optional(),
  }).superRefine((data, ctx) => {
    const country = countries.value?.results?.find(c => c.alpha2 === data.country)
    // The phone is E.164 (built by ``FormPhoneInput`` from the picked
    // country's dial code) and is checked against THAT country — the
    // picker follows the delivery country until the shopper picks.
    const phoneCountry = resolvePhoneCountry(phoneCountries.value?.results, data.phoneCountry) ?? country
    if (!isPlausiblePhone(data.phone, phoneCountry)) {
      ctx.addIssue({
        path: ['phone'],
        code: 'custom',
        message: phoneCountry?.phoneMetadata?.exampleMobile
          ? t('validation.phone.invalid_example', { example: phoneCountry.phoneMetadata.exampleMobile })
          : t('validation.phone.invalid'),
      })
    }
  })

  // Step 2, the delivery: the method, then what it needs. A home
  // delivery needs the address (its rules mirror Django's
  // ``core/validators/address.py``); a pickup point needs the point, and
  // its order sends no address at all. The receipt or invoice follows,
  // since only a home delivery has an address an invoice can share.
  const step2Schema = z.object({
    shippingMethod: z.enum(['home_delivery', 'box_now_locker', 'acs_smartpoint']),
    boxnowLockerId: z.string().optional(),
    acsStationExternalId: z.string().optional(),
    country: z.string().optional(),
    // Required for a home delivery only, in ``superRefine`` below.
    region: z.string().optional(),
    city: z.string().max(100, { error: t('validation.max', { max: 100 }) }).optional(),
    // Format checked per country in ``superRefine`` below.
    zipcode: z.string().max(20, { error: t('validation.max', { max: 20 }) }).optional(),
    street: z.string().max(STREET_MAX_LENGTH, { error: t('validation.max', { max: STREET_MAX_LENGTH }) }).optional(),
    // The voucher and the receipt need one: ``FormStreetInput`` asks for it,
    // or keeps that the street has none (``NO_STREET_NUMBER``).
    streetNumber: z.string().max(STREET_NUMBER_MAX_LENGTH, { error: t('validation.max', { max: STREET_NUMBER_MAX_LENGTH }) }).optional(),
    addressLine2: z.string().max(ADDRESS_LINE_2_MAX_LENGTH, { error: t('validation.max', { max: ADDRESS_LINE_2_MAX_LENGTH }) }).optional(),
    saveAddress: z.boolean().optional(),
    // Optional label ("Home" / "Office" etc.) — only meaningful when
    // saveAddress is true. The pairing requirement is enforced in
    // ``superRefine`` below so users can leave the field blank otherwise.
    addressTitle: z.string().max(255).optional(),
    // Document type drives the myDATA submission downstream: RECEIPT
    // → 11.1 retail, INVOICE → 1.1 B2B (requires buyer VAT).
    documentType: zOrderCreateDocumentType.optional(),
    billingVatId: z.string().max(12).optional(),
    billingCountry: z.string().max(2).optional(),
    billingCompanyName: z.string().max(255).optional(),
    billingTaxOffice: z.string().max(100).optional(),
    billingActivity: z.string().max(255).optional(),
    billingSameAsShipping: z.boolean().optional(),
    billingStreet: z.string().max(STREET_MAX_LENGTH).optional(),
    billingStreetNumber: z.string().max(STREET_NUMBER_MAX_LENGTH).optional(),
    billingCity: z.string().max(100).optional(),
    billingZipcode: z.string().max(20).optional(),
  }).superRefine((data, ctx) => {
    if (data.shippingMethod === 'box_now_locker' && !data.boxnowLockerId) {
      ctx.addIssue({
        code: 'custom',
        path: ['boxnowLockerId'],
        message: t('shipping.boxnow.required_error'),
      })
    }
    if (data.shippingMethod === 'acs_smartpoint' && !data.acsStationExternalId) {
      ctx.addIssue({
        code: 'custom',
        path: ['acsStationExternalId'],
        message: t('shipping.acs.required_error'),
      })
    }
    const homeDelivery = data.shippingMethod === 'home_delivery'
    if (homeDelivery) {
      const country = countries.value?.results?.find(c => c.alpha2 === data.country)
      requireText(ctx, data.street, 'street')
      requireText(ctx, data.streetNumber, 'streetNumber')
      requireText(ctx, data.city, 'city')
      requireText(ctx, data.zipcode, 'zipcode')
      // Postcode format + street/number mix-ups, against the selected
      // country's row — mirrors Django's ``core/validators/address.py``.
      refineAddress(ctx, country, data, t)
      // The order says the number of an address saved with it in both fields
      // once, and what followed it joins the second line: judged as it is sent.
      const sent = deliveryStreetOf(data).addressLine2 ?? ''
      if (sent.length > ADDRESS_LINE_2_MAX_LENGTH && (data.addressLine2 ?? '').length <= ADDRESS_LINE_2_MAX_LENGTH) {
        ctx.addIssue({
          path: ['addressLine2'],
          code: 'custom',
          message: t('validation.address_line_2.too_long_with_rest', { max: ADDRESS_LINE_2_MAX_LENGTH }),
        })
      }
      // Region is only meaningful for a country that actually has them
      // (``Country.hasRegions``) — Cyprus and Greece both do, but a
      // future country without a region breakdown must not be blocked
      // on an empty dropdown it has no rows for.
      if (country?.hasRegions !== false) requireText(ctx, data.region, 'region')
      // The address book holds addresses delivered to, so saving one is
      // a home delivery's.
      if (data.saveAddress) requireText(ctx, data.addressTitle, 'addressTitle')
    }
    // Buyer asked for a proper invoice — require a valid Greek ΑΦΜ.
    // Mirror the Django-side normalisation (strip EL/GR, 9 digits) so
    // the user gets an inline error before we hit the API. Django
    // re-validates because the form isn't the only entry point.
    if (data.documentType === zOrderCreateDocumentType.enum.INVOICE) {
      const rawVat = (data.billingVatId ?? '').trim().toUpperCase()
      const cleaned = rawVat.replace(/^(EL|GR)/, '').trim()
      if (!/^\d{9}$/.test(cleaned)) {
        ctx.addIssue({
          path: ['billingVatId'],
          code: 'custom',
          message: t('validation.billing_vat.invalid'),
        })
      }
      else if (!isValidGreekAfm(cleaned)) {
        // Format-valid but checksum-invalid — mirrors Django's
        // b2b/validators.py so the shopper never gets a late 400.
        ctx.addIssue({
          path: ['billingVatId'],
          code: 'custom',
          message: t('validation.billing_vat.checksum'),
        })
      }
      // The invoice requisites trio — a Τιμολόγιο without company
      // name / ΔΟΥ / activity is useless to the buyer's accountant.
      for (const field of ['billingCompanyName', 'billingTaxOffice', 'billingActivity'] as const) {
        requireText(ctx, data[field], field)
      }
      // The invoice's address keeps what follows the number with it, also when
      // it is the delivery's: that is where the shopper can shorten it.
      if (billingStreetOf(data).streetNumber.length > STREET_NUMBER_MAX_LENGTH) {
        ctx.addIssue({
          path: [billingSharesDelivery(data) ? 'streetNumber' : 'billingStreetNumber'],
          code: 'custom',
          message: t('validation.street_number.too_long_with_rest', { max: STREET_NUMBER_MAX_LENGTH }),
        })
      }
      // Registered address — required when it is not the delivery
      // address: the shopper said so, or the order goes to a pickup
      // point, which is no company's address (Django refuses it).
      if (!billingSharesDelivery(data)) {
        for (const field of ['billingStreet', 'billingStreetNumber', 'billingCity', 'billingZipcode'] as const) {
          requireText(ctx, data[field], field)
        }
      }
    }
  })

  const step3Schema = z.object({
    payWay: z.number({ error: t('validation.payment_method.required') }).min(1, {
      error: t('validation.payment_method.required'),
    }),
  })

  // Fetch all checkout data in parallel. Every fetch here runs during
  // SSR via ``useAsyncData`` so the payload reaches the client with the
  // form state already populated — the previous ``onMounted`` approach
  // meant the server rendered the guest UI and the client then flipped
  // to the picker on hydration, causing a visible ~1s flash.
  const [
    b2bProfileResult,
    countriesResult,
    savedAddressesResult,
  ] = await Promise.all([
    useAsyncData<BusinessProfile | null>(
      'checkout:b2b-profile',
      // Prefill source for the invoice fields. Gated on the `wholesale`
      // feature so non-B2B tenants never pay the call; a 404 (no
      // profile) just means no prefill.
      () => {
        if (!loggedIn.value || !wholesaleEnabled.value) {
          return Promise.resolve(null)
        }
        return $api<BusinessProfile>('/api/b2b/profile', {
          method: 'GET',
          headers: useRequestHeaders(),
        }).catch(() => null)
      },
    ),
    useAsyncData<Pagination<Country> | null>(
      () => `checkout:countries:${locale.value}`,
      // Only the countries this store actually has an active
      // ``ShippingRate`` for — the same filter the address book uses.
      // A country the store doesn't ship to would otherwise be
      // selectable here and then 400 at order-create.
      () => $api<Pagination<Country>>('/api/countries', {
        method: 'GET',
        query: { languageCode: locale.value, shippable: true },
        headers: useRequestHeaders(),
      }).catch(() => null),
    ),
    useAsyncData<UserAddressDetail[]>(
      'checkout:saved-addresses',
      async () => {
        if (!loggedIn.value) return []
        try {
          const response = await $api<Pagination<UserAddressDetail>>(
            '/api/user/addresses',
            {
              method: 'GET',
              headers: useRequestHeaders(),
              // camelCase ordering keys — DRF filter splits on commas.
              // ``-isMain`` pins the default at the top, ``-createdAt``
              // breaks ties most-recent-first.
              query: { pageSize: 50, ordering: '-isMain,-createdAt' },
            },
          )
          return response.results ?? []
        }
        catch (error) {
          log.warn({ tag: 'checkout', message: 'saved addresses fetch failed', error })
          return []
        }
      },
    ),
  ])

  // On a store that issues invoices, prefill the requisites from the
  // shopper's business profile (any status — the requisites are valid
  // data regardless of the wholesale review outcome). The Τιμολόγιο toggle
  // stays a per-order choice, but APPROVED wholesale buyers get it
  // pre-ticked: a Greek wholesaler must issue a Τιμολόγιο for wholesale
  // sales, so RECEIPT is the exception for them, not the default.
  const b2bProfile = b2bProfileResult.data.value
  if (b2bProfile && b2bInvoicingEnabled.value) {
    if (b2bProfile.status === 'APPROVED') {
      formState.documentType = zOrderCreateDocumentType.enum.INVOICE
    }
    formState.billingVatId = formState.billingVatId || b2bProfile.vatId
    formState.billingCompanyName
      = formState.billingCompanyName || b2bProfile.companyName
    formState.billingTaxOffice
      = formState.billingTaxOffice || b2bProfile.taxOffice
    formState.billingActivity
      = formState.billingActivity || b2bProfile.activity
    if (b2bProfile.billingStreet) {
      formState.billingSameAsShipping = false
      formState.billingStreet = b2bProfile.billingStreet
      formState.billingStreetNumber = b2bProfile.billingStreetNumber ?? ''
      formState.billingCity = b2bProfile.billingCity ?? ''
      formState.billingZipcode = b2bProfile.billingZipcode ?? ''
    }
  }
  countries.value = countriesResult.data.value ?? null
  savedAddresses.value = savedAddressesResult.data.value ?? []

  // Apply the main address to form state synchronously so the very
  // first SSR render (and the client's hydration render) already shows
  // the ``saved`` mode — no guest-form flash. The saved-addresses
  // query orders by ``-isMain,-createdAt``, so the first entry is the
  // main one when present (or the most-recent fallback when no main
  // is set — matches the behaviour the dedicated ``get_main`` endpoint
  // used to provide, with one fewer API call and no 404 noise).
  // ``-isMain,-createdAt`` ordering means the first row IS the main one
  // when a main is set, and the most recent otherwise. The comment above
  // always claimed that fallback; the code asked for ``isMain`` alone,
  // so a shopper whose addresses carry no main flag was dropped into the
  // blank guest form with their saved addresses one click away and
  // nothing selected.
  // Only an address the store still delivers to at home (its shipping
  // zones) is picked for the shopper: one it no longer serves is listed,
  // marked, and cannot be chosen.
  const deliverable = savedAddresses.value.filter(a => a.shippable)
  const mainAddress = deliverable.find(a => a.isMain) ?? deliverable[0]
  if (mainAddress) {
    applyAddressToFormState(mainAddress)
    selectedSavedAddressId.value = mainAddress.id ?? null
    addressEntryMode.value = 'saved'
  }
  else if (user.value) {
    // A signed-in shopper with no saved address starts from their
    // account: the email they sign in with, and the name and phone on
    // their profile. A blank form asked them to type all of it again.
    formState.email ||= user.value.email
    formState.firstName ||= user.value.firstName ?? ''
    formState.lastName ||= user.value.lastName ?? ''
    if (user.value.phone && !formState.phone) {
      // E.164; the phone field reads its country back out of it.
      formState.phone = user.value.phone
      formState.phoneCountry = ''
    }
  }

  // Payment method is initialised AFTER the shipping method is settled
  // (below) — picking it from a list fetched for a method the store
  // does not offer is what pre-selected cash on delivery on a
  // locker-only store.

  // Fall back to the first listed country for first-time / guest users
  // whose main-address prefill didn't set one. Fetch regions once the
  // country is known (runs on SSR so the region dropdown hydrates with
  // the correct options rather than loading post-mount).
  if (!formState.country && countries.value?.results?.[0]) {
    formState.country = countries.value.results[0].alpha2
    formState.countryId = countries.value.results[0].alpha2
  }
  // The regions (and the saved address checked against them) and the live
  // shipping options depend on the country alone, not on each other, so
  // they run together. Checking the saved address can move the country (a
  // store that no longer ships to it): then the options were quoted for
  // the wrong one and are asked again.
  const countryBefore = formState.countryId
  await Promise.all([
    (async () => {
      if (formState.country) {
        await fetchRegions()
      }

      // After regions have loaded, verify the prefilled main address has a
      // valid region. Same intent as ``selectSavedAddress`` — see notes on
      // ``validateAppliedAddress`` for the failure mode this prevents.
      if (mainAddress) {
        await validateAppliedAddress()
      }
    })(),
    // Hydrate shipping options once the country is known so the sidebar
    // shows the live ACS quote on first render (SSR-safe).
    fetchShippingOptions(),
  ])
  if (formState.countryId !== countryBefore) {
    await fetchShippingOptions()
  }

  // Now that the country and the offered methods are known, settle on a
  // method the store actually serves and load the pay ways for both. A
  // watcher does not fire during SSR, so the fetch is awaited here; it
  // also picks the first pay way when none is selected.
  reconcileShippingMethod()
  await applyPayWaysForShippingMethod()

  /**
   * Re-fetches the live shipping options at submit time, so a method
   * that is no longer offered, priced or able to carry the cart sends
   * the shopper back to the delivery step before the order is created.
   * The total the order is placed at is the checkout quote's.
   */
  const refetchShippingOptions = async (): Promise<boolean> => {
    // Superseded by a newer request (the cart changed mid-submit): its
    // prices are not settled yet, so do not submit on them.
    if (!(await fetchShippingOptions())) return false
    // Resolves ``true`` only when the selected method still has a live,
    // selectable price — otherwise submitting would charge a shipping
    // cost the shopper never saw in the total.
    const option = matchedShippingOption.value
    return !shippingOptionsError.value
      && option !== undefined
      && optionFitsCart(option)
  }

  return {
    formState,
    regions,
    selectedPayWay,
    countries,
    // The full ``Country`` row matching ``formState.country`` — carries
    // ``phoneCode``/``phoneMetadata`` (what a national phone number is
    // validated against) and ``hasRegions`` (whether the region field applies). Exposed so
    // ``StepPersonalInfo`` doesn't need its own copy of the lookup.
    selectedCountry,
    payWays,
    countryOptions,
    postcodeExample,
    regionOptions,
    retryRegions,
    payWayOptions,
    step1Schema,
    step2Schema,
    step3Schema,
    fetchRegions,
    savedAddresses,
    selectedSavedAddressId,
    selectSavedAddress,
    addressIdsNeedingUpdate,
    editSelectedAddress,
    addressEntryMode,
    useNewAddress,
    b2bInvoicingEnabled,
    boxnowEnabled,
    acsEnabled,
    refetchShippingOptions,
    // Set when the live options fetch fails; StepShipping renders a
    // full error + retry in its place and blocks advancing.
    shippingOptionsError,
    shippingOverWeight,
    retryShippingOptions,
    // Live, priority-sorted carrier options from
    // ``/api/v1/shipping/options``. Exposed so the StepShipping
    // component can render rows in the backend's declared order
    // (``ShippingProvider.priority`` ascending) instead of a
    // hardcoded UI sequence.
    shippingOptions,
  }
}
