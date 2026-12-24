import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DESIGNS, FAILURES, failurePath } from './store'
import type { Design } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A section that fails takes only itself away (`PageSectionRenderer`): the
 * sections beside it, and whatever a shopper came to do on the page, stay.
 */
let storefront: Storefront
let healthy: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ preload: new URL('./faultySection.mjs', import.meta.url) })
  healthy = await startStorefront()
})

afterAll(async () => {
  await storefront?.stop()
  await healthy?.stop()
})

/** The hero: it hydrates with the page, where a section further down waits to be seen. */
const SECTION: Record<Design, string> = {
  default: 'components/PageSection/HeroBanner.vue',
  webside: 'components/PageSection/HeroBanner.vue',
  ekfyseosfyteias: 'components/PageSection/variants/ekfyseosfyteias/Hero.vue',
}

/** The page's words, once it has settled: a page that fails to start is loaded once more, then replaced by the error page. */
async function words(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  const text = await page.locator('#main-content').innerText()
  return text.split('\n').map(line => line.trim()).filter(Boolean)
}

describe.concurrent.each(DESIGNS)('%s', (design) => {
  it.each(FAILURES)('draws the page without a section that fails on the server (%s), and keeps it out of every cache', async (failure) => {
    const page = await storefront.browser.newPage()
    const response = await page.goto(storefront.url(design, failurePath(failure)))
    expect(response!.status()).toBe(200)
    expect(response!.headers()['cache-control']).toBe('private, no-store')
    expect(response!.headers()['cloudflare-cdn-cache-control']).toBeUndefined()
    expect(await words(page)).toEqual(expect.arrayContaining(['Πριν', 'Μετά']))
    await page.close()
  })

  it('keeps the page when a section fails in the browser', async () => {
    const page = await healthy.browser.newPage()
    let loads = 0
    page.on('domcontentloaded', () => loads++)
    await page.route(`**${chunkOf(SECTION[design])}`, route => route.fulfill({
      contentType: 'text/javascript',
      body: 'export default { setup() { throw new Error("a fault in a section") } }',
    }))
    await page.goto(healthy.url(design, failurePath('none')))
    await page.locator('#main-content').getByText('none').waitFor({ state: 'detached' })
    expect(await words(page)).toEqual(expect.arrayContaining(['Πριν', 'Μετά']))
    expect(loads).toBe(1)
    await page.close()
  })
})
