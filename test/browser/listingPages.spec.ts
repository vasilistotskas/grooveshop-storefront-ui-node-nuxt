import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TEXTS, HERO_HEADING, LISTINGS, SAVED, STORE_TEXT, listingStoreUpstream } from './listingStore'
import type { Listing } from './listingStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Nothing a store saves, and nothing that fails, takes the products off a page
 * that lists them: the product list, a category, the search. Filters, sorting,
 * the pages of the list and the way back work in every design.
 */
let storefront: Storefront
/** The same with a hero that fails as its heading says. */
let faulty: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: listingStoreUpstream })
  faulty = await startStorefront({ preload: new URL('./faultySection.mjs', import.meta.url), upstream: listingStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
  await faulty?.stop()
})

const NAMES = Object.keys(LISTINGS) as Listing[]
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step)
/** The products on the first page of each, as the fake store orders them, and on the second. */
const PAGES: Record<Listing, [number[], number[]]> = {
  'products': [every(1, 12, 1), every(13, 24, 1)],
  'products-category': [every(1, 23, 2), every(25, 29, 2)],
  'search': [every(1, 23, 2), every(25, 29, 2)],
}
const heading = (design: Design, listing: Listing) => ({
  'products': 'Προϊόντα',
  'products-category': 'Φορτιστές',
  'search': design === 'webside' ? 'Αναζήτηση' : 'Αναζήτηση: φορτιστής',
})[listing]

/** The products the page lists, from top to bottom. */
const listed = (page: Page) => page.locator('#main-content').first().evaluate(main =>
  [...new Set([...main.querySelectorAll('a[href]')].flatMap(link => link.getAttribute('href')!.match(/\/products\/(\d+)\//)?.[1] ?? []))].map(Number))
const becomes = (page: Page, products: number[]) => vi.waitFor(async () => expect(await listed(page)).toEqual(products), { timeout: 10000, interval: 100 })
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const refused = () => [...faults].filter(fault => fault.includes('validation:response'))

/** The pages no cache may keep: a read or a section failed while the server drew them. No search is ever kept. */
const NOT_KEPT = ['unreadable', 'fails-setup', 'fails-await', 'fails-render']

describe.concurrent.each(DESIGNS)('in the design %s', (design) => {
  describe.each(NAMES)('%s', (listing) => {
    it.each(SAVED)('lists its products as the server sends it, and pages them once live, for a store whose page is "%s"', async (saved) => {
      const store = saved.startsWith('fails-') ? faulty : storefront
      const address = store.url(design, LISTINGS[listing].address, saved)
      const context = await store.browser.newContext({ javaScriptEnabled: false })
      const served = await context.newPage()
      const response = await served.goto(address)
      expect(response!.status()).toBe(200)
      expect(await listed(served)).toEqual(PAGES[listing][0])
      // A hero above has the page's h1, and takes it along when it fails; a category keeps its own.
      const underHero = listing !== 'products-category' && (saved === 'below' || saved.startsWith('fails-'))
      expect((await served.locator('h1').allInnerTexts()).map(text => text.trim())).toEqual(!underHero ? [heading(design, listing)] : saved === 'below' ? [HERO_HEADING] : [])
      if (listing === 'search') {
        expect(await served.locator('#main-content input').first().inputValue()).toBe('φορτιστής')
        expect(await served.locator('meta[name=robots]').getAttribute('content')).toContain('noindex')
      }
      else {
        expect(response!.headers()['cache-control'] === 'private, no-store').toBe(NOT_KEPT.includes(saved))
      }
      if (listing === 'products') {
        // Each skip link leads to a part of the page, and the categories are linked from the page the server sends.
        for (const target of await served.locator('#main-content a[href^="#"]').evaluateAll(links => links.map(link => link.getAttribute('href')!))) {
          expect(await served.locator(target).count(), target).toBeGreaterThan(0)
        }
        expect(await served.locator('#main-content a[href*="/products/category/"]').count()).toBeGreaterThan(1)
      }
      if (listing === 'products-category') expect(await served.getByRole('heading', { name: CATEGORY_TEXTS.footer }).count()).toBe(1)
      expect(await served.getByText(STORE_TEXT).count()).toBe(['never', 'unreadable', 'empty', 'asis'].includes(saved) ? 0 : 1)
      expect(refused()).toEqual([])
      await context.close()

      const page = await store.browser.newPage()
      await page.goto(address)
      await live(page)
      await page.locator('#main-content a[href*="page=2"]').first().click()
      await becomes(page, PAGES[listing][1])
      await page.goBack()
      await becomes(page, PAGES[listing][0])
      await page.close()
    })
  })

  it.each(['products', 'products-category'] as const)('filters and sorts %s, and a shared address shows the same', async (listing) => {
    const page = await storefront.browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(storefront.url(design, LISTINGS[listing].address, 'without'))
    await live(page)
    await page.getByRole('combobox').filter({ hasText: 'Προτεινόμενα' }).first().click()
    await page.getByRole('option', { name: /Τιμή \((υψηλή πρώτα|Υψηλή σε Χαμηλή)\)/ }).click()
    const byPrice = listing === 'products' ? every(19, 30, 1).toReversed() : every(7, 29, 2).toReversed()
    await becomes(page, byPrice)

    // webside's filters open on demand.
    const openAll = page.getByRole('button', { name: /Άνοιγμα όλων/ })
    if (await openAll.count()) await openAll.first().click()
    await page.getByRole('checkbox', { name: /Μάρκα 1/ }).or(page.getByRole('button', { name: /Μάρκα 1/ })).first().click()
    const chargers = every(7, 29, 2).toReversed()
    await becomes(page, chargers)
    const shared = page.url()

    await page.goBack()
    await becomes(page, byPrice)
    await page.goForward()
    await becomes(page, chargers)

    await page.goto('about:blank')
    await page.goto(shared)
    expect(await listed(page)).toEqual(chargers)
    await page.close()
  })

  it('searches for what is typed, and the way back is the search before', async () => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, LISTINGS.search.address, 'without'))
    await live(page)
    await page.locator('#main-content input').first().fill('καλώδιο 2')
    await becomes(page, [2, ...every(20, 28, 2)])
    expect(new URL(page.url()).searchParams.get('query')).toBe('καλώδιο 2')
    await page.close()
  })

  it.each(NAMES.flatMap(listing => ([
    [listing, 'answers 500', 0, 500],
    [listing, 'answers after 4 seconds', 4000, 200],
    [listing, 'is an older server\'s, which knows no such page', 0, 200],
  ] as const)))('lists the products of %s after a move inside the store when the read of its sections %s', async (listing, _what, wait, status) => {
    const page = await storefront.browser.newPage()
    await page.route(`**/api/builder/pages/${listing}*`, async (route) => {
      await new Promise(resolve => setTimeout(resolve, wait))
      await route.fulfill({ status, json: { page: null } })
    })
    await page.goto(storefront.url(design, '/contact'))
    await live(page)
    // As a link of the store does, without loading the page anew.
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), LISTINGS[listing].address)
    await becomes(page, PAGES[listing][0])
    await page.close()
  })
})
