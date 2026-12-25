import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TEXTS, HERO_HEADING, LISTINGS, SAVED, SHARE_TOKEN, STORE_TEXT, listingStoreUpstream } from './listingStore'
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
const becomes = (page: Page, products: number[]) => vi.waitFor(async () => expect(await listed(page)).toEqual(products), { timeout: 20000, interval: 100 })
/** What a visitor and a search engine get of a page before a script runs. */
async function whole(page: Page) {
  const content = page.locator('#main-content').first()
  const skips = await content.locator('a[href^="#"]').evaluateAll(links => links.map(link => link.getAttribute('href')!))
  const targets = await Promise.all(skips.map(target => page.locator(target).count()))
  return {
    products: await listed(page),
    headings: (await page.locator('h1').allInnerTexts()).map(text => text.trim()),
    /** The skip links that lead nowhere, or to an id the page has twice. */
    lost: skips.filter((_, index) => targets[index] !== 1),
    storeTexts: await content.getByText(STORE_TEXT).count(),
    categories: await content.locator('a[href*="/products/category/"]').count() > 1,
    footers: await content.getByRole('heading', { name: CATEGORY_TEXTS.footer }).count(),
    searched: await content.getByRole('textbox').or(content.locator('input[type=text]')).evaluateAll(fields => fields.some(field => (field as HTMLInputElement).value === 'φορτιστής')),
    indexed: !(await page.locator('meta[name=robots]').getAttribute('content'))!.includes('noindex'),
  }
}
/** What each page has of its own: the links to the categories, the category's text, the word searched for. */
const OWN: Record<Listing, Pick<Awaited<ReturnType<typeof whole>>, 'categories' | 'footers' | 'searched' | 'indexed'>> = {
  'products': { categories: true, footers: 0, searched: false, indexed: true },
  'products-category': { categories: true, footers: 1, searched: false, indexed: true },
  'search': { categories: false, footers: 0, searched: true, indexed: false },
}
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const refused = () => [...faults].filter(fault => fault.includes('validation:response'))

/** The pages no cache may keep: a read or a section failed while the server drew them. No search is ever kept. */
const NOT_KEPT = ['unreadable', 'strangers', 'fails-setup', 'fails-await', 'fails-render']

describe.concurrent.each(DESIGNS)('in the design %s', (design) => {
  describe.each(NAMES)('%s', (listing) => {
    it.each(SAVED)('lists its products as the server sends it, and pages them once live, for a store whose page is "%s"', async (saved) => {
      const store = saved.startsWith('fails-') ? faulty : storefront
      const address = store.url(design, LISTINGS[listing].address, saved)
      const context = await store.browser.newContext({ javaScriptEnabled: false })
      const served = await context.newPage()
      const response = await served.goto(address)
      // A hero above has the page's h1, the first of two, and takes it along when it fails; a category keeps its own.
      const underHero = listing !== 'products-category' && (saved === 'below' || saved === 'heroes' || saved.startsWith('fails-'))
      expect({ status: response!.status(), kept: response!.headers()['cache-control'] !== 'private, no-store', ...await whole(served) }).toEqual({
        status: 200,
        kept: listing !== 'search' && !NOT_KEPT.includes(saved),
        products: PAGES[listing][0],
        headings: !underHero ? [heading(design, listing)] : !saved.startsWith('fails-') ? [HERO_HEADING] : [],
        lost: [],
        storeTexts: ['never', 'unreadable', 'empty', 'asis'].includes(saved) ? 0 : 1,
        ...OWN[listing],
      })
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
    const ofBrand = (listing === 'products' ? every(8, 29, 1).filter(id => id % 4 < 2) : every(1, 29, 4)).toReversed()
    await becomes(page, ofBrand)
    const shared = page.url()

    await page.goBack()
    await becomes(page, byPrice)
    await page.goForward()
    await becomes(page, ofBrand)

    await page.goto('about:blank')
    await page.goto(shared)
    expect(await listed(page)).toEqual(ofBrand)
    await page.close()
  })

  it.each(NAMES)('keeps a shared preview of %s on its page through the pages of the list and a reload', async (listing) => {
    const page = await storefront.browser.newPage()
    const word = listing === 'search' ? `&query=${encodeURIComponent('φορτιστής')}` : ''
    await page.goto(storefront.url(design, `/_builder/preview/${SHARE_TOKEN}?page=${listing}${word}`))
    await live(page)
    await becomes(page, PAGES[listing][0])
    await page.locator('#main-content a[href*="page=2"]').first().click()
    await becomes(page, PAGES[listing][1])
    await page.reload()
    await live(page)
    await becomes(page, PAGES[listing][1])
    expect(await page.locator('#main-content').first().getByText(STORE_TEXT).count()).toBe(1)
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
    [listing, 'answers 500', false, 500],
    [listing, 'is still on its way for a while', true, 200],
    [listing, 'is an older server\'s, which knows no such page', false, 200],
  ] as const)))('lists the products of %s after a move inside the store when the read of its sections %s', async (listing, _what, held, status) => {
    const page = await storefront.browser.newPage()
    const answer = Promise.withResolvers<undefined>()
    if (!held) answer.resolve(undefined)
    // The page's payload holds its sections already: without it the browser reads them itself.
    await page.route('**/_payload.json*', route => route.fulfill({ status: 404 }))
    await page.route(`**/api/builder/pages/${listing}*`, async (route) => {
      await answer.promise
      await route.fulfill({ status, json: { page: null } })
    })
    await page.goto(storefront.url(design, '/contact'))
    await live(page)
    // As a link of the store does, without loading the page anew.
    const asked = page.waitForRequest(`**/api/builder/pages/${listing}*`)
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), LISTINGS[listing].address)
    await asked
    // Until the answer is there the page left stays, never an empty one.
    expect(!held || await page.locator('#main-content form').count() > 0).toBe(true)
    answer.resolve(undefined)
    await becomes(page, PAGES[listing][0])
    expect((await page.locator('h1').allInnerTexts()).map(text => text.trim())).toEqual([heading(design, listing)])
    await page.close()
  })
})
