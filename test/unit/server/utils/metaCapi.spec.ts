import { describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import { adConsentHeaders, browseEventHeaders } from '~~/server/utils/metaCapi'
import { createRequestEvent, setRuntimeConfig } from '~~/test/helpers/nitro'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

/**
 * Django reports a signup, a product view or an add to cart to Meta only when
 * the storefront says the visitor allowed advertising, so these headers are
 * the consent itself: none of them may leave without a current decision
 * (`ncc_c`, which names every category of the banner) that covers every
 * service the store lists (`ncc_s`) and holds `ad_storage` in its enabled
 * ids (`ncc_e`).
 */
const EVENT_ID = '0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10'
const CURRENT_DECISION = `ncc_c=${getAllCookieIdsString(cookieControl)}`

const signupRequest = (headers: Record<string, string>) => createRequestEvent({ headers })

describe('adConsentHeaders', () => {
  it('sends the consent, the pixel cookies and the browser event id with ad_storage', () => {
    const headers = adConsentHeaders(signupRequest({
      'cookie': `${CURRENT_DECISION}; ncc_e=n~ad_storage~analytics_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc`,
      'x-meta-event-id': EVENT_ID,
    }))

    expect(headers).toEqual({
      'X-Consent-Ads': 'granted',
      'X-Meta-Fbp': 'fb.1.1700000000.123',
      'X-Meta-Fbc': 'fb.1.1700000001.abc',
      'X-Meta-Event-Id': EVENT_ID,
    })
  })

  it.each([
    ['no consent cookie at all', { cookie: '_fbp=fb.1.1.1; _fbc=fb.1.2.abc' }],
    ['analytics only', { cookie: `${CURRENT_DECISION}; ncc_e=n~analytics_storage; _fbp=fb.1.1.1` }],
    ['a similar id that is not ad_storage', { cookie: `${CURRENT_DECISION}; ncc_e=ad_storage_extra~ad_user_data; _fbp=fb.1.1.1` }],
    ['an empty consent cookie', { cookie: `${CURRENT_DECISION}; ncc_e=; _fbp=fb.1.1.1` }],
  ])('sends nothing with %s, whatever else the request carries', (_label, headers) => {
    expect(adConsentHeaders(signupRequest({ ...headers, 'x-meta-event-id': EVENT_ID }))).toEqual({})
  })

  it.each([
    ['no saved decision', ''],
    ['a decision saved while the banner named another category', `ncc_c=${getAllCookieIdsString(cookieControl)}security_storage; `],
    ['a decision saved while the banner named fewer categories', 'ncc_c=nad_storage; '],
    ['the banner\'s "not decided" marker', 'ncc_c=0; '],
  ])('sends nothing for an ad_storage grant with %s', (_label, decision) => {
    expect(adConsentHeaders(signupRequest({
      'cookie': `${decision}ncc_e=n~ad_storage; _fbp=fb.1.1.1`,
      'x-meta-event-id': EVENT_ID,
    }))).toEqual({})
  })

  it('sends only the consent when the pixel set no cookies and the browser sent no id', () => {
    expect(adConsentHeaders(signupRequest({ cookie: `${CURRENT_DECISION}; ncc_e=ad_storage` })))
      .toEqual({ 'X-Consent-Ads': 'granted' })
  })

  it.each([
    ['text', 'not-a-uuid'],
    ['an id one digit short', EVENT_ID.replaceAll('-', '').slice(1)],
    ['a UUID with something appended', `${EVENT_ID}-x`],
    ['an empty value', ''],
  ])('drops an event id that is %s and keeps the consent', (_label, eventId) => {
    expect(adConsentHeaders(signupRequest({
      'cookie': `${CURRENT_DECISION}; ncc_e=ad_storage`,
      'x-meta-event-id': eventId,
    }))).toEqual({ 'X-Consent-Ads': 'granted' })
  })
})

it('passes on the pixel\'s own event id, which has no dashes, exactly as sent', () => {
  const pixelId = EVENT_ID.replaceAll('-', '').toUpperCase()

  expect(adConsentHeaders(signupRequest({
    'cookie': `${CURRENT_DECISION}; ncc_e=ad_storage`,
    'x-meta-event-id': pixelId,
  }))).toEqual({ 'X-Consent-Ads': 'granted', 'X-Meta-Event-Id': pixelId })
})

describe('adConsentHeaders on a store that lists services', () => {
  /** A store with a Meta pixel and a TikTok pixel: the services its banner names. */
  const storeWithPixels = (cookie: string) => createRequestEvent({
    headers: { cookie, 'x-meta-event-id': EVENT_ID },
    context: { tenant: validTenantConfig('shop.test', { metaPixelId: '1234567890', tiktokPixelId: 'C0TIKTOK' }) },
  })

  it('sends the consent when the decision named every service the store lists', () => {
    expect(adConsentHeaders(storeWithPixels(`${CURRENT_DECISION}; ncc_s=Meta~TikTok; ncc_e=n~ad_storage`)))
      .toEqual({ 'X-Consent-Ads': 'granted', 'X-Meta-Event-Id': EVENT_ID })
  })

  it.each([
    ['before the store added TikTok', 'ncc_s=Meta; '],
    ['with no record of its services', ''],
    ['with an empty record of its services', 'ncc_s=; '],
  ])('sends nothing for an ad_storage grant saved %s', (_label, services) => {
    expect(adConsentHeaders(storeWithPixels(`${CURRENT_DECISION}; ${services}ncc_e=n~ad_storage; _fbp=fb.1.1.1`)))
      .toEqual({})
  })
})

/**
 * A product view or an add to cart is reported by the server only beside the
 * browser's own pixel event, and only Django's storefront secret makes Django
 * believe the call is this server's.
 */
describe('browseEventHeaders', () => {
  const TOKEN = 'shared-secret'
  const consented = `${CURRENT_DECISION}; ncc_s=Meta; ncc_e=n~ad_storage; _fbp=fb.1.1.1`

  const browseRequest = ({ cookie = consented, eventId = EVENT_ID, metaPixelId = '123' }: {
    cookie?: string
    eventId?: string
    metaPixelId?: string
  } = {}) => createRequestEvent({
    headers: { cookie, ...(eventId ? { 'x-meta-event-id': eventId } : {}) },
    context: { tenant: validTenantConfig('shop.test', { metaPixelId }) },
  })

  // The secret itself is on every call to Django (`backendFetch.spec.ts`).
  it('answers the visitor\'s consent headers and event id', () => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })

    expect(browseEventHeaders(browseRequest())).toEqual({
      'X-Consent-Ads': 'granted',
      'X-Meta-Fbp': 'fb.1.1.1',
      'X-Meta-Event-Id': EVENT_ID,
    })
  })

  it.each([
    ['without ad consent', { cookie: `${CURRENT_DECISION}; ncc_s=Meta; ncc_e=n~analytics_storage` }],
    ['without a decision', { cookie: '_fbp=fb.1.1.1' }],
    ['without the browser\'s event id', { eventId: '' }],
    ['for an event id that is not a UUID', { eventId: 'nope' }],
    ['for a store with no pixel', { metaPixelId: '', cookie: `${CURRENT_DECISION}; ncc_e=n~ad_storage` }],
  ])('sends nothing %s', (_label, request) => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })

    expect(browseEventHeaders(browseRequest(request))).toEqual({})
  })

  it('sends nothing when this server has no secret to prove itself with', () => {
    setRuntimeConfig({ cachePurgeToken: '' })

    expect(browseEventHeaders(browseRequest())).toEqual({})
  })
})
