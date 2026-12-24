import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DESIGNS, FAILURES, failurePath, faults } from './store'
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

/** A script in place of the hero's: a component whose setup is `setup`. */
const heroScript = (setup: string) => ({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` })

/** A button whose click fails, as Vue's own `h` makes it: the script cannot import the build's. */
const FAILING_BUTTON = `return () => ({
  __v_isVNode: true, type: 'button', props: { onClick() { throw new Error('a fault in a click') } }, children: 'Πάτησε',
  key: null, ref: null, shapeFlag: 9, patchFlag: 0, el: null, component: null, dirs: null, transition: null, dynamicChildren: null, appContext: null,
})`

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
    await vi.waitFor(() => expect([...faults].filter(line => line.includes('builder:section_failed') && line.includes(failurePath(failure)))).not.toEqual([]))
  })

  it('keeps the page when a section fails in the browser', async () => {
    const page = await healthy.browser.newPage()
    let loads = 0
    page.on('domcontentloaded', () => loads++)
    await page.route(`**${chunkOf(SECTION[design])}`, route => route.fulfill(heroScript('throw new Error("a fault in a section")')))
    await page.goto(healthy.url(design, failurePath('none')))
    await page.locator('#main-content').getByText('none').waitFor({ state: 'detached' })
    expect(await words(page)).toEqual(expect.arrayContaining(['Πριν', 'Μετά']))
    expect(loads).toBe(1)
    await page.close()
  })

  it('keeps a section when a click on it fails, and reports it', async () => {
    const page = await healthy.browser.newPage()
    const reports: string[] = []
    page.on('request', request => request.url().endsWith('/api/_evlog/ingest') && reports.push(request.postData()!))
    await page.route(`**${chunkOf(SECTION[design])}`, route => route.fulfill(heroScript(FAILING_BUTTON)))
    await page.goto(healthy.url(design, failurePath('none')))
    const button = page.locator('#main-content').getByRole('button', { name: 'Πάτησε' })
    await button.click()
    await vi.waitFor(() => expect(reports.join()).toContain('a fault in a click'), { timeout: 10_000 })
    expect(await words(page)).toEqual(expect.arrayContaining(['Πριν', 'Πάτησε', 'Μετά']))
    await page.close()
  })

  it('keeps the section the server drew when its script cannot be downloaded', async () => {
    const page = await healthy.browser.newPage()
    let loads = 0
    page.on('domcontentloaded', () => loads++)
    await page.route(`**${chunkOf(SECTION[design])}`, route => route.abort())
    await page.goto(healthy.url(design, failurePath('none')))
    // The app loads the page once more before it gives the script up.
    await vi.waitFor(() => expect(loads).toBe(2), { timeout: 10_000 })
    expect(await words(page)).toEqual(expect.arrayContaining(['Πριν', 'none', 'Μετά']))
    await page.close()
  })
})
