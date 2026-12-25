import type { BrowserContext } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeAllAuthSession, makeAuthenticator, makeEmailAddress, makeSessionResponse } from '../fixtures/allauth'
import { makeBlogAuthor, makeBlogCategoryDetail, makeBlogComment, makeBlogPost, makeBlogPostDetail } from '../fixtures/blog'
import { makeContentPage } from '../fixtures/contentPage'
import { makeGiftCard } from '../fixtures/giftCard'
import { makeSummary, makeTransaction, makeTransactionPage } from '../fixtures/loyalty'
import { makeOrder, makeOrderItem, makeOrderListItem } from '../fixtures/order'
import { fixtureUuid, makeProductReview } from '../fixtures/product'
import { makeAttribute, makeAttributeValue, makeBlogPostSearchResponse, makeBrand, makeCategory, makeProductSearchHit, makeProductSearchResponse } from '../fixtures/productFilters'
import { makePromotion } from '../fixtures/promotion'
import { makeNotificationUserDetail, makeUserAddress, makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { productAddress, productStoreUpstream } from './productStore'
import { makeWithdrawalEligibility } from '../fixtures/withdrawal'
import { makeBusinessProfile } from '../fixtures/business'
import { DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Every type of page, in every design, as the two visitors it is easiest to
 * forget see it (#863): one on a phone 320 px wide, who must not have to
 * scroll sideways, and one in New York, who must read the shop's day, the one
 * in the server's HTML.
 */
const PHONE = { width: 320, height: 700 }
/** Half past midnight on 2 December in the shop; still the afternoon of the 1st in New York. */
const LATE = '2026-12-01T22:30:00Z'
const LATE_EPOCH = Date.parse(LATE) / 1000
const SHOPS_DAY = /(?<!\d)0?2(?: Δεκ|[/.]12(?!\d))/
const VISITORS_DAY = /(?<!\d)0?1(?: Δεκ|[/.]12(?!\d))/

const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }
const NAME = 'Φορτιστής GaN 65W με δύο θύρες USB-C και καλώδιο'
const listOf = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const post = (id: number) => makeBlogPost({ id, ...PICTURE, publishedAt: LATE, createdAt: LATE, updatedAt: LATE })
const words = { el: { name: 'Φορτιστές ταχείας φόρτισης', description: '<p>Όλα για τη φόρτιση.</p>', footerText: '', seoTitle: '', seoDescription: '', seoKeywords: '' } }

const USER_ID = 7
const ORDER = makeOrder({ id: 1, createdAt: LATE, updatedAt: LATE, statusUpdatedAt: LATE, amountDue: 39, items: [makeOrderItem()] })
const session = () => ({ ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true, session_token: 'a-session', access_token: 'a-token' } })

const ANSWERS: Record<string, (query: URLSearchParams) => unknown> = {
  '/search/product': () => makeProductSearchResponse({
    estimatedTotalHits: 60,
    results: [1, 2, 3].map(id => makeProductSearchHit({ id, ...PICTURE, name: `${NAME} ${id}` })),
    facetDistribution: { category: { 1: 3 }, brand: { 1: 3 }, attributeValues: { 1: 3 } },
    facetStats: { effectivePrice: { min: 10, max: 300 }, likesCount: { min: 0, max: 10 }, viewCount: { min: 0, max: 100 } },
  }),
  '/search/blog/post': () => makeBlogPostSearchResponse({ results: [], estimatedTotalHits: 0 }),
  '/search/trending': () => ({ windowHours: 24, contentType: 'product', languageCode: 'el', results: [] }),
  '/product/category/1': () => ({ ...makeCategory({ id: 1, slug: 'chargers' }), children: [], translations: words }),
  '/product/brand/all': () => [makeBrand({ id: 1 })],
  '/product/attribute': () => listOf([makeAttribute({ id: 1 })]),
  '/product/attribute/value': () => listOf([makeAttributeValue({ id: 1, attribute: 1 })]),
  '/promotion': () => [1, 2].map(id => makePromotion({ id, endsAt: '2099-12-01T22:30:00Z' })),
  '/promotion/product/1': () => [{ ...makePromotion({ id: 1, endsAt: '2099-12-01T22:30:00Z' }), relation: 'PRODUCT' }],
  '/product/1/reviews': () => listOf([1, 2].map(id => makeProductReview({ id, publishedAt: LATE, createdAt: LATE }))),
  '/blog/post': () => listOf([1, 2, 3].map(post)),
  '/blog/post/7': () => makeBlogPostDetail({ id: 7, slug: 'arthro', ...PICTURE, publishedAt: LATE, createdAt: LATE, updatedAt: LATE }),
  '/blog/post/7/related_posts': () => [1, 2].map(post),
  '/blog/post/7/comments': () => listOf([makeBlogComment({ id: 1, createdAt: LATE, updatedAt: LATE })]),
  '/blog/post/7/update_view_count': () => ({ viewCount: 1 }),
  '/blog/category/1': () => makeBlogCategoryDetail({ id: 1, ...PICTURE }),
  '/blog/category/1/posts': () => listOf([1, 2].map(post)),
  '/blog/author/1': () => makeBlogAuthor({ id: 1 }),
  '/blog/author/1/posts': () => listOf([1, 2].map(post)),
  '/blog/tag': () => listOf([]),
  // The signed-in shopper's.
  [`/user/account/${USER_ID}`]: () => makeUserDetails({ id: USER_ID }),
  [`/user/account/${USER_ID}/favourite_products`]: () => listOf([]),
  [`/user/account/${USER_ID}/liked_blog_posts`]: () => listOf([1, 2].map(post)),
  [`/user/account/${USER_ID}/product_reviews`]: () => listOf([]),
  [`/user/account/${USER_ID}/notifications`]: () => listOf([makeNotificationUserDetail({ id: 1, createdAt: LATE })]),
  [`/user/account/${USER_ID}/data_exports`]: () => listOf([]),
  '/user/address': () => listOf([makeUserAddress({ id: 1 })]),
  '/user/subscription': () => listOf([]),
  '/user/subscription/topic': () => listOf([]),
  '/order/my_orders': () => listOf([makeOrderListItem({ id: 1, createdAt: LATE })]),
  '/order/1': () => ORDER,
  '/order/1/withdrawal-eligibility': () => makeWithdrawalEligibility(),
  '/order/1/withdrawals': () => [],
  '/b2b/profile': () => makeBusinessProfile(),
  '/notification/user/unseen_count': () => ({ count: 1 }),
  '/user/email-preferences': () => ({ types: [] }),
  '/websocket/ticket': () => ({ ticket: 'a-ticket', expiresIn: 60 }),
  '/recommendations/events': () => ({ detail: 'ok', impressionId: '00000000-0000-4000-8000-000000000001' }),
  '/giftcard/mine': (query) => {
    const cards = [makeGiftCard({ id: 1, createdAt: LATE, expiresAt: '2099-12-01T22:30:00Z' })]
    return query.get('pagination') === 'false' ? cards : listOf(cards)
  },
  '/loyalty/summary': () => makeSummary(),
  '/loyalty/transactions': () => makeTransactionPage([makeTransaction({ id: 1, createdAt: LATE })]),
  '/_allauth/app/v1/auth/login': session,
  '/_allauth/app/v1/auth/session': session,
  '/_allauth/app/v1/auth/sessions': () => ({ status: 200, data: [makeAllAuthSession({ created_at: LATE_EPOCH, last_seen_at: LATE_EPOCH })] }),
  '/_allauth/app/v1/account/authenticators': () => ({ status: 200, data: [makeAuthenticator('totp', { created_at: LATE_EPOCH, last_used_at: LATE_EPOCH })] }),
  '/_allauth/app/v1/account/email': () => ({ status: 200, data: [makeEmailAddress()] }),
  '/_allauth/app/v1/account/providers': () => ({ status: 200, data: [] }),
}

const upstream: FakeDjangoHandler = (req, res, url) => {
  const path = url.pathname.replace('/api/v1', '')
  const legal = path.match(/^\/content-page\/([\w-]+)$/)?.[1]
  if (legal) return sendJson(res, makeContentPage({ slug: legal, updatedAt: LATE }))
  const answer = ANSWERS[path]
  if (!answer) return productStoreUpstream(req, res, url)
  sendJson(res, answer(url.searchParams))
}

/** The pages anyone sees, and whether one shows `LATE`. */
const PUBLIC: Record<string, { dated?: true, status?: number }> = {
  '/': {},
  '/products': {},
  '/products/category/1/chargers': {},
  [productAddress('offered')]: { dated: true },
  [productAddress('soldOut')]: {},
  '/search?query=a': {},
  '/blog': {},
  '/blog/categories': {},
  '/blog/category/1/category-1': {},
  '/blog/author/1': {},
  '/blog/post/7/arthro': { dated: true },
  '/offers': { dated: true },
  '/cart': {},
  '/checkout': {},
  '/contact': {},
  '/feedback': {},
  '/loyalty-program': {},
  '/gift-cards': {},
  '/withdrawal': {},
  '/terms-of-use': { dated: true },
  '/privacy-policy': { dated: true },
  '/return-policy': { dated: true },
  '/cookies-policy': { dated: true },
  '/account/login': {},
  '/account/login/code': {},
  '/account/signup': {},
  '/account/password/reset': {},
  '/no-such-page': { status: 404 },
}
/** The pages of a signed-in shopper. */
const ACCOUNT: typeof PUBLIC = {
  '/account': {},
  '/account/orders': { dated: true },
  '/account/orders/1': { dated: true },
  '/account/favourites/products': {},
  '/account/favourites/posts': {},
  '/account/reviews': {},
  '/account/notifications': {},
  '/account/addresses': {},
  '/account/addresses/new': {},
  '/account/gift-cards': {},
  '/account/loyalty': {},
  '/account/business': {},
  '/account/subscriptions': {},
  '/account/settings': {},
  '/account/settings/privacy': {},
  '/account/security': {},
  '/account/sessions': {},
  '/account/email': {},
  '/account/providers': {},
  '/account/password/change': {},
  '/account/2fa': {},
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** Longer than any page takes, 10 seconds on a crowded machine, and shorter than Playwright's own limit, which names no page. */
const PAGE_LIMIT_MS = 25_000

interface Progress {
  /** Says what is being done with the page now. */
  at: (step: string) => void
  /** The requests of the page that have not ended. */
  open: Set<string>
}

/** `draw` of the page `name`, or an error that says which page did not end, what it was at and what it still waited for. */
async function inTime<T>(name: string, limitMs: number, draw: (progress: Progress) => Promise<T>): Promise<T> {
  let step = 'opening a tab'
  const open = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`not done after ${limitMs / 1000} seconds`)), limitMs)
  })
  try {
    return await Promise.race([draw({ at: next => step = next, open }), tooLong])
  }
  catch (error) {
    throw new Error(`${name}, ${step}: ${(error as Error).message} (open requests: ${[...open].join(', ') || 'none'})`, { cause: error })
  }
  finally {
    clearTimeout(timer)
  }
}

