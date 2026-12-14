import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { setTenant } from '~~/test/helpers/tenant'

const { gtagMock, scriptGoogleAnalyticsMock } = vi.hoisted(() => {
  const gtagMock = vi.fn()
  return {
    gtagMock,
    scriptGoogleAnalyticsMock: vi.fn(() => ({
      proxy: { gtag: gtagMock },
      consent: { update: vi.fn() },
    })),
  }
})
mockNuxtImport('useScriptGoogleAnalytics', () => scriptGoogleAnalyticsMock)

const { useGA4 } = await import('~/composables/useGA4')

const GA_ID = 'G-GGKMZ8YLNN'
const CLIENT_ID = '1234567890.1700000000'
const SESSION_ID = '1700000123'

function setConsent(given: boolean, ids: string[] = []) {
  const { isConsentGiven, cookiesEnabledIds } = useCookieControl()
  isConsentGiven.value = given
  cookiesEnabledIds.value = ids
}

function stubGtagGet(values: Partial<Record<'client_id' | 'session_id', unknown>>) {
  gtagMock.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
    if (cmd === 'get' && target === GA_ID && typeof cb === 'function' && (field === 'client_id' || field === 'session_id')) {
      cb(values[field])
    }
  })
}

describe('useGA4.getClientContext', () => {
  beforeEach(() => {
    setTenant({ gaTrackingId: GA_ID })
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
    expect(gtagMock).toHaveBeenCalledWith('get', GA_ID, 'client_id', expect.any(Function))
    expect(gtagMock).toHaveBeenCalledWith('get', GA_ID, 'session_id', expect.any(Function))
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
    expect(gtagMock).not.toHaveBeenCalled()
  })

  it('returns undefined without calling gtag when isConsentGiven is false', async () => {
    setConsent(false, ['n', 'analytics_storage'])

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
    expect(gtagMock).not.toHaveBeenCalled()
  })

  it.each([
    { gaTrackingId: '', googleAdsConversionId: '' },
    { gaTrackingId: 'G-XXXXXXXXXX', googleAdsConversionId: '' },
    { gaTrackingId: '', googleAdsConversionId: 'AW-18429554292' },
  ])('returns undefined without calling gtag when store has no GA4 id (%j)', async (tenant) => {
    setTenant(tenant)

    const context = await useGA4().getClientContext()

    expect(context).toBeUndefined()
    expect(gtagMock).not.toHaveBeenCalled()
  })

  it('times out after GA4_GET_TIMEOUT_MS when gtag is blocked and never invokes the callback', async () => {
    vi.useFakeTimers()
    gtagMock.mockImplementation(() => {})

    const promise = useGA4().getClientContext()
    await vi.advanceTimersByTimeAsync(GA4_GET_TIMEOUT_MS)

    await expect(promise).resolves.toBeUndefined()
  })

  it('still returns clientId when session_id times out', async () => {
    vi.useFakeTimers()
    gtagMock.mockImplementation((cmd: unknown, target: unknown, field: unknown, cb: unknown) => {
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
