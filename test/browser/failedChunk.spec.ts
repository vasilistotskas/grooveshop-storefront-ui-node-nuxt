import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DESIGNS, sectionPath } from './store'
import type { Design } from './store'
import { chunkOf, isComponentChunk, keepNothing, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A script that cannot be downloaded never costs the visitor the page the
 * server drew (storefront#609, #688, #621): the app loads the page once more
 * and, when the script fails again, leaves the server's page as it is, at the
 * address they opened. A link whose page lost one opens that page all the same.
 *
 * Every script the app starts from is tried, whichever modules the build put
 * in it: the i18n config, the page's shell and the route middleware (the blog
 * has a named one) are in the ones asked for before the first component's.
 */
const START_PATH = '/blog'

const POST_PATH = '/blog/post/1/post-1'
const postBody = (design: Design) => `components/${design === 'default' ? '' : `variants/${design}/`}Storefront/BlogPost.vue`

const SECTION_PATH = sectionPath('media_text')
const SECTION = 'components/PageSection/MediaText.vue'

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront()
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

  it('keeps a section whose script fails', async () => {
    const drawn = await serverPage(design, SECTION_PATH)
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const { page, ending } = await openWithout(visitor, storefront.url(design, SECTION_PATH), chunkOf(SECTION))
    expect(ending).toBe('runs')
    expect(await seen(page)).toEqual(drawn)
    await visitor.close()
  })

  // A page's body is asked for once the address is that page's, a layout before. webside's sign-in stands in the layout every page comes with.
  it.each([
    ['its body', `${POST_PATH}#blog-post-comments`, postBody(design)],
    ...(design === 'webside' ? [] : [['its layout', '/account/login', 'layouts/auth-split.vue'] as const]),
  ] as const)('opens the page a link leads to each time the script of %s is lost, also in a browser that keeps nothing', async (_part, path, script) => {
    const drawn = await serverPage(design, path)
    for (const keeps of [true, false]) {
      const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
      if (!keeps) await keepNothing(visitor)
      // Nuxt asks for a link's scripts ahead of the press, but not on a connection that saves data.
      await visitor.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
      const page = await visitor.newPage()
      const opened: string[] = []
      page.on('request', request => request.isNavigationRequest() && opened.push(new URL(request.url()).pathname))
      let lost = 0
      await page.route(`**${chunkOf(script)}`, (route) => {
        if (opened.at(-1) !== START_PATH) return route.fallback()
        lost++
        return route.abort()
      })
      for (const time of [1, 2]) {
        await page.goto(storefront.url(design, START_PATH))
        await vi.waitFor(async () => expect(await hydrated(page)).toBe(true), { timeout: 10_000 })
        expect(lost).toBe(time - 1)
        // What a link inside the store does when it is pressed: not every design has one to each of these pages.
        await page.evaluate(to => void window.useNuxtApp!().$router.push(to), path)
        await vi.waitFor(() => expect(opened).toHaveLength(time * 2), { timeout: 10_000 })
        await vi.waitFor(async () => expect(await hydrated(page)).toBe(true), { timeout: 10_000 })
        expect([lost, await seen(page)]).toEqual([time, drawn])
      }
      expect(opened).toEqual([START_PATH, drawn.address, START_PATH, drawn.address])
      await visitor.close()
    }
  })
})
