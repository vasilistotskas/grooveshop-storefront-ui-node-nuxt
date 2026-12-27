import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { IncomingMessage } from 'node:http'
import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ProductReviewDetail } from '../../shared/openapi/types.gen'
import { makeSessionResponse } from '../fixtures/allauth'
import { makeProductReview } from '../fixtures/product'
import { makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { ANSWER, PRODUCTS, REVIEWS, productAddress, productStoreUpstream } from './productStore'
import { CHROME_PATH, DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The store's answer under a review, in every design: on the product page and
 * in its structured data, on the customer's own reviews, and the box in the
 * review sheet that asks to be told of one. In a browser, because the line
 * breaks, the width on a small phone, the keyboard and the contrast are the
 * browser's.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const PHONE = { width: 360, height: 780 }
const USER = 7
/** The store (`SAVED`: its product page has the reviews) whose Django is the release before answers: it names none of the fields. */
const BEFORE = 'below'

const list = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const withoutAnswer = ({ answer: _answer, ...review }: (typeof REVIEWS)[number]) => review
/** The customer's own: answered, waiting and refused. */
const MINE = [REVIEWS[0]!, makeProductReview({ id: 2, status: 'NEW', answer: null }), makeProductReview({ id: 3, status: 'FALSE', answer: null })]
const COMMENT = 'Γερή και ελαφριά, όπως τη θέλαμε.'
const DETAIL = { ...REVIEWS[0]!, translations: { el: { comment: COMMENT } }, product: PRODUCTS.offered, notifyOnAnswer: true } as ProductReviewDetail

/** The bodies of the saved reviews, by store. */
const saved = new Map<string, unknown[]>()

const bodyOf = async (req: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf-8'))
}

const upstream: FakeDjangoHandler = (req, res, url) => {
  const host = String(req.headers['x-forwarded-host'])
  const before = host.startsWith(`${BEFORE}.`)
  const call = `${req.method} ${url.pathname.replace('/api/v1', '')}`
  const session = () => ({ ...makeSessionResponse({ user: { id: USER } }), meta: { is_authenticated: true, session_token: 'session', access_token: 'access' } })
  const answers: Record<string, () => unknown> = {
    'POST /_allauth/app/v1/auth/login': session,
    'GET /_allauth/app/v1/auth/session': session,
    'GET /_allauth/app/v1/auth/sessions': () => ({ status: 200, data: [] }),
    'GET /_allauth/app/v1/account/authenticators': () => ({ status: 200, data: [] }),
    [`GET /user/account/${USER}`]: () => makeUserDetails({ id: USER }),
    [`GET /user/account/${USER}/product_reviews`]: () => list(before ? MINE.map(withoutAnswer) : MINE),
    'GET /product/review/1/user_product_review': () => DETAIL,
    ...(before && { 'GET /product/1/reviews': () => list(REVIEWS.map(withoutAnswer)) }),
  }
  if (answers[call]) return sendJson(res, answers[call]())
  if (call === 'PATCH /product/review/1') {
    return void bodyOf(req).then((body) => {
      saved.set(host, [...saved.get(host) ?? [], body])
      sendJson(res, { ...DETAIL, ...body as object, translations: DETAIL.translations, product: DETAIL.product })
    })
  }
  productStoreUpstream(req, res, url)
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** A visitor on a small phone, who saves data, so no page fetches the pages it links to. */
async function visitor(): Promise<BrowserContext> {
  const context = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: PHONE })
  context.setDefaultTimeout(10_000)
  context.on('response', response => response.status() >= 400 && faults.add(`browser: ${response.status()} ${response.url()}`))
  context.on('weberror', error => faults.add(`browser: ${error.error()}`))
  context.on('console', message => message.text().includes('Hydration completed but contains mismatches') && faults.add(`browser: hydration mismatch on ${message.page()!.url()}`))
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  return context
}

async function open(context: BrowserContext, url: string): Promise<Page> {
  const page = await context.newPage()
  const response = await page.goto(url)
  expect(response!.status(), [url, ...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/** The customer's own reviews, or another page of theirs, once they have signed in as the form does. */
async function ownReviews(context: BrowserContext, design: Design, under?: string, path = '/account/reviews'): Promise<Page> {
  const page = await open(context, storefront.url(design, CHROME_PATH, under))
  const status = await page.evaluate(() => fetch('/api/_allauth/app/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }),
  }).then(response => response.status))
  expect(status, [...faults].join('\n')).toBe(200)
  await page.close()
  return open(context, storefront.url(design, path, under))
}

const answerIn = (page: Page) => page.locator('#main-content').getByRole('group', { name: 'Απάντηση από Volt' })
/** The buttons that open the sheet on a review. */
const edits = (page: Page) => page.locator('#main-content li').getByRole('button', { name: /^Επεξεργασία της κριτικής/ })
const scrollsSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

/** What axe finds in the part of the page at `scope`, light, dark and in high contrast. */
async function findings(page: Page, scope: string): Promise<string[]> {
  await page.evaluate(AXE)
  const found: string[] = []
  for (const state of ['light', 'dark', 'high contrast']) {
    if (state === 'high contrast') await page.evaluate(() => document.documentElement.classList.add('a11y-contrast'))
    else {
      await page.emulateMedia({ colorScheme: state as 'light' | 'dark' })
      await page.waitForFunction(scheme => document.documentElement.classList.contains(scheme), state)
    }
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      for (const animation of document.getAnimations()) {
        if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) animation.cancel()
        else animation.finish()
      }
    })
    const failures = await page.evaluate(async ({ scope, tags }) => {
      const { axe } = window as unknown as { axe: { run: (scope: string, options: object) => Promise<{ violations: Array<{ id: string, nodes: Array<{ html: string }> }> }> } }
      const { violations } = await axe.run(scope, { runOnly: tags })
      return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`))
    }, { scope, tags: TAGS })
    found.push(...failures.map(failure => `${state}: ${failure}`))
  }
  await page.evaluate(() => document.documentElement.classList.remove('a11y-contrast'))
  return found
}

describe.concurrent.each(DESIGNS)('%s: the store\'s answer to a review', (design) => {
  it('stands under the review on the product page, as it was typed, and opens by the keyboard', async () => {
    const context = await visitor()
    const page = await open(context, storefront.url(design, productAddress('offered')))
    const answer = answerIn(page)

    expect(await answer.count()).toBe(1)
    expect(await answer.innerText()).toMatch(/^Απάντηση από Volt\s+20 Δεκ 2026\s+\(τροποποιήθηκε\)/)
    const text = answer.locator('p')
    expect(await text.getAttribute('lang')).toBe('en')
    expect((await text.innerText()).trim()).toBe(ANSWER.text)
    // Under the words of the review it belongs to.
    const comment = page.locator('#reviews article').first().locator('p').first()
    expect((await answer.boundingBox())!.y).toBeGreaterThan((await comment.boundingBox())!.y)

    const cut = (await text.boundingBox())!.height
    const more = answer.getByRole('button', { name: 'Διάβασε περισσότερα' })
    await more.focus()
    await page.keyboard.press('Enter')
    await answer.getByRole('button', { name: 'Διάβασε λιγότερα', expanded: true }).waitFor()
    expect((await text.boundingBox())!.height).toBeGreaterThan(cut)
    expect(await scrollsSideways(page)).toBe(false)
    expect(await findings(page, '#reviews')).toEqual([])
    await context.close()
  })

  it('is in the page the server sends, and in its structured data as a comment on the review', async () => {
    const { body } = await storefront.request(design, productAddress('offered'))
    const graphs = [...body.matchAll(/<script[^>]*application\/ld\+json[^>]*>(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]!) as { '@graph'?: Array<Record<string, unknown>> })
    const product = graphs.flatMap(graph => graph['@graph'] ?? []).find(node => [node['@type']].flat().includes('Product'))!

    expect(body).toContain('Απάντηση από Volt')
    expect((product.review as Array<Record<string, unknown>>).map(review => review.comment)).toEqual([{
      '@type': 'Comment',
      'text': ANSWER.text,
      'author': { '@type': 'Organization', 'name': 'Volt' },
      'datePublished': ANSWER.createdAt,
      'dateModified': ANSWER.editedAt,
      'inLanguage': 'en',
    }, undefined])
  })

  it('shows on the customer\'s own reviews, across the card on a small phone', async () => {
    const context = await visitor()
    const page = await ownReviews(context, design)
    const cards = page.locator('#main-content li').filter({ has: page.getByRole('button', { name: /^Επεξεργασία της κριτικής/ }) })

    expect(await cards.count()).toBe(3)
    expect(await answerIn(page).count()).toBe(1)
    const [card, answer] = [(await cards.first().boundingBox())!, (await cards.first().getByRole('group', { name: 'Απάντηση από Volt' }).boundingBox())!]
    // The card but its padding.
    expect(answer.width).toBeGreaterThan(card.width - 40)
    expect(await scrollsSideways(page)).toBe(false)
    expect(await findings(page, '#main-content li:has([role=group])')).toEqual([])

    // From `sm` up it starts where the words of the review do.
    await page.setViewportSize({ width: 1280, height: 900 })
    const left = async (selector: string) => Math.round((await cards.first().locator(selector).first().boundingBox())!.x)
    expect(await left('[role=group]')).toBe(await left('a'))
    await context.close()
  })

  it('is asked for in the review sheet: the box as the review has it, changed by the keyboard and saved', async () => {
    const context = await visitor()
    const page = await ownReviews(context, design)
    await edits(page).first().click()
    const box = page.getByRole('dialog').getByRole('checkbox', { name: 'Θέλω να μάθω αν απαντήσει το κατάστημα' })
    await box.waitFor()
    expect(await box.isChecked()).toBe(true)
    expect(await scrollsSideways(page)).toBe(false)
    expect(await findings(page, '[role=dialog]')).toEqual([])

    await box.focus()
    await page.keyboard.press('Space')
    expect(await box.isChecked()).toBe(false)
    // This page's own request: the other tests save at the same store at the same time.
    const save = page.waitForRequest(request => request.method() === 'PATCH')
    await page.getByRole('button', { name: 'Ενημέρωση κριτικής' }).click()
    expect((await save).postDataJSON()).toEqual({ notifyOnAnswer: false })
    await page.getByRole('dialog').waitFor({ state: 'detached' })

    expect(saved.get(hostOf(design))).toContainEqual({ notifyOnAnswer: false })
    await context.close()
  })

  it.each([
    ['the product page', productAddress('offered'), '#write-review'],
    ['the customer\'s own reviews', '/account/reviews', '#main-content li'],
  ])('gives the keyboard its place back when the sheet closes, on %s', async (_page, path, place) => {
    const context = await visitor()
    const page = await ownReviews(context, design, undefined, path)
    const opener = page.locator(place).getByRole('button', { name: /^(Ενημέρωση κριτικής|Επεξεργασία της κριτικής)/ }).first()
    const sheet = page.getByRole('dialog')
    let held = Promise.resolve()
    await page.route('**/user-product-review', async (route) => {
      await held
      await route.continue()
    })

    for (const close of ['Escape', 'save'] as const) {
      // The page has read the review itself by the time the button says so.
      await opener.focus()
      let release!: () => void
      held = new Promise(resolve => release = resolve)
      await page.keyboard.press('Enter')
      // Answered once the wait is drawn, as a real one is.
      await opener.locator('.animate-spin').waitFor()
      release()
      await sheet.getByRole('textbox').waitFor()
      if (close === 'Escape') await page.keyboard.press('Escape')
      else await sheet.getByRole('button', { name: 'Ενημέρωση κριτικής' }).press('Enter')
      await sheet.waitFor({ state: 'detached' })
      await vi.waitFor(async () => expect(await opener.evaluate(button => button === document.activeElement), close).toBe(true))
    }
    await context.close()
  })

  it('is simply not there with a Django that does not know of answers', async () => {
    const context = await visitor()
    const page = await open(context, storefront.url(design, productAddress('offered'), BEFORE))
    expect(await page.locator('#reviews article').count()).toBe(2)
    expect(await page.locator('#reviews [role=group]').count()).toBe(0)
    await page.close()

    const own = await ownReviews(context, design, BEFORE)
    expect(await edits(own).count()).toBe(3)
    expect(await answerIn(own).count()).toBe(0)
    await context.close()
  })
})

// The account's header asks this Django for orders and notifications it does not have; the reviews' own reads and pages are whole.
it('met no refused answer, script error or hydration mismatch on the way', () => {
  expect([...faults].filter(fault => /validation:response|review|hydration mismatch|^browser: (?!\d{3} )/.test(fault))).toEqual([])
})
