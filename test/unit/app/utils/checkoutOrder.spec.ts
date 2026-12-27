import { describe, it, expect } from 'vitest'
import { acceptedQuoteChange, acceptedQuoteOf, billingSharesDelivery, buildOrderCreateBody, CHECKOUT_STEP, classifyOrderError, clearPickupPoint, describeCartChange, describeLegalTextsChanged, describeLegalTextUnavailable, describeTotalChange, failedStatusOf, paymentOrderCtaLabel, placeOrderAt, quoteRequestOf, refusedResponseOf, rejectionSettlesAttempt, sameExpectedTotal, setDocumentType } from '~/utils/checkoutOrder'
import type { OrderCreateBodyContext } from '~/utils/checkoutOrder'
import { PICKUP_POINT_CHECK_UNAVAILABLE } from '~~/shared/constants/orderRefusals'
import { makeCheckoutForm } from '~~/test/fixtures/checkoutForm'
import { CART_DIGEST, makeCheckoutQuote, unpricedQuote } from '~~/test/fixtures/checkoutQuote'
import { makeCountry } from '~~/test/fixtures/country'
import type { ShownLegalDocumentRequest } from '~~/shared/openapi/types.gen'
import { zOrderCreateFromCartRequestWritable } from '~~/shared/openapi/zod.gen'

/** Echoes the key and its params, so a text names the translation it came from. */
const t = (key: string, params?: Record<string, unknown>) => params ? `${key} ${JSON.stringify(params)}` : key
/** The same with the labels three of the form's fields have; the others have none. */
const LABELS: Record<string, string> = { 'form.country': 'Χώρα', 'form.zipcode': 'Ταχυδρομικός Κώδικας', 'form.street_number': 'Αριθμός Οδού' }
const labelled = (key: string, params?: Record<string, unknown>) => LABELS[key] ?? t(key, params)
/** Formats like the page would, so a text shows which amount it names. */
const n = (value: number, format: string) => `${format}:${value.toFixed(2)}`

