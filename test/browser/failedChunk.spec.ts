import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DESIGNS, sectionPath } from './store'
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
const SECTION: Record<Design, string> = {
  default: 'components/PageSection/MediaText.vue',
  webside: 'components/PageSection/MediaText.vue',
  ekfyseosfyteias: 'components/PageSection/variants/ekfyseosfyteias/MediaText.vue',
}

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

/**
 * The page of a visitor whose connection drops `script` every time, once the
 * app has loaded it again and is done trying: it runs, or it has reported that
 * it could not start (`StartupFailedError`).
 */
async function openWithout(visitor: BrowserContext, url: string, script: string): Promise<Page> {
  const page = await visitor.newPage()
  let loads = 0
  let dropped = false
  let gaveUp = false
  page.on('domcontentloaded', () => {
    loads++
    dropped = gaveUp = false
  })
  page.on('request', (request) => {
    gaveUp ||= request.url().endsWith('/api/_evlog/ingest') && request.postData()!.includes('StartupFailedError')
  })
  await page.route(`**${script}`, (route) => {
    dropped = true
    return route.abort()
  })
  await page.goto(url)
  await vi.waitFor(async () => {
    expect({ loads, dropped, done: gaveUp || await hydrated(page) }).toEqual({ loads: 2, dropped: true, done: true })
  }, { timeout: 10_000 })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return page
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
      const page = await openWithout(visitor, url, script)
      expect(await seen(page), script).toEqual(drawn)
      await page.close()
    }
    await visitor.close()
  })

  it('keeps a section whose script fails', async () => {
    const drawn = await serverPage(design, SECTION_PATH)
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const page = await openWithout(visitor, storefront.url(design, SECTION_PATH), chunkOf(SECTION[design]))
    expect(await started(page)).toBe(true)
    expect(await seen(page)).toEqual(drawn)
    await visitor.close()
  })
})
