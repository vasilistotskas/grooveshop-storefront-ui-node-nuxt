import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DESIGNS, browserStoreUpstream, sectionPath, sendSavedPage } from './store'
import type { Design } from './store'
import { chunkOf, isComponentChunk, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A script that cannot be downloaded never costs the visitor the page the
 * server drew (storefront#609, #688, #621): the app loads the page once more
 * and, when the script fails again, leaves the server's page as it is, at the
 * address they opened.
 *
 * Every script the app starts from is tried, whichever modules the build put
 * in it: the i18n config, the page's shell and the route middleware (the blog
 * has a named one) are in the ones asked for before the first component's.
 */
const START_PATH = '/blog'

const SECTION_PATH = sectionPath('media_text')
const SECTION = 'components/PageSection/MediaText.vue'

let storefront: Storefront

beforeAll(async () => {
  // Two pages with a form, and a section of the store below it.
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const form = ({ 'contact': 'contact_form@1', 'sign-in': 'auth_form@1' } as Record<string, string>)[url.pathname.split('/builder/published/')[1] ?? '']
      if (!form) return browserStoreUpstream(req, res, url)
      sendSavedPage(res, url.pathname.split('/').at(-1)!, { form: { type: form, settings: {} }, media: { type: 'media_text@1', settings: { title: 'Το κατάστημά μας' } } })
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

/** What the visitor has in front of them. */
const seen = (page: Page) => page.evaluate(() => ({
  address: location.pathname,
  words: document.querySelector<HTMLElement>('#main-content')?.innerText,
  links: document.querySelectorAll('#main-content a[href]').length,
}))

const started = (page: Page) => page.evaluate(() => '__vue_app__' in document.querySelector('#__nuxt')!)
const hydrated = (page: Page) => page.evaluate(() => window.useNuxtApp?.().isHydrating === false)

/** The page as the server drew it, seen by a browser that runs no script. */
async function serverPage(design: Design, path: string) {
  const reader = await storefront.browser.newContext({ javaScriptEnabled: false })
  const page = await reader.newPage()
  await page.goto(storefront.url(design, path))
  const drawn = await seen(page)
  await reader.close()
  return drawn
}

/** How long a page asks for nothing before it counts as done. */
const QUIET_MS = 500

/** How a load ended: the app runs, or it kept out of the page it could not start on. */
type Ending = 'runs' | 'could not start' | `error page: ${string}`

/**
 * The page of a visitor whose connection drops `script` every time, and how it
 * ended once the app had loaded it again. The ending is the app's own word: its
 * state, or the `StartupFailedError` it reports. The page alone does not tell,
 * since the server's still shows while the error page downloads.
 */
async function openWithout(visitor: BrowserContext, url: string, script: string): Promise<{ page: Page, ending: Ending }> {
  const page = await visitor.newPage()
  let loads = 0
  let dropped = false
  let gaveUp = false
  let lastRequest = 0
  page.on('domcontentloaded', () => {
    loads++
    dropped = gaveUp = false
  })
  page.on('request', (request) => {
    lastRequest = Date.now()
    gaveUp ||= request.url().endsWith('/api/_evlog/ingest') && request.postData()!.includes('StartupFailedError')
  })
  await page.route(`**${script}`, (route) => {
    dropped = true
    return route.abort()
  })
  await page.goto(url)
  await vi.waitFor(async () => {
    expect({ loads, dropped }).toEqual({ loads: 2, dropped: true })
    expect(gaveUp || await hydrated(page)).toBe(true)
    // Nuxt sets the error some 50 ms after the app runs, and its page downloads
    // more. Playwright's `networkidle` never comes on a page that reloaded itself.
    expect(Date.now() - lastRequest).toBeGreaterThan(QUIET_MS)
  }, { timeout: 15_000 })
  if (gaveUp) return { page, ending: 'could not start' }
  const error = await page.evaluate(() => window.useNuxtApp!().payload.error?.message)
  return { page, ending: error === undefined ? 'runs' : `error page: ${error}` }
}

describe.concurrent.each(DESIGNS)('%s', (design) => {
  it('starts, and keeps its page without any one of the scripts it starts from', async () => {
    const url = storefront.url(design, START_PATH)
    const drawn = await serverPage(design, START_PATH)
    expect(drawn.links).toBeGreaterThan(0)

    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const page = await visitor.newPage()
    const scripts: string[] = []
    page.on('request', request => request.resourceType() === 'script' && scripts.push(new URL(request.url()).pathname))
    await page.goto(url)
    await vi.waitFor(async () => expect(await hydrated(page)).toBe(true), { timeout: 10_000 })
    expect(await started(page)).toBe(true)
    expect(await seen(page)).toEqual(drawn)
    await page.close()

    // The entry is asked for by the page itself: without it nothing runs.
    const startsFrom = scripts.slice(1, scripts.findIndex(isComponentChunk))
    expect(startsFrom.length).toBeGreaterThan(0)
    for (const script of startsFrom) {
      const { page, ending } = await openWithout(visitor, url, script)
      expect(['runs', 'could not start'], script).toContain(ending)
      expect(await seen(page), script).toEqual(drawn)
      await page.close()
    }
    await visitor.close()
  })

  it.each([
    ['is being typed in before it is live', true],
    ['is live and typed in', false],
  ])('keeps what was typed when the script of a section of the store is lost while the page %s', async (_, early) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const { promise: go, resolve: start } = Promise.withResolvers<true>()
    const { promise: lose, resolve: lost } = Promise.withResolvers<true>()
    await visitor.route('**/_nuxt/*.js', async (route) => {
      await go
      await route.fallback()
    })
    // The page's own section waits for its script; one below a private page comes once the page is live.
    const path = early ? '/contact' : '/account/login'
    await visitor.route(`**${chunkOf(SECTION)}`, async (route) => {
      await lose
      await route.abort()
    })
    const page = await visitor.newPage()
    let loads = 0
    page.on('domcontentloaded', () => loads++)
    await page.goto(storefront.url(design, path), { waitUntil: 'commit' })
    if (!early) {
      start(true)
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    }
    const field = page.locator('main form').first().locator('input[type=email]').first()
    await field.pressSequentially('shopper@example.com')
    const failed = page.waitForEvent('requestfailed', request => request.url().endsWith(chunkOf(SECTION)))
    const reported = page.waitForRequest(request => request.url().endsWith('/api/_evlog/ingest') && Boolean(request.postData()?.includes('chunk')))
    start(true)
    lost(true)
    await failed
    await reported
    await vi.waitFor(async () => expect(await hydrated(page)).toBe(true), { timeout: 10_000 })
    await page.evaluate(() => new Promise(resolve => requestIdleCallback(resolve)))
    expect([loads, await field.inputValue()]).toEqual([1, 'shopper@example.com'])
    await visitor.close()
  })

  it('keeps a section whose script fails', async () => {
    const drawn = await serverPage(design, SECTION_PATH)
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const { page, ending } = await openWithout(visitor, storefront.url(design, SECTION_PATH), chunkOf(SECTION))
    expect(ending).toBe('runs')
    expect(await seen(page)).toEqual(drawn)
    await visitor.close()
  })
})
