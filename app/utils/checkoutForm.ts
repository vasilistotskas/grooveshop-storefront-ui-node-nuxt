import { zOrderCreateDocumentType } from '~~/shared/openapi/zod.gen'

/** The checkout's form before anything is filled in. */
export function emptyCheckoutForm() {
  return {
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
  }
}

/** What the steps of the checkout fill in, and the order is made of. */
export type CheckoutFormState = ReturnType<typeof emptyCheckoutForm>