/** What is wrong with the page at `path`: nothing when it is as it should be. */
async function wrongWith(visitor: BrowserContext, address: string, path: string, { dated, status = 200 }: typeof PUBLIC[string], { at, open }: Progress): Promise<string[]> {
  const wrong: string[] = []
  const page = await visitor.newPage()
  page.on('request', request => open.add(request.url()))
  page.on('requestfinished', request => open.delete(request.url()))
  page.on('requestfailed', request => open.delete(request.url()))
  page.on('console', message => message.text().includes('Hydration completed but contains mismatches') && wrong.push('another page than the server\'s'))
  at('loading')
  const response = await page.goto(address)
  if (response!.status() !== status) wrong.push(`answers ${response!.status()}`)
  if (new URL(page.url()).pathname !== path.split('?')[0]) wrong.push(`went to ${new URL(page.url()).pathname}`)
  at('hydrating')
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  at('scrolling down it')
  const { sideways, tooWide, cut, text } = await page.evaluate(async () => {
    const root = document.documentElement
    const within = (element: Element | null, what: (style: CSSStyleDeclaration) => boolean): boolean =>
      element !== null && element !== document.body && (what(getComputedStyle(element)) || within(element.parentElement, what))
    // The innermost element that reaches past the screen. Not one that something around it cuts off, nor the bars
    // fixed to the screen, which grow with the page.
    const culprit = () => {
      const found = [...document.body.querySelectorAll('*')].findLast(element => element.getBoundingClientRect().right > root.clientWidth + 0.5
        && !within(element, style => style.position === 'fixed') && !within(element.parentElement, style => style.overflowX !== 'visible'))
      return found && `${found.outerHTML.slice(0, 160)} «${found.textContent?.trim().slice(0, 40)}»`
    }
    let sideways = 0
    let tooWide: string | undefined
    // At every step: what waits to be seen draws itself on the way down, and may be too wide only until then.
    for (let y = 0; y < root.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise(resolve => setTimeout(resolve, 30))
      const past = root.scrollWidth - root.clientWidth
      if (past > sideways) {
        sideways = past
        tooWide = culprit()
      }
    }
    const cut = [...document.querySelectorAll<HTMLElement>('[role=tab] *')]
      .filter(label => getComputedStyle(label).overflowX === 'hidden' && label.scrollWidth > label.clientWidth)
      .map(label => label.textContent!.trim())
    return { sideways, tooWide, cut, text: document.body.innerText }
  })
  if (sideways > 0) wrong.push(`${sideways} px sideways: ${tooWide}`)
  if (cut.length > 0) wrong.push(`tabs cut short: ${cut.join(', ')}`)
  if (VISITORS_DAY.test(text)) wrong.push('the visitor\'s day')
  if (dated && !SHOPS_DAY.test(text)) wrong.push('no day of the shop\'s')
  at('closing the tab')
  await page.close()
  return wrong
}

