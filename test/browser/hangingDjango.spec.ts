import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CONNECTION_POOL } from '../../server/utils/djangoAgent'
import { READ_LIMIT_MS, RENDER_BUDGET_MS } from '../../server/utils/djangoLimits'
import { makeCart } from '../fixtures/cart'
import { makeCartQuote } from '../fixtures/checkoutQuote'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A Django that accepts a read and never answers (storefront #834): it held
 * every page for 63 s, asked four times over.
 */
let sectionsHang: Storefront
let allHangs: Storefront
let slowParts: Storefront
/** The reads of a page's sections Django got: store, page and language. */
const asked: string[] = []

/** What drawing every page of a test at once may add to the waiting, on a busy runner. */
const DRAWING_MS = 4_000

const SECTIONS = /\/builder\/published\/(.+)$/
/** The parts of a purchase `slowParts` has a Django slow at: what it was asked, and how slow it is. */
const quotes: Record<string, number> = {}
let heldWrites = 0
/** Longer than any read may take: Django asks Viva before it answers. */
const SETTLES_MS = READ_LIMIT_MS + 2_000
const ORDER_UUID = '11111111-2222-4333-8444-555555555555'

const slowPurchase: FakeDjangoHandler = (req, res, url) => {
  const path = url.pathname.replace('/api/v1', '')
  const design = String(req.headers['x-forwarded-host']).split('.')[0]!
  if (path === '/order/viva_return') {
    if (url.searchParams.get('s') === 'down') return sendJson(res, { detail: 'x' }, 503)
    setTimeout(sendJson, SETTLES_MS, res, { kind: 'order', id: 7, uuid: ORDER_UUID, status: 'PENDING', paymentStatus: 'COMPLETED' })
  }
  // The first quote of a store never comes.
  else if (path === '/cart/quote') {
    quotes[design] = (quotes[design] ?? 0) + 1
    if (quotes[design] > 1) sendJson(res, makeCartQuote())
  }
  else if (path === '/cart/release-reservations') heldWrites++
  else browserStoreUpstream(req, res, url)
}

const isStoreLookup = (path: string) => path.endsWith('/tenant/resolve')

beforeAll(async () => {
  sectionsHang = await startStorefront({
    upstream: (req, res, url) => {
      const page = url.pathname.match(SECTIONS)?.[1]
      if (!page) return browserStoreUpstream(req, res, url)
      asked.push(`${req.headers['x-forwarded-host']} ${page} ${url.searchParams.get('locale')}`)
    },
  })
  slowParts = await startStorefront({ upstream: slowPurchase })
  allHangs = await startStorefront({
    upstream: (req, res, url) => {
      if (isStoreLookup(url.pathname)) browserStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await sectionsHang?.stop()
  await allHangs?.stop()
  await slowParts?.stop()
})

/** What a visitor of `path` got, and after how long. */
async function visit(storefront: Storefront, design: Design, path: string) {
  const startedAt = Date.now()
  const { statusCode, headers, body } = await storefront.request(design, path)
  return { path, status: statusCode, cache: headers['cache-control'], edge: headers['cloudflare-cdn-cache-control'], form: body.includes('<form'), took: Date.now() - startedAt }
}

const inBothLanguages = (paths: string[]) => paths.flatMap(path => [path, `/en${path === '/' ? '' : path}`])
const WITH_FORM = inBothLanguages(['/contact', '/feedback', '/withdrawal'])
const WITHOUT_FORM = inBothLanguages(['/', '/products'])

describe.each(DESIGNS)('%s, while Django never answers', (design) => {
  it('draws a page without its sections once their time is up, asked for once', async () => {
    const visits = await Promise.all([...WITH_FORM, ...WITHOUT_FORM].map(path => visit(sectionsHang, design, path)))

    for (const { path, status, cache, edge, took } of visits) {
      expect({ path, status, cache, edge }).toEqual({ path, status: 200, cache: 'private, no-store', edge: undefined })
      expect(took, path).toBeLessThan(READ_LIMIT_MS + DRAWING_MS)
    }
    expect(visits.filter(({ form }) => form).map(({ path }) => path)).toEqual(expect.arrayContaining(WITH_FORM))
    const reads = asked.filter(read => read.startsWith(design))
    expect(reads.length).toBeGreaterThanOrEqual(WITH_FORM.length)
    expect(reads.toSorted()).toEqual([...new Set(reads)].toSorted())
  })

  it('answers 404 for an address nobody serves, and shows the law\'s texts, once the time of their sections is up', async () => {
    const [missing, terms, privacy] = await Promise.all(['/nothing/here', '/terms-of-use', '/privacy-policy'].map(async (path) => {
      const startedAt = Date.now()
      const { statusCode, headers, body } = await sectionsHang.request(design, path)
      return { status: statusCode, cache: headers['cache-control'], body, took: Date.now() - startedAt }
    }))

    expect([missing, terms, privacy].map(answer => [answer!.status, answer!.cache])).toEqual([[404, 'private, no-store'], [200, 'private, no-store'], [200, 'private, no-store']])
    expect(missing!.body).toContain('<h1')
    expect([terms, privacy].map(answer => answer!.body.includes('<p>Κείμενο</p>'))).toEqual([true, true])
    for (const { took } of [missing!, terms!, privacy!]) expect(took).toBeLessThan(READ_LIMIT_MS + DRAWING_MS)
  })

  it('answers 503 for a page that is nothing but its sections', async () => {
    const readsOf404 = () => asked.filter(read => read.startsWith(design) && read.includes(' not-found '))
    const before = readsOf404()
    const visits = await Promise.all(inBothLanguages(['/about', '/our-story']).map(path => visit(sectionsHang, design, path)))

    for (const { path, status, took } of visits) {
      expect({ path, status }).toEqual({ path, status: 503 })
      expect(took, path).toBeGreaterThanOrEqual(READ_LIMIT_MS)
      expect(took, path).toBeLessThan(READ_LIMIT_MS + DRAWING_MS)
    }
    // Its error page reads nothing more of the store: the sections around a 404 are not its own.
    expect(readsOf404()).toEqual(before)
  })

  it('answers every page in its time when no read is answered', async () => {
    const paths = inBothLanguages(['/', '/products', '/products/1/product', '/blog', '/blog/post/1/post', '/withdrawal', '/privacy-policy', '/cart', '/account/login'])
    const visits = await Promise.all(paths.map(path => visit(allHangs, design, path)))

    for (const { path, status, cache, took } of visits) {
      expect([200, 503], path).toContain(status)
      expect(cache, path).toBe('private, no-store')
      expect(took, path).toBeLessThan(RENDER_BUDGET_MS + DRAWING_MS)
    }
    expect(visits.find(({ path }) => path === '/withdrawal')).toMatchObject({ status: 200, form: true })
  })

  it.concurrent('draws the checkout of a cart without its quote once the time is up, and the browser asks for it again', async ({ expect }) => {
    const visitor = await slowParts.browser.newContext({ locale: 'el-GR' })
    await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
    const page = await visitor.newPage()
    const startedAt = Date.now()

    const response = await page.goto(slowParts.url(design, '/checkout'), { waitUntil: 'commit' })

    expect(response!.status()).toBe(200)
    expect(Date.now() - startedAt).toBeLessThan(RENDER_BUDGET_MS + DRAWING_MS)
    expect(quotes[design]).toBe(1)
    await expect.poll(() => quotes[design], { timeout: 20_000 }).toBe(2)
    await page.getByText(/63,00/).first().waitFor({ state: 'attached' })
    await visitor.close()
  })

  it.concurrent('takes a shopper back from paying to their order, however long Django settles it', async ({ expect }) => {
    const { statusCode, location } = await slowParts.request(design, '/checkout/viva-return?s=1234567890123456')

    expect([statusCode, location]).toEqual([302, `/checkout/success/${ORDER_UUID}?s=1234567890123456`])
  })

  it.concurrent('tells one whose payment Django could not say anything about that it is still being checked', async ({ expect }) => {
    const { statusCode, location } = await slowParts.request(design, '/checkout/viva-return?s=down')
    expect([statusCode, location]).toEqual([302, '/checkout/checking?s=down'])

    const { statusCode: status, headers, body } = await slowParts.request(design, location!)
    expect([status, headers['cache-control']]).toEqual([200, 'private, no-store'])
    expect(body).toContain('Ελέγχουμε ακόμα την παραγγελία σου')
    expect(body).toContain('href="/checkout/viva-return?s=down"')
  })
})

it('draws pages while the writes that hang hold every connection they have', async () => {
  const writes = Array.from({ length: CONNECTION_POOL.connections + 10 }, () =>
    slowParts.request('default', '/api/cart/release-reservations', { 'content-type': 'application/json' }, { method: 'POST', body: '{"reservationIds":[1]}' }).catch(() => undefined))
  // A quote left unanswered by each design's checkout may still hold one.
  const free = CONNECTION_POOL.connections - DESIGNS.length
  await expect.poll(() => heldWrites, { timeout: 20_000 }).toBeGreaterThanOrEqual(free)

  const visits = await Promise.all(['/withdrawal', '/en/withdrawal'].map(path => visit(slowParts, 'default', path)))

  for (const { path, status, took } of visits) {
    expect({ path, status }).toEqual({ path, status: 200 })
    expect(took, path).toBeLessThan(DRAWING_MS)
  }
  expect(heldWrites).toBeLessThan(writes.length)
})
