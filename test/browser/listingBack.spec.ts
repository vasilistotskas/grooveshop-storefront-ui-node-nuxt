import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeBlogPost } from '../fixtures/blog'
import { makeAttribute, makeAttributeValue, makeBrand, makeCategory, makeProductSearchHit, makeProductSearchResponse } from '../fixtures/productFilters'
import { sendJson } from '../helpers/e2e'
import { atRest } from './atRest'
import { DESIGNS, browserStoreUpstream, faults } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What a list shows belongs to its address (#857). A visitor opens page 2 and
 * goes back while its answer is still on the way: page 2 never shows under
 * page 1's address, in any design.
 */
const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }
const TOTAL = 60
const from = (first: number, count: number) => Array.from({ length: count }, (_, index) => first + index)
const listOf = <T>(results: T[], { page = 1, size = 100, count = results.length } = {}) =>
  ({ count, links: { next: null, previous: null }, totalPages: Math.ceil(count / size), pageSize: size, pageTotalResults: results.length, page, results })

/** Names of two lines and reviews on every other card, so a grid's height is not the skeletons' own. */
const hit = (id: number) => makeProductSearchHit({
  id,
  ...PICTURE,
  name: `Φορτιστής GaN 65W με δύο θύρες USB-C και καλώδιο ${id}`,
  brandName: 'Volt',
  ...(id % 2 === 0 && { reviewAverage: 9, reviewCount: 4 }),
})
function searchProducts(query: URLSearchParams) {
  const [offset, limit] = [Number(query.get('offset')), Number(query.get('limit'))]
  return makeProductSearchResponse({
    offset,
    limit,
    estimatedTotalHits: TOTAL,
    results: from(offset + 1, limit).map(hit),
    facetDistribution: { category: { 1: TOTAL }, brand: { 1: TOTAL }, attributeValues: { 1: TOTAL } },
    facetStats: { effectivePrice: { min: 10, max: 300 }, likesCount: { min: 0, max: 10 }, viewCount: { min: 0, max: 100 } },
  })
}
function posts(query: URLSearchParams) {
  const [page, size] = [Number(query.get('page') ?? 1), Number(query.get('page_size') ?? 12)]
  return listOf(from((page - 1) * size + 1, size).map(id => makeBlogPost({ id, ...PICTURE })), { page, size, count: TOTAL })
}

const ANSWERS: Record<string, (query: URLSearchParams) => unknown> = {
  '/search/product': searchProducts,
  '/product/category/1': () => ({
    ...makeCategory({ id: 1, slug: 'chargers' }),
    children: [],
    translations: { el: { name: 'Φορτιστές', description: '', footerText: '', seoTitle: '', seoDescription: '', seoKeywords: '' } },
  }),
  '/product/brand/all': () => [makeBrand({ id: 1 })],
  '/product/attribute': () => listOf([makeAttribute({ id: 1 })]),
  '/product/attribute/value': () => listOf([makeAttributeValue({ id: 1, attribute: 1 })]),
  '/blog/post': posts,
  '/blog/tag': () => listOf([]),
}
function upstream(req: IncomingMessage, res: ServerResponse, url: URL) {
  const answer = ANSWERS[url.pathname.replace('/api/v1', '')]
  if (!answer) return browserStoreUpstream(req, res, url)
  sendJson(res, answer(url.searchParams))
}

/** Each list: its address, the read of a page, what tells page 2's, and the links of its items. */
const LISTS = {
  products: { address: '/products', read: /\/api\/products\/search/, second: /[?&]offset=12\b/, item: '/products/(\\d+)/' },
  category: { address: '/products/category/1/chargers', read: /\/api\/products\/search/, second: /[?&]offset=12\b/, item: '/products/(\\d+)/' },
  blog: { address: '/blog', read: /\/api\/blog\/posts\?/, second: /[?&]page=2\b/, item: '/blog/post/(\\d+)/' },
} as const

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** A tab of a new visitor; whatever goes wrong in it fails the run. Saves data, so no page fetches the pages it links to. */
async function openTab(width = 1440): Promise<Page> {
  const visitor = await storefront.browser.newContext({ viewport: { width, height: 900 } })
  visitor.on('response', response => response.status() >= 400 && faults.add(`browser: ${response.status()} ${response.url()}`))
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  visitor.on('console', message => message.text().includes('Hydration completed but contains mismatches') && faults.add(`browser: hydration mismatch on ${message.page()!.url()}`))
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  return visitor.newPage()
}