/** What is wrong with each of `pages`, by address: nothing for a page that is as it should be. */
async function wrongOn(visitor: BrowserContext, design: Design, pages: typeof PUBLIC, limitMs = PAGE_LIMIT_MS): Promise<Record<string, string[]>> {
  const found: Record<string, string[]> = {}
  for (const [path, expected] of Object.entries(pages)) {
    const wrong = await inTime(`${design} ${path}`, limitMs, progress => wrongWith(visitor, storefront.url(design, path), path, expected, progress))
    if (wrong.length > 0) found[path] = wrong
  }
  return found
}

async function visitorOf(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ viewport: PHONE, locale: 'el-GR', timezoneId: 'America/New_York' })
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  // A cart of their own, so the checkout has something to sell.
  await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, 1), domain: hostOf(design), path: '/' }])
  return visitor
}

/**
 * Signs `visitor` in before they have a page: a cart a page is still reading writes the session as it was before the
 * sign-in back over it when its answer comes last, and the visitor is signed out again.
 */
async function signIn(visitor: BrowserContext, design: Design) {
  const answer = await storefront.request(design, '/api/_allauth/app/v1/auth/login', { 'Content-Type': 'application/json' }, {
    method: 'POST',
    body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }),
  })
  expect(answer.statusCode, answer.body.slice(0, 600)).toBe(200)
  await visitor.addCookies(answer.headers['set-cookie']!.map((cookie) => {
    const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie)!
    return { name: name!, value: value!, domain: hostOf(design), path: '/' }
  }))
}

