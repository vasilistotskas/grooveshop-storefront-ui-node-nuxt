/**
 * Browser+server events (InitiateCheckout, Purchase) are posted twice —
 * by this pixel and by Django's Conversions API — and Meta collapses the
 * pair only when both carry the same `eventID`. So an id the caller
 * passes must reach `fbq` untouched and come back to the caller, and a
 * browser-only event must still get an id of its own.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { setConsent } from '~~/test/helpers/consent'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
const { mockLog } = vi.hoisted(() => ({
  mockLog: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))
mockNuxtImport('log', () => mockLog)

const { fbq, scriptMetaPixel } = vi.hoisted(() => {
  const fbq = vi.fn()
  return { fbq, scriptMetaPixel: vi.fn(() => ({ proxy: { fbq } })) }
})
mockNuxtImport('useScriptMetaPixel', () => scriptMetaPixel)

describe('useMetaPixel', () => {
  beforeEach(() => {
    setTenant({ metaPixelId: 'PIXEL_1' })
  })

  it('sends the caller\'s event id to the pixel and hands the same id back', () => {
    const { trackPurchase } = useMetaPixel()

    const returned = trackPurchase({ value: 10, currency: 'EUR' }, { eventID: 'order-evt-1' })

    expect(returned).toBe('order-evt-1')
    expect(fbq).toHaveBeenCalledWith('track', 'Purchase', { value: 10, currency: 'EUR' }, { eventID: 'order-evt-1' })
  })

  it('mints 32 hex characters for an event the caller did not give an id, without randomUUID', () => {
    // A page served over plain HTTP has no `randomUUID`.
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => bytes.map((_, index) => index),
    })
    const { trackAddToCart } = useMetaPixel()

    const returned = trackAddToCart({ contentIds: ['7'] })

    expect(returned).toBe('000102030405060708090a0b0c0d0e0f')
    expect(fbq).toHaveBeenCalledWith('track', 'AddToCart', { content_ids: ['7'] }, { eventID: returned })
  })

  it('sends a read blog post as the custom event BlogRead', () => {
    const { trackBlogRead } = useMetaPixel()

    const returned = trackBlogRead({ contentName: 'Οδηγός άνοιξης', contentCategory: 'Οδηγοί', contentIds: ['7'] })

    expect(fbq.mock.calls).toEqual([[
      'trackCustom',
      'BlogRead',
      { content_name: 'Οδηγός άνοιξης', content_category: 'Οδηγοί', content_ids: ['7'] },
      { eventID: returned },
    ]])
  })

  it('does nothing and returns no id when the store has no pixel', () => {
    setTenant({ metaPixelId: '' })
    const { isProvisioned, trackPurchase } = useMetaPixel()

    expect(isProvisioned).toBe(false)
    expect(trackPurchase({ value: 10 }, { eventID: 'order-evt-1' })).toBeUndefined()
    expect(scriptMetaPixel).not.toHaveBeenCalled()
    expect(fbq).not.toHaveBeenCalled()
  })

  it('registers the store\'s own pixel behind a manual trigger so only consent can load it', () => {
    useMetaPixel()

    expect(scriptMetaPixel).toHaveBeenCalledWith({
      id: 'PIXEL_1',
      scriptOptions: { trigger: 'manual', bundle: false },
    })
  })
})

/**
 * The server copy of an event (Meta's Conversions API) carries the pixel's
 * own event id, and is sent only when the pixel itself may send: a pixel and
 * advertising consent. A product view has no request of its own to ride, so
 * the composable makes it.
 */
describe('useMetaPixel server copy', () => {
  const VIEW = '/api/meta-capi/view-content'
  /** Each test views its own product: a view still waiting for consent outlives its test. */
  const sentFor = (productId: number) => api.callsTo(VIEW)
    .filter(call => (call.options.body as { productId: number }).productId === productId)
  const view = (productId: number) => useMetaPixel().trackViewContent({ contentIds: [String(productId)] }, productId)

  beforeEach(() => {
    setTenant({ metaPixelId: 'PIXEL_1' })
    setConsent(true, ['ad_storage'])
  })

  it('sends a product view to the server under the id the pixel used', async () => {
    const eventID = view(1)
    await flushPromises()

    expect(fbq).toHaveBeenCalledExactlyOnceWith('track', 'ViewContent', { content_ids: ['1'] }, { eventID })
    expect(sentFor(1).map(call => call.options)).toEqual([{
      method: 'POST',
      body: { productId: 1 },
      headers: { 'X-Meta-Event-Id': eventID },
      keepalive: true,
    }])
  })

  it.each([
    ['before the banner is answered', 2, () => setConsent(undefined)],
    ['with advertising refused', 3, () => setConsent(true, ['analytics_storage'])],
  ])('makes no request %s', async (_case, productId, answer) => {
    answer()

    view(productId)
    await flushPromises()

    expect(sentFor(productId)).toEqual([])
  })

  it('sends the view once when advertising is allowed afterwards, with the id the pixel queued', async () => {
    // The server judges consent by the cookies the request carries.
    let cookiesAtSend = ''
    api.routes({ [VIEW]: () => {
      cookiesAtSend = document.cookie
      return null
    } })
    setConsent(undefined)
    const eventID = view(4)
    await flushPromises()

    setConsent(true, ['ad_storage'])
    await vi.waitFor(() => expect(sentFor(4)).toHaveLength(1))
    expect(sentFor(4)[0]?.options.headers).toEqual({ 'X-Meta-Event-Id': eventID })
    expect(cookiesAtSend).toContain('ad_storage')

    setConsent(undefined)
    await flushPromises()
    setConsent(true, ['ad_storage'])
    await flushPromises()
    expect(sentFor(4)).toHaveLength(1)
  })

  it('makes no request on a store without a pixel', async () => {
    setTenant({ metaPixelId: '' })

    expect(view(5)).toBeUndefined()
    await flushPromises()

    expect(sentFor(5)).toEqual([])
  })

  it('logs a failed request once and leaves the page alone', async () => {
    api.routes({ [VIEW]: failWith(429) })

    const eventID = view(6)
    await flushPromises()

    expect(eventID).toMatch(/^[0-9a-f]{32}$/)
    expect(mockLog.warn).toHaveBeenCalledExactlyOnceWith({ action: 'meta:viewContent', error: expect.anything() })
    expect(mockLog.error).not.toHaveBeenCalled()
  })

  it.each([
    ['with a pixel and ad consent', 'PIXEL_1', ['ad_storage'], 'ab'.repeat(16)],
    ['without ad consent', 'PIXEL_1', ['analytics_storage'], undefined],
    ['without a pixel', '', ['ad_storage'], undefined],
  ])('names an event id for the server %s', (_case, metaPixelId, consent, expected) => {
    setTenant({ metaPixelId })
    setConsent(true, consent)
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.fill(0xAB) })

    expect(useMetaPixel().serverEventId()).toBe(expected)
  })
})