describe('classifyOrderError', () => {
  // Django's 409 when a version of the terms of use or the privacy policy
  // the order names is no longer in force: told by its code, as
  // total_changed is, with the texts that changed.
  it('tells the shopper the legal texts changed, naming the ones Django named', () => {
    const info = classifyOrderError({
      detail: 'The store\'s terms of use or privacy policy changed after you read them.',
      error: { type: 'invalid_order_data', documents: ['privacy'] },
      code: 'legal_document_changed',
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.legal_document_changed',
      description: 'form.submit.error.legal_document_changed_description',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
      legalDocumentsChanged: ['privacy'],
    })
  })

  // Django's 409 when an earlier unpaid order of the cart may already be
  // paid: its own words, never "invalid order data", and no automatic retry.
  it('tells the shopper an earlier order may already be paid', () => {
    const info = classifyOrderError({
      detail: 'An earlier order from this cart may already be paid, so no new order was placed.',
      error: { type: 'invalid_order_data' },
      code: 'payment_in_progress',
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.payment_in_progress',
      description: 'form.submit.error.payment_in_progress_description',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
      paymentInProgress: true,
    })
  })

  it('names no text when Django\'s legal_document_changed names none it can read', () => {
    const info = classifyOrderError({ error: { type: 'invalid_order_data', documents: [7] }, code: 'legal_document_changed' }, t, n)

    expect(info.legalDocumentsChanged).toEqual([])
  })

  // A store fault: the order cannot be placed in this language, and saying
  // try again would loop. Django's English-or-Greek detail is not shown.
  it('tells the shopper a legal text cannot be shown, without a retry', () => {
    const info = classifyOrderError({
      detail: 'The store\'s terms of use or privacy policy cannot be shown right now.',
      error: { type: 'legal_document_unavailable', document: 'terms' },
      code: 'legal_document_unavailable',
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.legal_document_unavailable',
      description: 'form.submit.error.legal_document_unavailable_description',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
      legalDocumentsUnavailable: ['terms'],
    })
  })

  it('names no text when Django\'s legal_document_unavailable names none it can read', () => {
    const info = classifyOrderError({ error: { type: 'legal_document_unavailable', document: 7 }, code: 'legal_document_unavailable' }, t, n)

    expect(info.legalDocumentsUnavailable).toEqual([])
  })

  it('makes an expired stock hold the one retryable error', () => {
    expect(classifyOrderError({ error: { type: 'reservation_unavailable' }, detail: 'ignored' }, t, n)).toEqual({
      title: 'form.submit.error.reservation_expired',
      description: 'form.submit.error.reservation_expired_description',
      shouldRetry: true,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })

  // Django's idempotency middleware, while the same key is still being
  // processed: its English `detail` must not reach the shopper.
  it('tells the shopper an order with this key is already being placed', () => {
    expect(classifyOrderError({ detail: 'A duplicate request is already in progress.', code: 'idempotency_in_flight' }, t, n)).toEqual({
      title: 'form.submit.error.order_in_progress',
      description: 'form.submit.error.order_in_progress_description',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })

  // Points that cannot be redeemed come back as an invalid order with the
  // program's own reason under `loyaltyPointsToRedeem`: the redemption is
  // dropped (`loyaltyRefused`) and the reason is shown.
  it('names a refused loyalty redemption by its field, with the program\'s reason', () => {
    const info = classifyOrderError({
      error: { type: 'invalid_order_data' },
      detail: 'Invalid order data',
      fieldErrors: { loyaltyPointsToRedeem: ['Not enough points.'] },
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.loyalty_redemption_invalid',
      description: 'Not enough points.',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
      loyaltyRefused: true,
    })
  })

  it('does not drop the redemption for another invalid order', () => {
    const info = classifyOrderError({ error: { type: 'invalid_order_data' }, fieldErrors: { street: ['x'] } }, t, n)

    expect(info.loyaltyRefused).toBeUndefined()
  })

  /**
   * Each `OrderCreateErrorType`: its title, Django's `detail` when sent,
   * else the type's own description.
   */
  it.each([
    ['invalid_order_data', 'invalid_order_data', 'invalid_order_data_description'],
    ['invalid_coupon', 'invalid_coupon', 'invalid_coupon_description'],
    ['invalid_gift_card', 'invalid_gift_card', 'invalid_gift_card_description'],
    ['insufficient_stock', 'insufficient_stock', 'insufficient_stock_description'],
  ])('classifies %s by its type, not by its text', (type, title, fallback) => {
    const withDetail = classifyOrderError({ error: { type }, detail: 'Από το Django.' }, t, n)
    const withoutDetail = classifyOrderError({ error: { type } }, t, n)

    expect(withDetail).toEqual({
      title: `form.submit.error.${title}`,
      description: 'Από το Django.',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
      ...(type === 'insufficient_stock' && { cartRefused: true }),
    })
    expect(withoutDetail.description).toBe(`form.submit.error.${fallback}`)
  })

  it.each([
    ['insufficient_stock', 'form.submit.error.insufficient_stock'],
    ['cart_invalid', 'form.submit.error.inventory'],
  ])('%s prefers the per-line cart messages over the detail', (type, title) => {
    const info = classifyOrderError({
      error: { type },
      detail: 'The cart cannot be checked out.',
      cart: ['Shirt: 1 left', 'Hat is gone'],
    }, t, n)

    expect(info.title).toBe(title)
    expect(info.description).toBe('Shirt: 1 left. Hat is gone')
    // The lines on the page may not show it yet.
    expect(info.cartRefused).toBe(true)
  })

  it('shows cart_invalid\'s detail when no line message came, and nothing invented', () => {
    expect(classifyOrderError({ error: { type: 'cart_invalid' }, detail: 'Empty cart.' }, t, n).description).toBe('Empty cart.')
    expect(classifyOrderError({ error: { type: 'cart_invalid' } }, t, n).description).toBeUndefined()
  })

  it('reads an untyped cart field error as an inventory problem, whatever it says', () => {
    const info = classifyOrderError({ cart: ['Product has insufficient stock.'] }, t, n)

    expect(info).toMatchObject({ title: 'form.submit.error.inventory', description: 'Product has insufficient stock.' })
  })

  // Django's body for a serializer error (`core/api/exception_handler.py`):
  // the field keys DRF gave, plus `code` and `fields`. Its own refusal of a
  // street number that is a postcode lands under that input.
  it('reads Django\'s field errors from `fields` and hands the delivery-step ones back per input', () => {
    const message = 'This looks like a postcode. Enter the street number here and the postcode in the postcode field.'
    const info = classifyOrderError({
      streetNumber: [message],
      code: 'street_number_is_postcode',
      fields: { streetNumber: [{ message, code: 'street_number_is_postcode' }] },
    }, labelled, n)

    expect(info).toEqual({
      title: 'form.submit.error.invalid_order_data',
      description: `Αριθμός Οδού: ${message}`,
      shouldRetry: false,
      stepErrors: { [CHECKOUT_STEP.delivery]: [{ name: 'streetNumber', message }] },
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })

  it('puts a street line Django could not split under the street input', () => {
    const message = 'Add the street number after the street name, for example Ermou 12, or enter it in the street number field.'
    const info = classifyOrderError({
      street: [message],
      code: 'street_number_missing',
      fields: { street: [{ message, code: 'street_number_missing' }] },
    }, t, n)

    expect(info.stepErrors).toEqual({ [CHECKOUT_STEP.delivery]: [{ name: 'street', message }] })
  })

  // A field without a label is never named by its key (#994).
  it('lists DRF field errors and hands each back to the step that shows it', () => {
    const info = classifyOrderError({
      zipcode: ['Enter a valid postcode.'],
      countryId: ['Select a valid country.'],
      billingFoo: ['Unknown.'],
    }, labelled, n)

    expect(info.title).toBe('form.submit.error.invalid_order_data')
    expect(info.description).toBe([
      'Ταχυδρομικός Κώδικας: Enter a valid postcode.',
      'Χώρα: Select a valid country.',
      'Unknown.',
    ].join('\n'))
    expect(info.stepErrors).toEqual({
      [CHECKOUT_STEP.details]: [{ name: 'country', message: 'Select a valid country.' }],
      [CHECKOUT_STEP.delivery]: [{ name: 'zipcode', message: 'Enter a valid postcode.' }],
    })
  })

  // Django refuses the point a pickup order names (#767) on the carrier's
  // own field: the delivery step's picker shows it.
  it.each([
    ['pickup_point_unknown', 'boxnowLockerId', 'boxnowLockerId'],
    ['pickup_point_too_small', 'boxnowLockerId', 'boxnowLockerId'],
    ['pickup_point_size_unknown', 'boxnowLockerId', 'boxnowLockerId'],
    ['pickup_point_in_another_country', 'acsStationExternalId', 'acsStationExternalId'],
    ['pickup_point_required', 'acsStationBranch', 'acsStationExternalId'],
  ])('tells a %s refusal on %s in the storefront\'s words, under the picker and in the alert', (code, field, name) => {
    const message = 'This pickup point is not available.'
    const info = classifyOrderError({ [field]: [message], code, fields: { [field]: [{ message, code }] } }, t, n)

    expect(info).toMatchObject({
      title: 'form.submit.error.pickup_point_refused',
      description: `form.submit.error.${code}`,
      stepErrors: { [CHECKOUT_STEP.delivery]: [{ name, message: `form.submit.error.${code}` }] },
      pickupPointRefused: true,
    })
  })

  it('lists every other field Django refused after the pickup point, never only the point', () => {
    const refusal = 'This pickup point is not available.'
    const info = classifyOrderError({
      boxnowLockerId: [refusal],
      billingVatId: ['Enter a valid VAT number.'],
      fields: {
        boxnowLockerId: [{ message: refusal, code: 'pickup_point_unknown' }],
        billingVatId: [{ message: 'Enter a valid VAT number.', code: 'invalid' }],
      },
    }, t, n)

    expect(info.title).toBe('form.submit.error.pickup_point_refused')
    expect(info.description).toBe([
      'form.submit.error.pickup_point_unknown',
      'Enter a valid VAT number.',
    ].join('\n'))
    expect(info.stepErrors[CHECKOUT_STEP.delivery]).toEqual([
      { name: 'boxnowLockerId', message: 'form.submit.error.pickup_point_unknown' },
      { name: 'billingVatId', message: 'Enter a valid VAT number.' },
    ])
  })

  // The 503 when the carrier's catalogue could not be asked: the point is
  // not judged, so the shopper tries again with it.
  it('tells the shopper to try again when the pickup point could not be checked', () => {
    expect(classifyOrderError({
      detail: 'The pickup point cannot be checked right now. Try again in a moment.',
      code: PICKUP_POINT_CHECK_UNAVAILABLE,
    }, t, n)).toEqual({
      title: 'form.submit.error.pickup_point_check_unavailable',
      description: 'form.submit.error.pickup_point_check_unavailable_description',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })

  it('falls back to the detail under the generic title', () => {
    expect(classifyOrderError({ detail: 'Something broke.' }, t, n)).toEqual({
      title: 'form.submit.error.general',
      description: 'Something broke.',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })

  // Django's 409 when the order's expectedTotal is not what it priced:
  // its error.type is invalid_order_data, so the code is what tells it
  // apart.
  it('tells the shopper the new total a changed-total refusal carries', () => {
    const info = classifyOrderError({
      detail: 'The order total changed.',
      code: 'total_changed',
      error: { type: 'invalid_order_data', quote: makeCheckoutQuote({ amountDue: 71.4 }) },
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.total_changed',
      description: 'form.submit.error.total_changed_description {"total":"currency:71.40"}',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: true,
      pickupPointRefused: false,
    })
  })

  // Django's 409 when the order's expectedCartDigest is not the cart's:
  // told by its code as total_changed is, with the quote of the cart now.
  it('tells the shopper the cart changed, with the amount due its refusal carries', () => {
    const info = classifyOrderError({
      detail: 'Your cart has changed since its total was shown.',
      code: 'cart_changed',
      error: { type: 'invalid_order_data', quote: makeCheckoutQuote({ amountDue: 63, cartDigest: 'digest-now' }) },
    }, t, n)

    expect(info).toEqual({
      title: 'form.submit.error.cart_changed',
      description: 'form.submit.error.cart_changed_description {"total":"currency:63.00"}',
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: true,
      pickupPointRefused: false,
    })
  })

  it('asks for a review of the cart when the changed-cart refusal carries no readable quote', () => {
    const info = classifyOrderError({ code: 'cart_changed', error: { type: 'invalid_order_data' } }, t, n)

    expect(info).toMatchObject({ description: 'form.submit.error.cart_changed_review', quoteChanged: true })
  })

  it('asks for a review when the changed-total refusal carries no readable quote', () => {
    const info = classifyOrderError({ code: 'total_changed', error: { type: 'invalid_order_data' } }, t, n)

    expect(info).toMatchObject({ description: 'form.submit.error.total_changed_review', quoteChanged: true })
  })

  it.each([
    ['no body (a non-JSON 5xx)', undefined],
    ['an empty body', {}],
  ])('shows only the generic title for %s', (_case, body) => {
    expect(classifyOrderError(body, t, n)).toEqual({
      title: 'form.submit.error.general',
      description: undefined,
      shouldRetry: false,
      stepErrors: {},
      quoteChanged: false,
      pickupPointRefused: false,
    })
  })
})

describe('buildOrderCreateBody', () => {
  const form = (overrides: Partial<CheckoutFormState> = {}) => makeCheckoutForm({
    payWayId: 3,
    countryId: 'GR',
    regionId: 'ATT',
    firstName: 'Maria',
    lastName: 'Papadopoulou',
    email: 'maria@example.com',
    street: 'Ermou',
    streetNumber: '10',
    city: 'Athens',
    zipcode: ' 105  63 ',
    phone: '+306912345678',
    customerNotes: 'Ring twice',
    marketingOptOut: false,
    documentType: 'RECEIPT',
    billingVatId: '',
    billingCountry: '',
    shippingMethod: 'home_delivery',
    ...overrides,
  })

  const ctx = (overrides: Partial<OrderCreateBodyContext> = {}): OrderCreateBodyContext => ({
    selectedCountry: undefined,
    loyaltyDiscount: null,
    giftCards: [],
    meta: null,
    ga4: null,
    googleAds: null,
    attribution: null,
    ...overrides,
  })

  it('carries the buyer\'s refusal of marketing email', () => {
    expect(buildOrderCreateBody(form({ marketingOptOut: true }), ctx()).marketingOptOut).toBe(true)
  })

  it('sends a home-delivery receipt order with no provider code and no billing columns', () => {
    expect(buildOrderCreateBody(form(), ctx())).toEqual({
      payWayId: 3,
      countryId: 'GR',
      regionId: 'ATT',
      firstName: 'Maria',
      lastName: 'Papadopoulou',
      email: 'maria@example.com',
      street: 'Ermou',
      streetNumber: '10',
      city: 'Athens',
      zipcode: '105 63',
      phone: '+306912345678',
      customerNotes: 'Ring twice',
      marketingOptOut: false,
      documentType: 'RECEIPT',
      billingVatId: undefined,
      billingCountry: undefined,
      termsAccepted: true,
      loyaltyPointsToRedeem: undefined,
      giftCardCodes: undefined,
      shippingProviderCode: undefined,
      shippingKind: 'home_delivery',
    })
  })

  // Saved from two fields with the number in both, and picked without an edit.
  it('says the number of a saved address once, in the delivery and in the invoice', () => {
    const saved = { street: 'Ερμού 12 ορ. 3', streetNumber: '12', addressLine2: 'κουδούνι 4' }
    const invoice: Partial<CheckoutFormState> = { documentType: 'INVOICE', billingSameAsShipping: false, billingStreet: 'Σταδίου 5', billingStreetNumber: '5' }

    expect(buildOrderCreateBody(form(saved), ctx())).toMatchObject({ street: 'Ερμού', streetNumber: '12', addressLine2: 'ορ. 3, κουδούνι 4' })
    expect(buildOrderCreateBody(form({ ...saved, ...invoice }), ctx())).toMatchObject({ billingStreet: 'Σταδίου', billingStreetNumber: '5' })
    // An invoice's address has no second line.
    expect(buildOrderCreateBody(form({ ...saved, ...invoice, billingSameAsShipping: true }), ctx())).toMatchObject({ billingStreet: 'Ερμού', billingStreetNumber: '12 ορ. 3' })
  })

  it('leaves a street whose own number is the house number too', () => {
    expect(buildOrderCreateBody(form({ street: 'Οδός 25', streetNumber: '25' }), ctx())).toMatchObject({ street: 'Οδός 25', streetNumber: '25' })
  })

  // django-api #769: a home delivery's line 2, trimmed; a blank one is absent.
  it.each([
    ['  3ος όροφος ', '3ος όροφος'],
    ['   ', undefined],
  ])('sends the address line 2 %j as %j', (addressLine2, sent) => {
    expect(buildOrderCreateBody(form({ addressLine2 }), ctx()).addressLine2).toBe(sent)
  })

  it('always sends termsAccepted: true (placing the order with the notice is the acceptance)', () => {
    expect(buildOrderCreateBody(form(), ctx()).termsAccepted).toBe(true)
  })

  it('drops company requisites a receipt order was left holding', () => {
    const body = buildOrderCreateBody(form({ billingCompanyName: 'ACME', billingStreet: 'Stadiou' }), ctx())

    expect(body).not.toHaveProperty('billingCompanyName')
    expect(body).not.toHaveProperty('billingStreet')
  })

  const INVOICE: Partial<CheckoutFormState> = {
    documentType: 'INVOICE',
    billingVatId: '094014201',
    billingCountry: 'GR',
    billingCompanyName: 'ACME AE',
    billingTaxOffice: 'Α Αθηνών',
    billingActivity: 'Retail',
    billingStreet: 'Stadiou',
    billingStreetNumber: '5',
    billingCity: 'Piraeus',
    billingZipcode: '185 31',
  }

  it('sends the separate invoice address when billing differs from delivery', () => {
    expect(buildOrderCreateBody(form({ ...INVOICE, billingSameAsShipping: false }), ctx())).toMatchObject({
      billingVatId: '094014201',
      billingCountry: 'GR',
      billingCompanyName: 'ACME AE',
      billingTaxOffice: 'Α Αθηνών',
      billingActivity: 'Retail',
      billingStreet: 'Stadiou',
      billingStreetNumber: '5',
      billingCity: 'Piraeus',
      billingZipcode: '185 31',
    })
  })

  it('copies the delivery address into the invoice when billing is the same', () => {
    expect(buildOrderCreateBody(form({ ...INVOICE, billingSameAsShipping: true }), ctx())).toMatchObject({
      billingCompanyName: 'ACME AE',
      billingStreet: 'Ermou',
      billingStreetNumber: '10',
      billingCity: 'Athens',
      // The form's value, as typed: Django normalises billing postcodes itself.
      billingZipcode: ' 105  63 ',
    })
  })

  it('sends blank invoice fields as absent, not as empty strings', () => {
    const body = buildOrderCreateBody(
      form({ documentType: 'INVOICE', billingSameAsShipping: false, billingCompanyName: '', billingCity: '' }),
      ctx(),
    )

    expect(body.billingCompanyName).toBeUndefined()
    expect(body.billingCity).toBeUndefined()
  })

  it.each<[ShippingMethodKey, Partial<CheckoutFormState>, object]>([
    ['box_now_locker', { boxnowLockerId: 'L-42' }, { shippingProviderCode: 'boxnow', boxnowLockerId: 'L-42' }],
    ['acs_smartpoint', { acsStationExternalId: 'ACS-7', acsStationBranch: 'ATH' }, { shippingProviderCode: 'acs', acsStationExternalId: 'ACS-7', acsStationBranch: 'ATH' }],
  ])('lets the %s carrier add its own pickup-point fields', (shippingMethod, fields, expected) => {
    const body = buildOrderCreateBody(form({ shippingMethod, ...fields }), ctx())

    expect(body).toMatchObject({ shippingKind: 'pickup_point', ...expected })
  })

  // Django delivers a pickup order to the point and keeps none of the
  // shopper's address (#767): the form's leftovers are not sent.
  it('sends no address and no region for a pickup order, whatever the form still holds', () => {
    const body = buildOrderCreateBody(form({ shippingMethod: 'box_now_locker', boxnowLockerId: 'L-42', addressLine2: '3ος όροφος' }), ctx())

    for (const field of ['street', 'streetNumber', 'addressLine2', 'city', 'zipcode', 'regionId']) {
      expect(body).not.toHaveProperty(field)
    }
    expect(body).toMatchObject({ firstName: 'Maria', email: 'maria@example.com', phone: '+306912345678', countryId: 'GR' })
  })

  it('sends a pickup invoice\'s own address even with "same as delivery" left ticked', () => {
    const body = buildOrderCreateBody(form({
      ...INVOICE,
      billingSameAsShipping: true,
      shippingMethod: 'box_now_locker',
      boxnowLockerId: 'L-42',
    }), ctx())

    expect(body).toMatchObject({
      billingStreet: 'Stadiou',
      billingStreetNumber: '5',
      billingCity: 'Piraeus',
      billingZipcode: '185 31',
    })
  })

  it('redeems the loyalty points and every gift card the shopper applied', () => {
    const body = buildOrderCreateBody(form(), ctx({
      loyaltyDiscount: { points: 500 },
      giftCards: [{ code: 'GC-1' }, { code: 'GC-2' }],
    }))

    expect(body.loyaltyPointsToRedeem).toBe(500)
    expect(body.giftCardCodes).toEqual(['GC-1', 'GC-2'])
  })

  it('normalises a bare national number against the delivery country', () => {
    const greece = makeCountry()

    expect(buildOrderCreateBody(form({ phone: '6912345678' }), ctx({ selectedCountry: greece })).phone).toBe('+306912345678')
  })

  it('carries the Meta dedup ids, GA4 context, Google Ads click id and landing attribution only when present', () => {
    const meta = { consent: { ads: true }, event_ids: { purchase: 'evt-1' } }
    const ga4 = { clientId: '12345.67890', sessionId: '1700000123', adUserData: true, adPersonalization: false }
    const googleAds = { gclid: 'Cj0KCQjw_abc', adUserData: true, adPersonalization: true }
    const attribution = { utmSource: 'ig', landingPath: '/products/42' }

    expect(buildOrderCreateBody(form(), ctx({ meta, ga4, googleAds, attribution }))).toMatchObject({
      meta,
      ga4,
      googleAds,
      attribution,
    })
    const bare = buildOrderCreateBody(form(), ctx())
    expect(bare).not.toHaveProperty('meta')
    expect(bare).not.toHaveProperty('ga4')
    expect(bare).not.toHaveProperty('googleAds')
    expect(bare).not.toHaveProperty('attribution')
  })

  it('leaves the quote and the legal texts it is placed at to placeOrderAt', () => {
    const body = buildOrderCreateBody(form(), ctx())

    expect(body).not.toHaveProperty('expectedTotal')
    expect(body).not.toHaveProperty('expectedCartDigest')
    expect(body).not.toHaveProperty('legalDocuments')
  })

  describe('placeOrderAt', () => {
    const expectedTotal = { amount: 6300, currency: 'EUR' }
    const legalDocuments: ShownLegalDocumentRequest[] = [
      { slug: 'terms', contentHash: 'a'.repeat(64) },
      { slug: 'privacy', contentHash: 'b'.repeat(64) },
    ]

    it('sends the expected total and the cart digest exactly as the quote stated them', () => {
      const body = placeOrderAt({ ...buildOrderCreateBody(form(), ctx()), payWayId: 3 }, { expectedTotal, cartDigest: CART_DIGEST }, legalDocuments)

      expect(body.expectedTotal).toBe(expectedTotal)
      expect(body.expectedCartDigest).toBe(CART_DIGEST)
    })

    it('sends the version of each legal text the shopper was shown, as given, in the shape of Django\'s schema', () => {
      const body = placeOrderAt({ ...buildOrderCreateBody(form(), ctx()), payWayId: 3 }, { expectedTotal, cartDigest: CART_DIGEST }, legalDocuments)

      expect(body.legalDocuments).toBe(legalDocuments)
      expect(zOrderCreateFromCartRequestWritable.shape.legalDocuments.parse(body.legalDocuments)).toEqual(legalDocuments)
    })
  })

  describe('quoteRequestOf', () => {
    const order = (overrides: Record<string, unknown> = {}) => buildOrderCreateBody(form({ countryId: 'GR', ...overrides }), ctx({
      loyaltyDiscount: { points: 500 },
      giftCards: [{ code: 'GC-1' }],
    }))

    it('prices every input of the order once the payment step is reached', () => {
      // No region: a pickup delivery has none (Django's `ShippingChoice.of`).
      expect(quoteRequestOf(order({ shippingMethod: 'box_now_locker', boxnowLockerId: 'L-42' }), { delivery: true, payWay: true })).toEqual({
        countryId: 'GR',
        giftCardCodes: ['GC-1'],
        loyaltyPointsToRedeem: 500,
        shippingKind: 'pickup_point',
        shippingProviderCode: 'boxnow',
        email: 'maria@example.com',
        boxnowLockerId: 'L-42',
        payWayId: 3,
      })
    })

    // Django digests the pickup point: a quote without it would never
    // carry the digest of the order that has it.
    it('carries the pickup point the order carries, for each carrier', () => {
      expect(quoteRequestOf(order({ shippingMethod: 'acs_smartpoint', acsStationExternalId: 'ACS-7', acsStationBranch: 'ATH' }), { delivery: true, payWay: true }))
        .toMatchObject({ shippingProviderCode: 'acs', acsStationExternalId: 'ACS-7', acsStationBranch: 'ATH' })
    })

    it('leaves out the pay way the form pre-selected before the payment step', () => {
      const request = quoteRequestOf(order(), { delivery: true, payWay: false })

      expect(request).not.toHaveProperty('payWayId')
      expect(request).toMatchObject({ shippingKind: 'home_delivery', email: 'maria@example.com' })
    })

    it('leaves out the delivery and the email on the address step', () => {
      const request = quoteRequestOf(order(), { delivery: false, payWay: false })

      expect(request).not.toHaveProperty('shippingKind')
      expect(request).not.toHaveProperty('shippingProviderCode')
      expect(request).not.toHaveProperty('email')
      expect(request).not.toHaveProperty('boxnowLockerId')
    })

    // The proxy refuses an empty country, which the form holds until the
    // shopper picks one.
    it('sends a blank country, region or email as absent', () => {
      const request = quoteRequestOf(order({ countryId: '', regionId: '', email: '' }), { delivery: true, payWay: true })

      expect(request.countryId).toBeUndefined()
      expect(request.regionId).toBeUndefined()
      expect(request.email).toBeUndefined()
    })
  })
})

describe('billingSharesDelivery', () => {
  it.each([
    [{ shippingMethod: 'home_delivery', billingSameAsShipping: true }, true],
    [{ shippingMethod: 'home_delivery' }, true],
    [{ shippingMethod: 'home_delivery', billingSameAsShipping: false }, false],
    // A pickup point is no company's address.
    [{ shippingMethod: 'box_now_locker', billingSameAsShipping: true }, false],
    [{ shippingMethod: 'acs_smartpoint', billingSameAsShipping: true }, false],
  ])('%j shares the delivery address: %s', (form, shared) => {
    expect(billingSharesDelivery(form)).toBe(shared)
  })
})

describe('sameExpectedTotal', () => {
  it.each([
    [{ amount: 6300, currency: 'EUR' }, { amount: 6300, currency: 'EUR' }, true],
    [{ amount: 6300, currency: 'EUR' }, { amount: 6301, currency: 'EUR' }, false],
    [{ amount: 6300, currency: 'EUR' }, { amount: 6300, currency: 'USD' }, false],
    // A total the shopper was never shown is not the one they accepted.
    [{ amount: 6300, currency: 'EUR' }, null, false],
    [null, null, false],
  ])('%j and %j are the same: %s', (a, b, same) => {
    expect(sameExpectedTotal(a, b)).toBe(same)
  })
})

describe('acceptedQuoteOf', () => {
  it('takes the total and the digest a quote states', () => {
    expect(acceptedQuoteOf(makeCheckoutQuote())).toEqual({ expectedTotal: { amount: 6300, currency: 'EUR' }, cartDigest: CART_DIGEST })
  })

  it('has nothing to accept without a digest: the order needs both', () => {
    expect(acceptedQuoteOf(makeCheckoutQuote({ cartDigest: null }))).toBeNull()
  })

  it('has nothing to accept without a total', () => {
    expect(acceptedQuoteOf(unpricedQuote())).toBeNull()
    expect(acceptedQuoteOf(null)).toBeNull()
  })
})

describe('acceptedQuoteChange', () => {
  const total = { amount: 6300, currency: 'EUR' }

  it.each([
    ['the same quote', { expectedTotal: total, cartDigest: 'a' }, null],
    ['another total', { expectedTotal: { amount: 6400, currency: 'EUR' }, cartDigest: 'a' }, 'total'],
    // A line swapped for one at the same price: only the digest tells.
    ['another cart at the same total', { expectedTotal: total, cartDigest: 'b' }, 'cart'],
  ])('names %s', (_case, accepted, change) => {
    expect(acceptedQuoteChange({ expectedTotal: total, cartDigest: 'a' }, accepted)).toBe(change)
  })

  it('names a quote the shopper was never shown as another total', () => {
    expect(acceptedQuoteChange({ expectedTotal: total, cartDigest: 'a' }, null)).toBe('total')
  })
})

describe('describeCartChange', () => {
  it('names the amount due of the cart now', () => {
    expect(describeCartChange(12.5, t, n)).toEqual({
      title: 'form.submit.error.cart_changed',
      description: 'form.submit.error.cart_changed_description {"total":"currency:12.50"}',
    })
  })
})

describe('describeLegalTextsChanged', () => {
  it('says the texts changed and that submitting again accepts them', () => {
    expect(describeLegalTextsChanged(t)).toEqual({
      title: 'form.submit.error.legal_document_changed',
      description: 'form.submit.error.legal_document_changed_description',
    })
  })
})

describe('describeLegalTextUnavailable', () => {
  it('says no order can be placed and to contact the store', () => {
    expect(describeLegalTextUnavailable(t)).toEqual({
      title: 'form.submit.error.legal_document_unavailable',
      description: 'form.submit.error.legal_document_unavailable_description',
    })
  })
})

describe('describeTotalChange', () => {
  it('names the new amount due', () => {
    expect(describeTotalChange(12.5, t, n)).toEqual({
      title: 'form.submit.error.total_changed',
      description: 'form.submit.error.total_changed_description {"total":"currency:12.50"}',
    })
  })
})

describe('failedStatusOf', () => {
  it.each([
    ['an ofetch error', Object.assign(new Error('x'), { status: 422 }), 422],
    ['an error carrying its response', Object.assign(new Error('x'), { response: { status: 503 } }), 503],
    ['a dropped connection', new TypeError('fetch failed'), undefined],
    ['something that is no error', 'boom', undefined],
    ['nothing', null, undefined],
  ])('reads the status of %s', (_label, error, status) => {
    expect(failedStatusOf(error)).toBe(status)
  })
})

describe('refusedResponseOf', () => {
  it('reads the answer a refused request got', () => {
    const response = { status: 400, _data: { code: 'out_of_stock' } }

    expect(refusedResponseOf(Object.assign(new Error('400'), { response }))).toBe(response)
  })

  it.each([
    ['a dropped connection', new TypeError('fetch failed')],
    ['an error whose response has no status', Object.assign(new Error('x'), { response: {} })],
    ['something that is no error', 'boom'],
    ['nothing', null],
  ])('finds no answer in %s', (_label, error) => {
    expect(refusedResponseOf(error)).toBeUndefined()
  })
})

describe('rejectionSettlesAttempt', () => {
  /** A refusal as ofetch rejects it: the status, and Django's body at `data`. */
  const refused = (status: number, data: unknown = {}) =>
    Object.assign(new Error(String(status)), { response: { status, _data: data }, data })

  it.each([400, 401, 404, 422, 429])('settles the attempt on a %i, which Django replays for the same key', (status) => {
    expect(rejectionSettlesAttempt(refused(status))).toBe(true)
  })

  it.each(['total_changed', 'legal_document_unavailable'])('settles the attempt on a 409 %s, a refusal Django replays too', (code) => {
    expect(rejectionSettlesAttempt(refused(409, { code }))).toBe(true)
  })

  it.each([
    ['no response', new TypeError('fetch failed')],
    ['a 500', refused(500)],
    ['a 503', refused(503)],
    ['a 409 while the same key is still being processed', refused(409, { code: 'idempotency_in_flight' })],
  ])('leaves the attempt open on %s, because the order may exist', (_label, error) => {
    expect(rejectionSettlesAttempt(error)).toBe(false)
  })
})

describe('setDocumentType', () => {
  const invoice = () => ({
    documentType: 'INVOICE',
    billingVatId: '094014201',
    billingCountry: 'GR',
    billingCompanyName: 'Ακμή ΑΕ',
    billingTaxOffice: 'ΦΑΕ Αθηνών',
    billingActivity: 'Λιανικό εμπόριο',
    billingSameAsShipping: false,
    billingStreet: 'Πανεπιστημίου',
    billingStreetNumber: '10',
    billingCity: 'Αθήνα',
    billingZipcode: '10671',
    email: 'buyer@example.com',
  })

  it('wipes every billing field for a receipt, and nothing else', () => {
    const form = invoice()

    setDocumentType(form, 'RECEIPT')

    expect(form).toEqual({
      documentType: 'RECEIPT',
      billingVatId: '',
      billingCountry: '',
      billingCompanyName: '',
      billingTaxOffice: '',
      billingActivity: '',
      billingSameAsShipping: true,
      billingStreet: '',
      billingStreetNumber: '',
      billingCity: '',
      billingZipcode: '',
      email: 'buyer@example.com',
    })
  })

  it('keeps what the shopper typed for an invoice', () => {
    const form = invoice()

    setDocumentType(form, 'INVOICE')

    expect(form).toEqual(invoice())
  })
})

describe('clearPickupPoint', () => {
  it('empties the method\'s own pickup-point fields and leaves every other field', () => {
    const formState: Record<string, unknown> = {
      boxnowLockerId: '4352',
      boxnowLocker: { id: '4352' },
      acsStationExternalId: 'GR123',
      acsStationBranch: 'B1',
      acsStation: { id: 'GR123' },
      zipcode: '15341',
    }

    clearPickupPoint(formState, 'box_now_locker')

    expect(formState).toEqual({
      boxnowLockerId: '',
      boxnowLocker: null,
      acsStationExternalId: 'GR123',
      acsStationBranch: 'B1',
      acsStation: { id: 'GR123' },
      zipcode: '15341',
    })
  })

  it('empties ACS\'s id, branch and station together', () => {
    const formState: Record<string, unknown> = { acsStationExternalId: 'GR123', acsStationBranch: 'B1', acsStation: { id: 'GR123' } }

    clearPickupPoint(formState, 'acs_smartpoint')

    expect(formState).toEqual({ acsStationExternalId: '', acsStationBranch: '', acsStation: null })
  })

  it('changes nothing for a method without pickup points', () => {
    const formState: Record<string, unknown> = { boxnowLockerId: '4352', zipcode: '15341' }

    clearPickupPoint(formState, 'home_delivery')

    expect(formState).toEqual({ boxnowLockerId: '4352', zipcode: '15341' })
  })
})

describe('paymentOrderCtaLabel', () => {
  const t = (key: string, params?: Record<string, unknown>) =>
    params ? `${key}:${JSON.stringify(params)}` : key
  const n = (value: number, format: string) => `${value.toFixed(2)} ${format}`

  it('uses pay with the formatted amount due for an online payment with a quote', () => {
    expect(paymentOrderCtaLabel(true, 63.5, t, n)).toBe('pay:{"total":"63.50 currency"}')
  })

  it('uses pay even when amountDue is 0 for an online payment', () => {
    expect(paymentOrderCtaLabel(true, 0, t, n)).toBe('pay:{"total":"0.00 currency"}')
  })

  it.each([null, undefined])('uses place_order for an online payment when amountDue is %s', (amountDue) => {
    expect(paymentOrderCtaLabel(true, amountDue, t, n)).toBe('place_order')
  })

  it('uses place_order for an offline payment even when amountDue is present', () => {
    expect(paymentOrderCtaLabel(false, 63.5, t, n)).toBe('place_order')
  })
})
