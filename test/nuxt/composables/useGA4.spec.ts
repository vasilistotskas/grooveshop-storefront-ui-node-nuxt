import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { googleTagIds } from '~/composables/useGoogleTag'
import { setAnalyticsConsent } from '~~/test/helpers/consent'

const { gtag, googleTag } = vi.hoisted(() => {
  const gtag = vi.fn()
  return {
    gtag,
    googleTag: { gaId: 'G-TEST123456' as string },
  }
})

mockNuxtImport('useGoogleTag', () => () => ({
  gaId: googleTag.gaId,
  gtag,
}))

beforeEach(() => {
  googleTag.gaId = 'G-TEST123456'
})

describe('useGA4', () => {
  it('forwards trackCheckoutError to gtag as checkout_error when provisioned', () => {
    const ga4 = useGA4()

    ga4.trackCheckoutError({ error_code: 'total_changed', step: 'payment' })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'checkout_error', {
      error_code: 'total_changed',
      step: 'payment',
    })
  })

  it('forwards trackAddShippingInfo to gtag as add_shipping_info when provisioned', () => {
    const ga4 = useGA4()

    ga4.trackAddShippingInfo({
      currency: 'EUR',
      value: 50,
      shipping_tier: 'BOX NOW',
      items: [{ item_id: '1', item_name: 'Product 1', price: 50, quantity: 1 }],
    })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'add_shipping_info', {
      currency: 'EUR',
      value: 50,
      shipping_tier: 'BOX NOW',
      items: [{ item_id: '1', item_name: 'Product 1', price: 50, quantity: 1 }],
    })
  })

  it('short-circuits when the store has no GA4 measurement id', () => {
    googleTag.gaId = ''
    const ga4 = useGA4()

    ga4.trackCheckoutError({ error_code: 'FAILED', step: 'payment_return' })

    expect(ga4.isProvisioned).toBe(false)
    expect(gtag).not.toHaveBeenCalled()
  })
})

const GA_ID = 'G-TEST123456'
const CLIENT_ID = '1234567890.1700000000'
const SESSION_ID = '1700000123'

function setConsent(given: boolean, ids: string[] = []) {
  const { isConsentGiven, cookiesEnabledIds } = useCookieControl()
  isConsentGiven.value = given
  cookiesEnabledIds.value = ids
}

function stubGtagGet(values: Partial<Record<'client_id' | 'session_id', unknown>>) {
  gtag.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
    if (cmd === 'get' && target === GA_ID && typeof cb === 'function' && (field === 'client_id' || field === 'session_id')) {
      cb(values[field])
    }
  })
}

