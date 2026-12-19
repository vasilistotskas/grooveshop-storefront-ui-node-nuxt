/**
 * An unpublished ContentPage is DATA, not a fault.
 *
 * Every tenant is seeded legal pages unpublished, and `useLegalPage`
 * probes for them on every render of /terms-of-use, /privacy-policy and
 * /cookies-policy so a merchant's own text can win when it exists. A
 * thrown 404 is never cached (a Django round-trip per SSR) and logs a
 * warning each time — for the normal case. So 404 comes back as an
 * absent page, and everything else still propagates so /info/[slug] can
 * tell a missing page apart from an outage.
 */
import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/content-pages/[slug].get'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { backend, cacheOptionsOf, callRoute, createTestEvent, jsonResponse, log } from '~~/test/helpers/nitro'

const route = '/api/content-pages/:slug'

const PAGE = makeContentPage({
  id: 2,
  slug: 'terms',
  translations: { el: { title: 'Όροι Χρήσης', body: '<p>Κείμενο</p>' } },
})

describe('GET /api/content-pages/[slug]', () => {
  it('wraps a published page in the response envelope, fetched on the request\'s store', async () => {
    backend.reply(PAGE)

    const response = await callRoute(handler, {
      route,
      url: '/api/content-pages/terms',
      headers: { 'x-forwarded-host': 'evil.example' },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ page: PAGE })
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/content-page/terms')
    // ContentPage rows are per-tenant; the tenant is the Host, never X-Forwarded-Host.
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('returns an absent page for an upstream 404, quietly', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    const response = await callRoute(handler, { route, url: '/api/content-pages/terms' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ page: null })
    expect(log.warn).not.toHaveBeenCalled()
    expect(log.error).not.toHaveBeenCalled()
  })

  it('still propagates a 5xx, so an outage is not served as a missing page', async () => {
    backend.reply(jsonResponse({ detail: 'boom' }, 503))

    const response = await callRoute(handler, { route, url: '/api/content-pages/terms' })

    expect(response.status).toBe(503)
  })

  it('propagates a network failure rather than masking it as absent', async () => {
    backend.reply(() => {
      throw new TypeError('fetch failed')
    })

    const response = await callRoute(handler, { route, url: '/api/content-pages/terms' })

    expect(response.status).toBe(500)
    expect(response.body).not.toHaveProperty('page')
  })

  it('propagates a schema mismatch instead of masking it as absent', async () => {
    backend.reply({ ...PAGE, slug: 42 })

    const response = await callRoute(handler, { route, url: '/api/content-pages/terms' })

    expect(response.status).toBe(422)
  })

  it('keys the cache by slug', async () => {
    const { getKey } = cacheOptionsOf(handler)
    const keyFor = (slug: string) => getKey!(createTestEvent({ context: { params: { slug } } }))

    expect(await keyFor('about-us')).not.toBe(await keyFor('faq'))
    expect((await keyFor('about-us')).startsWith('shop.test__el__content-page:about-us')).toBe(true)
  })

  // The checkout reads a legal text past the cache when its version may
  // have moved (`useCheckoutLegalTexts`); every other read stays cached.
  it('reads past the cache for `?fresh=1` only', async () => {
    const { shouldBypassCache } = cacheOptionsOf(handler)
    const bypasses = (url: string) => shouldBypassCache!(createTestEvent({ url, context: { params: { slug: 'terms' } } }))

    expect(await bypasses('/api/content-pages/terms?fresh=1')).toBe(true)
    expect(await bypasses('/api/content-pages/terms')).toBe(false)
    expect(await bypasses('/api/content-pages/terms?fresh=true')).toBe(false)
  })

  // Any visitor can add the flag: only the texts the checkout reads that
  // way skip the cache, so no other page becomes a Django round-trip.
  it.each(['about-us', 'cookies', 'returns'])('keeps `?fresh=1` cached for %s, no checkout legal text', async (slug) => {
    const { shouldBypassCache } = cacheOptionsOf(handler)

    expect(await shouldBypassCache!(createTestEvent({
      url: `/api/content-pages/${slug}?fresh=1`,
      context: { params: { slug } },
    }))).toBe(false)
  })
})