/** The page's own payload has the list in it already, so a list asks for itself only where that is not to be had. */
const withoutPayloads = (page: Page) => page.route(/_payload\.json/, route => route.fulfill({ status: 404, json: {} }))
/** The first item of the list on screen, or `none`. */
/** Notes the first item of the list at every change of the page from now on, however short it stands (`seen`). */
const firstItems = (page: Page, item: string) => page.evaluate((pattern) => {
  const items = new Set<string>()
  const look = () => {
    const links = document.querySelectorAll('#main-content a[href]')
    const first = [...links].flatMap(link => link.getAttribute('href')!.match(new RegExp(pattern))?.[1] ?? [])[0]
    if (first) items.add(first)
  }
  look()
  new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] })
  Object.assign(window, { items })
}, item)
const seen = (page: Page) => page.evaluate(() => [...(window as unknown as { items: Set<string> }).items])
const settles = (page: Page, item: string, id: string | undefined) => page.waitForFunction(([pattern, wanted]) => {
  const links = document.querySelectorAll('#main-content a[href]')
  return [...links].flatMap(link => link.getAttribute('href')!.match(new RegExp(pattern))?.[1] ?? [])[0] === wanted
}, [item, id] as const)
const arrives = (page: Page, path: string) => page.waitForFunction(wanted => location.pathname + location.search === wanted, path)

describe.concurrent.each(DESIGNS)('%s', (design) => {
  it.each(Object.keys(LISTS) as Array<keyof typeof LISTS>)('shows only page 1 of %s after going back while page 2 is on its way', async (name) => {
    const { address, read, second, item } = LISTS[name]
    const page = await openTab()
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await withoutPayloads(page)
    await page.route(read, async (route) => {
      if (second.test(route.request().url())) await held
      // The page left behind may have dropped its request by now.
      await route.continue().catch(() => {})
    })
    await page.goto(storefront.url(design, address))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

    const asked = page.waitForRequest(request => read.test(request.url()) && second.test(request.url()))
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), `${address}?page=2`)
    await asked
    const again = page.waitForRequest(request => read.test(request.url()) && !second.test(request.url()))
    await page.goBack()
    await arrives(page, address)
    // Asked at once: page 2 is still not answered.
    await again
    await firstItems(page, item)
    release()
    // Page 2's answer is in, or its request was cancelled: only then has nothing late been missed.
    await asked.then(request => request.response()).then(response => response?.finished())
    await settles(page, item, '1')
    await atRest(page)
    expect(await seen(page)).toEqual(['1'])
    await page.context().close()
  })

  it('reads page 2 of the products once: with the page, and not again as a list', async () => {
    const { address, read, item } = LISTS.products
    const page = await openTab()
    const reads: string[] = []
    page.on('request', request => read.test(request.url()) && reads.push(request.url()))
    await page.goto(storefront.url(design, address))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), `${address}?page=2`)
    await settles(page, item, '13')
    await atRest(page)

    expect(reads).toEqual([])
    await page.context().close()
  })

  it('shows no products of page 1 under page 2\'s address while it loads, and keeps the page links and their focus', async () => {
    const { address, read, second, item } = LISTS.products
    const page = await openTab()
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await withoutPayloads(page)
    await page.route(read, async (route) => {
      if (second.test(route.request().url())) await held
      await route.continue()
    })
    await page.goto(storefront.url(design, address))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

    const link = page.locator('#main-content a[href*="page=2"]').first()
    await link.focus()
    await page.keyboard.press('Enter')
    await arrives(page, `${address}?page=2`)
    await settles(page, item, undefined)
    expect(await page.evaluate(() => document.activeElement?.closest('nav') !== null && document.activeElement !== document.body)).toBe(true)

    release()
    await settles(page, item, '13')
    await page.context().close()
  })

  it.each([['a desk', 1440], ['a phone', 390]] as const)('holds the products\' place while they load, on %s, and says nothing of it to a screen reader', async (_what, width) => {
    const { address, read, item } = LISTS.products
    const page = await openTab(width)
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await withoutPayloads(page)
    await page.route(read, async (route) => {
      await held
      await route.continue()
    })
    await page.goto(storefront.url(design, address))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    const grid = () => page.locator('#main-content ol').filter({ has: page.locator('li') }).evaluateAll(lists =>
      Math.max(...lists.map(list => list.getBoundingClientRect().height)))
    const before = await grid()

    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), `${address}?page=2`)
    await settles(page, item, undefined)
    expect(await grid()).toBeCloseTo(before, 0)
    expect(await page.locator('#main-content ol[aria-hidden="true"]').count()).toBe(1)
    expect(await page.locator('#main-content').getByRole('alert').count()).toBe(0)

    release()
    await settles(page, item, '13')
    expect(await grid()).toBeCloseTo(before, 0)
    await page.context().close()
  })
})

it('finds nothing wrong on the way', () => {
  // The payloads are refused on purpose (`withoutPayloads`).
  expect([...faults].filter(fault => !fault.includes('/_payload.json'))).toEqual([])
})