describe('useGA4.getClientContext', () => {
  beforeEach(() => {
    setConsent(true, ['n', 'analytics_storage', 'ad_user_data', 'ad_personalization'])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns clientId, sessionId and ad consent flags from gtag and current consent state', async () => {
    stubGtagGet({ client_id: CLIENT_ID, session_id: SESSION_ID })

    const context = await useGA4().getClientContext()

    expect(context).toEqual({
      clientId: CLIENT_ID,
      sessionId: SESSION_ID,
      adUserData: true,
      adPersonalization: true,
    })
    expect(zGa4ContextRequest.safeParse(context).success).toBe(true)
    expect(gtag).toHaveBeenCalledWith('get', GA_ID, 'client_id', expect.any(Function))
    expect(gtag).toHaveBeenCalledWith('get', GA_ID, 'session_id', expect.any(Function))
  })

  it.each([
    { ids: ['n', 'analytics_storage'], adUserData: false, adPersonalization: false },
    { ids: ['n', 'analytics_storage', 'ad_user_data'], adUserData: true, adPersonalization: false },
    { ids: ['n', 'analytics_storage', 'ad_personalization'], adUserData: false, adPersonalization: true },
  ])('reflects adUserData=$adUserData and adPersonalization=$adPersonalization from consent', async ({ ids, adUserData, adPersonalization }) => {
    setConsent(true, ids)
    stubGtagGet({ client_id: CLIENT_ID, session_id: SESSION_ID })

    const context = await useGA4().getClientContext()

    expect(context).toEqual({
      clientId: CLIENT_ID,
      sessionId: SESSION_ID,
      adUserData,
      adPersonalization,
    })
  })

  it('omits sessionId when gtag returns undefined rather than inventing one', async () => {
    stubGtagGet({ client_id: CLIENT_ID, session_id: undefined })

    const context = await useGA4().getClientContext()

    expect(context).toEqual({
      clientId: CLIENT_ID,
      adUserData: true,
      adPersonalization: true,
    })
    expect(context).not.toHaveProperty('sessionId')
  })

  it('omits sessionId when gtag returns a malformed session id', async () => {
    stubGtagGet({ client_id: CLIENT_ID, session_id: '0' })

    const context = await useGA4().getClientContext()

    expect(context).toEqual({
      clientId: CLIENT_ID,
      adUserData: true,
      adPersonalization: true,
    })
  })

  it('accepts a numeric session_id from gtag as a string', async () => {
    stubGtagGet({ client_id: CLIENT_ID, session_id: 1700000123 })

    const context = await useGA4().getClientContext()

    expect(context?.sessionId).toBe('1700000123')
  })

  it.each([undefined, '', 'GA1.1.12345.67890', 'not-a-client-id'])('returns undefined when client_id is %j', async (clientId) => {
    stubGtagGet({ client_id: clientId, session_id: SESSION_ID })

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
  })

  it('returns undefined without calling gtag when analytics_storage is not granted', async () => {
    setConsent(true, ['n', 'ad_storage', 'ad_user_data', 'ad_personalization'])

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
    expect(gtag).not.toHaveBeenCalled()
  })

  it('returns undefined without calling gtag when isConsentGiven is false', async () => {
    setConsent(false, ['n', 'analytics_storage'])

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
    expect(gtag).not.toHaveBeenCalled()
  })

  it.each([
    { gaTrackingId: '', googleAdsConversionId: '' },
    { gaTrackingId: 'G-XXXXXXXXXX', googleAdsConversionId: '' },
    { gaTrackingId: '', googleAdsConversionId: 'AW-18429554292' },
  ])('returns undefined without calling gtag when store has no GA4 id (%j)', async (tenant) => {
    // The id the real tag reads from this store's ids (a placeholder or an
    // Ads-only store has none).
    googleTag.gaId = googleTagIds(tenant).gaId

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
    expect(gtag).not.toHaveBeenCalled()
  })

  it('returns undefined when analytics consent is withdrawn while gtag answers', async () => {
    vi.useFakeTimers()
    gtag.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
      if (cmd === 'get' && target === GA_ID && typeof cb === 'function') {
        setTimeout(() => cb(field === 'client_id' ? CLIENT_ID : SESSION_ID), 10)
      }
    })

    const promise = useGA4().getClientContext()
    setConsent(true, ['n'])
    await vi.advanceTimersByTimeAsync(10)

    await expect(promise).resolves.toBeUndefined()
  })

  it('reads the ad consent flags as they stand once gtag answered', async () => {
    vi.useFakeTimers()
    gtag.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
      if (cmd === 'get' && target === GA_ID && typeof cb === 'function') {
        setTimeout(() => cb(field === 'client_id' ? CLIENT_ID : SESSION_ID), 10)
      }
    })

    const promise = useGA4().getClientContext()
    setConsent(true, ['n', 'analytics_storage'])
    await vi.advanceTimersByTimeAsync(10)

    await expect(promise).resolves.toEqual({
      clientId: CLIENT_ID,
      sessionId: SESSION_ID,
      adUserData: false,
      adPersonalization: false,
    })
  })

  it('times out after GA4_GET_TIMEOUT_MS when gtag is blocked and never invokes the callback', async () => {
    vi.useFakeTimers()
    gtag.mockImplementation(() => {})

    const promise = useGA4().getClientContext()
    await vi.advanceTimersByTimeAsync(GA4_GET_TIMEOUT_MS)

    await expect(promise).resolves.toBeUndefined()
  })

  it('still returns clientId when session_id times out', async () => {
    vi.useFakeTimers()
    gtag.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
      if (cmd === 'get' && target === GA_ID && field === 'client_id' && typeof cb === 'function') {
        cb(CLIENT_ID)
      }
    })

    const promise = useGA4().getClientContext()
    await vi.advanceTimersByTimeAsync(GA4_GET_TIMEOUT_MS)

    await expect(promise).resolves.toEqual({
      clientId: CLIENT_ID,
      adUserData: true,
      adPersonalization: true,
    })
  })
})

describe('merchandising events', () => {
  it('refuses all four at the GA4 boundary on ad consent alone and after withdrawal', () => {
    const ga4 = useGA4()
    const promotion = { promotion_id: 'hero', creative_slot: '0' }
    const selection = {
      item_list_id: 'grid-42',
      item_list_name: 'Προσφορές',
      items: [{ item_id: '8', item_name: 'Προϊόν 8', price: 62, quantity: 1, index: 1 }],
    }
    function send() {
      ga4.trackViewItemList(selection)
      ga4.trackSelectItem(selection)
      ga4.trackViewPromotion(promotion)
      ga4.trackSelectPromotion(promotion)
    }
    setAnalyticsConsent(false)
    send()
    setAnalyticsConsent(true)
    send()
    setAnalyticsConsent(false)
    send()
    expect(gtag.mock.calls).toEqual([
      ['event', 'view_item_list', selection],
      ['event', 'select_item', selection],
      ['event', 'view_promotion', promotion],
      ['event', 'select_promotion', promotion],
    ])
  })
})
