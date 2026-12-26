import { existsSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sendJson } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, designOf, faults, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The server caches of the production build (storefront #914):
 *
 * 1. `@nuxtjs/i18n` caches its server message trees (`cacheLifetime` on) and
 *    deep-freezes them. Concurrent SSR across all three stores in both
 *    languages — two stores with distinct global text overrides and one with
 *    none — must each render their own words with zero server errors, never
 *    mutating or leaking the shared cached trees, and `/_i18n/.../messages.json`
 *    must carry the configured HTTP cache lifetime.
 * 2. `@nuxt/icon` externalizes its `@iconify-json/*` files out of the Nitro
 *    bundle (`serverBundle.externalizeIconsJson: true`), and the icon API
 *    must still serve icons from those JSON files under the production Node
 *    runtime.
 */
const OVERRIDES: Record<Design, { el: string, en: string } | null> = {
  default: { el: 'Μετάβαση (default EL)', en: 'Skip to content (default EN)' },
  webside: { el: 'Μετάβαση (webside EL)', en: 'Skip to content (webside EN)' },
  ekfyseosfyteias: null,
}

const DEFAULTS = {
  el: 'Μετάβαση στο κύριο περιεχόμενο',
  en: 'Skip to main content',
} as const

const expectedSkipText = (design: Design, locale: 'el' | 'en') =>
  OVERRIDES[design]?.[locale] ?? DEFAULTS[locale]

const ALL_OVERRIDE_TEXTS = Object.values(OVERRIDES)
  .filter((entry): entry is { el: string, en: string } => entry !== null)
  .flatMap(entry => [entry.el, entry.en])

let storefront: Storefront

beforeAll(async () => {
  faults.clear()
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (url.pathname.replace('/api/v1', '') === '/texts/overrides') {
        const design = designOf(String(req.headers['x-forwarded-host']))
        const locale = url.searchParams.get('language') === 'en' ? 'en' : 'el'
        const text = design ? OVERRIDES[design]?.[locale] : undefined
        return sendJson(res, text ? { global: { 'a11y.skip_to_content': text } } : {})
      }
      browserStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

describe('i18n server cache and externalized icon JSON on the production build', () => {
  it('renders concurrent multi-store, multi-language SSR pages without corrupting or leaking cached messages', async () => {
    const cases = DESIGNS.flatMap(design => ([
      { design, locale: 'el' as const, path: '/account/login' },
      { design, locale: 'en' as const, path: '/en/account/login' },
    ]))

    // Two concurrent waves on an uncached dynamic route: wave 1 populates the
    // i18n server cache, wave 2 reads the frozen cached trees side by side.
    for (let wave = 0; wave < 2; wave++) {
      const results = await Promise.all(
        cases.map(async c => ({ ...c, response: await storefront.request(c.design, c.path) })),
      )
      for (const { design, locale, response } of results) {
        expect(response.statusCode, `wave ${wave + 1} ${design} ${locale}`).toBe(200)
        const expected = expectedSkipText(design, locale)
        expect(response.body, `wave ${wave + 1} ${design} ${locale}`).toContain(expected)
        expect(response.body, `wave ${wave + 1} ${design} ${locale} raw key`).not.toContain('>a11y.skip_to_content<')
        for (const other of ALL_OVERRIDE_TEXTS.filter(text => text !== expected)) {
          expect(response.body, `wave ${wave + 1} ${design} ${locale} leaked "${other}"`).not.toContain(other)
        }
      }
    }

    // Concurrent SWR pages across all three stores and both languages.
    const pageCases = DESIGNS.flatMap(design => ([
      { design, locale: 'el' as const, path: sectionPath('hero_banner') },
      { design, locale: 'en' as const, path: `/en${sectionPath('hero_banner')}` },
    ]))
    const pageResults = await Promise.all(
      pageCases.map(async c => ({ ...c, response: await storefront.request(c.design, c.path) })),
    )
    for (const { design, locale, response } of pageResults) {
      expect(response.statusCode, `page ${design} ${locale}`).toBe(200)
      expect(response.body, `page ${design} ${locale}`).toContain(expectedSkipText(design, locale))
    }

    expect([...faults]).toEqual([])
  })

  it('caches /_i18n/<hash>/<locale>/messages.json with httpCacheDuration when the browser fetches full messages', async () => {
    const context = await storefront.browser.newContext({ locale: 'el-GR' })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)

    const messagesResponses: Array<{ url: string, status: number, cacheControl: string }> = []
    page.on('response', (res) => {
      if (res.url().includes('/_i18n/') && res.url().endsWith('/messages.json')) {
        messagesResponses.push({
          url: res.url(),
          status: res.status(),
          cacheControl: res.headers()['cache-control'] ?? '',
        })
      }
    })

    await page.goto(storefront.url('default', sectionPath('hero_banner')))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    // Client-side navigation triggers `i18n:plugin:preload`'s beforeResolve
    // loader to fetch the full locale bundle from `/_i18n/<hash>/el/messages.json`.
    await page.evaluate(target => void window.useNuxtApp!().$router.push(target), sectionPath('faq'))
    await page.waitForFunction(target => window.location.pathname === target, sectionPath('faq'))

    expect(messagesResponses.length).toBeGreaterThanOrEqual(1)
    for (const entry of messagesResponses) {
      expect(entry.status, entry.url).toBe(200)
      expect(entry.cacheControl, entry.url).toContain('max-age=86400')
    }

    await context.close()
  })

  it('externalizes @iconify-json collections out of the Nitro bundle and serves them from /api/_nuxt_icon', async () => {
    expect(existsSync('.output/server/node_modules/@iconify-json/lucide/icons.json')).toBe(true)
    expect(existsSync('.output/server/node_modules/@iconify-json/circle-flags/icons.json')).toBe(true)

    const [flag, cake] = await Promise.all([
      storefront.request('default', '/api/_nuxt_icon/circle-flags.json?icons=de', { accept: 'application/json' }),
      storefront.request('default', '/api/_nuxt_icon/lucide.json?icons=cake', { accept: 'application/json' }),
    ])

    expect(flag.statusCode).toBe(200)
    expect(JSON.parse(flag.body)).toMatchObject({ prefix: 'circle-flags', icons: { de: { body: expect.any(String) } } })
    expect(cake.statusCode).toBe(200)
    expect(JSON.parse(cake.body)).toMatchObject({ prefix: 'lucide', icons: { cake: { body: expect.any(String) } } })
    expect([...faults]).toEqual([])
  })
})
