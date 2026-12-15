import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import attributionPlugin from '~/plugins/attribution.client'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

/**
 * The landing page's traffic source is stored for the order it may lead
 * to, so only a store that can take an order stores it: elsewhere it sat
 * in every visitor's sessionStorage with nothing to read it. The cart is
 * the store's `cart` preference, read from the tenant state the plugin
 * runs with (the tenant store is filled only after the plugins).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => null) }))
mockNuxtImport('useBuilderSurface', () => surface)

const run = () => (attributionPlugin as unknown as () => void)()
const stored = () => window.sessionStorage.getItem('order-attribution')
const storedClickId = () => window.localStorage.getItem('google-ads-click-id')

function setAdConsent(on: boolean) {
  const { isConsentGiven, cookiesEnabledIds } = useCookieControl()
  isConsentGiven.value = on
  cookiesEnabledIds.value = on ? ['n', 'ad_storage', 'ad_user_data', 'ad_personalization'] : ['n']
}

function storeWithCart(cart: boolean) {
  const config = validTenantConfig('test.local')
  useTenant().value = { ...config, features: { ...config.features, cart } }
}

describe('attribution plugin', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.localStorage.clear()
    setAdConsent(false)
    window.history.replaceState(null, '', '/products?utm_source=newsletter')
  })

  it('records the landing on a store with the cart on', () => {
    storeWithCart(true)

    run()

    expect(JSON.parse(stored()!)).toMatchObject({ utmSource: 'newsletter', landingPath: '/products' })
  })

  it('stores nothing on a store with the cart off', () => {
    storeWithCart(false)

    run()

    expect(stored()).toBeNull()
  })

  it.each(['editor', 'canvas'] as const)('records no landing on the page builder\x27s %s, which is no shopper\x27s visit', (builderSurface) => {
    storeWithCart(true)
    surface.mockReturnValueOnce(builderSurface)

    run()

    expect(stored()).toBeNull()
  })

  it('asks the settings endpoint for nothing', () => {
    storeWithCart(true)

    run()

    expect(api.callsTo('/api/settings/public')).toEqual([])
  })

  it('stores the Google Ads click id on landing only with ad consent and removes it on withdrawal', async () => {
    storeWithCart(true)
    window.history.replaceState(null, '', '/products?gclid=Cj0KCQjw_test123')

    // No consent yet: nothing stored in localStorage.
    run()
    expect(storedClickId()).toBeNull()

    // Visitor accepts ad cookies on the landing page: click id is stored.
    setAdConsent(true)
    await flushPromises()
    expect(JSON.parse(storedClickId()!)).toMatchObject({ kind: 'gclid', value: 'Cj0KCQjw_test123' })

    // Visitor withdraws ad consent: click id is immediately removed.
    setAdConsent(false)
    await flushPromises()
    expect(storedClickId()).toBeNull()
  })

  it('keeps a stored click on a private address while ad consent stands', async () => {
    storeWithCart(true)
    setAdConsent(true)
    const click = { kind: 'gclid', value: 'Cj0KCQjw_kept', at: Date.now() }
    window.localStorage.setItem('google-ads-click-id', JSON.stringify(click))
    window.history.replaceState(null, '', '/checkout/success/order-uuid?gclid=Cj0KCQjw_private')

    run()
    await flushPromises()

    // Kept, and the private address's own click is not captured.
    expect(JSON.parse(storedClickId()!)).toEqual(click)
  })

  it('captures the landing once per grant, never again over a newer click', async () => {
    storeWithCart(true)
    window.history.replaceState(null, '', '/products?gclid=Cj0KCQjw_landing')
    setAdConsent(true)
    run()
    await flushPromises()
    const newer = { kind: 'gclid', value: 'Cj0KCQjw_newer', at: Date.now() }
    window.localStorage.setItem('google-ads-click-id', JSON.stringify(newer))

    // Through a private address and out again: the landing is not captured
    // a second time over the newer click.
    const router = useRouter()
    const secret = '/?next=%2Fcart%2Frecover%2Fabc'
    window.history.replaceState(null, '', secret)
    await router.push(secret)
    await flushPromises()
    window.history.replaceState(null, '', '/')
    await router.push('/')
    await flushPromises()

    expect(JSON.parse(storedClickId()!)).toEqual(newer)
  })

  it('drops a click past its 90 days on any visit with ad consent', async () => {
    storeWithCart(true)
    setAdConsent(true)
    window.localStorage.setItem('google-ads-click-id', JSON.stringify({
      kind: 'gclid',
      value: 'Cj0KCQjw_expired',
      at: Date.now() - GOOGLE_ADS_CLICK_ID_TTL_MS - 1000,
    }))

    run()
    await flushPromises()

    expect(storedClickId()).toBeNull()
  })

  it('does not store a Google Ads click id on a store with the cart off', () => {
    storeWithCart(false)
    setAdConsent(true)
    window.history.replaceState(null, '', '/products?gclid=Cj0KCQjw_test123')

    run()

    expect(storedClickId()).toBeNull()
  })
})