describe.concurrent.each(DESIGNS)('%s, on a small phone in New York', (design) => {
  it('draws every public page whole, in the shop\'s days', async () => {
    const visitor = await visitorOf(design)
    expect(await wrongOn(visitor, design, PUBLIC)).toEqual({})
    await visitor.close()
  }, 120_000)

  it('draws every page of the account whole, in the shop\'s days', async () => {
    const visitor = await visitorOf(design)
    await signIn(visitor, design)
    expect(await wrongOn(visitor, design, ACCOUNT)).toEqual({})
    await visitor.close()
  }, 120_000)
})

describe('a page that does not end', () => {
  it('is named, with the request it waits for', async () => {
    const visitor = await visitorOf('default')
    await visitor.route(url => url.pathname === '/contact', () => {})

    await expect(wrongOn(visitor, 'default', { '/contact': {} }, 1_000))
      .rejects.toThrow(`default /contact, loading: not done after 1 seconds (open requests: ${storefront.url('default', '/contact')})`)
    await visitor.close()
  })

  it('is named when its script stands still, which no limit of Playwright ends', async () => {
    const visitor = await visitorOf('default')
    await visitor.addInitScript(() => {
      window.scrollTo = () => {
        for (;;);
      }
    })

    await expect(wrongOn(visitor, 'default', { '/contact': {} }, 10_000))
      .rejects.toThrow('default /contact, scrolling down it: not done after 10 seconds')
    await visitor.close()
  })
})

it('drew every page from what a store has', () => {
  expect([...faults]).toEqual([])
})
