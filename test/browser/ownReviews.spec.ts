import type { IncomingMessage } from 'node:http'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ProductReviewDetail } from '../../shared/openapi/types.gen'
import { makeSessionResponse } from '../fixtures/allauth'
import { makeProductReview } from '../fixtures/product'
import { makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { PRODUCTS, productStoreUpstream } from './productStore'
import { CHROME_PATH, DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The customer's own reviews, in every design: each opens for editing with its
 * own stars and words, in the real sheet, and is saved with them.
 */
const USER = 7
const COMMENTS = { 1: 'Γερή και ελαφριά, όπως τη θέλαμε.', 2: 'Χάλασε μέσα σε έναν μήνα.' } as const
const CHANGED = 'Χάλασε, αλλά το κατάστημα το άλλαξε.'
const review = (id: 1 | 2) => {
  const product = id === 1 ? PRODUCTS.offered : PRODUCTS.soldOut
  return makeProductReview({
    id,
    rate: id === 1 ? 10 : 4,
    product: { id: product.id, name: `Προϊόν ${id}`, slug: product.slug, mainImagePath: '' },
    translations: { el: { comment: COMMENTS[id] } },
  })
}
const detail = (id: 1 | 2) => ({ ...review(id), product: id === 1 ? PRODUCTS.offered : PRODUCTS.soldOut }) as ProductReviewDetail

/** What each store was asked to save: the review and the body. */
const saved = new Map<string, Array<{ path: string, body: unknown }>>()

const bodyOf = async (req: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf-8'))
}

const upstream: FakeDjangoHandler = (req, res, url) => {
  const host = String(req.headers['x-forwarded-host'])
  const path = url.pathname.replace('/api/v1', '')
  const session = () => ({ ...makeSessionResponse({ user: { id: USER } }), meta: { is_authenticated: true, session_token: 'session', access_token: 'access' } })
  const answers: Record<string, () => unknown> = {
    'POST /_allauth/app/v1/auth/login': session,
    'GET /_allauth/app/v1/auth/session': session,
    [`GET /user/account/${USER}`]: () => makeUserDetails({ id: USER }),
    [`GET /user/account/${USER}/product_reviews`]: () => ({
      count: 2, links: { next: null, previous: null }, totalPages: 1, pageSize: 10, pageTotalResults: 2, page: 1, results: [review(1), review(2)],
    }),
    [`GET /product/review/${PRODUCTS.offered.id}/user_product_review`]: () => detail(1),
    [`GET /product/review/${PRODUCTS.soldOut.id}/user_product_review`]: () => detail(2),
  }
  const answer = answers[`${req.method} ${path}`]
  if (answer) return sendJson(res, answer())
  if (req.method === 'PATCH' && path.startsWith('/product/review/')) {
    return void bodyOf(req).then((body) => {
      saved.set(host, [...saved.get(host) ?? [], { path, body }])
      sendJson(res, detail(path.endsWith('/1') ? 1 : 2))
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

/** The page of a customer who signed in as the form does, on a phone. */
async function ownReviews(design: Design): Promise<Page> {
  const context = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: { width: 360, height: 780 } })
  context.setDefaultTimeout(10_000)
  const page = await context.newPage()
  await page.goto(storefront.url(design, CHROME_PATH))
  const status = await page.evaluate(() => fetch('/api/_allauth/app/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }),
  }).then(response => response.status))
  expect(status, [...faults].join('\n')).toBe(200)
  await page.goto(storefront.url(design, '/account/reviews'))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

const editButton = (page: Page, id: 1 | 2) => page.getByRole('button', { name: `Επεξεργασία της κριτικής για «Προϊόν ${id}»` })

describe.concurrent.each(DESIGNS)('%s: the customer\'s own reviews', (design) => {
  it('opens and saves each review with its own stars and words', async () => {
    const page = await ownReviews(design)
    const sheet = page.getByRole('dialog')

    for (const id of [1, 2] as const) {
      await editButton(page, id).click()
      await sheet.getByRole('textbox').waitFor()
      expect(await sheet.getByRole('textbox').inputValue()).toBe(COMMENTS[id])
      expect(await sheet.getByRole('radio', { checked: true }).getAttribute('value')).toBe(id === 1 ? '5' : '2')
      if (id === 2) {
        await sheet.getByRole('textbox').fill(CHANGED)
        await sheet.getByRole('button', { name: 'Ενημέρωση κριτικής' }).click()
      }
      else await sheet.getByRole('button', { name: 'Άκυρο' }).click()
      await sheet.waitFor({ state: 'detached' })
    }

    expect(saved.get(hostOf(design))).toEqual([
      { path: '/product/review/2', body: { translations: { el: { comment: CHANGED } } } },
    ])
    await page.context().close()
  })

  it('draws the pencil in the middle of its button', async () => {
    const page = await ownReviews(design)
    const offset = await editButton(page, 1).evaluate((button) => {
      const [outer, icon] = [button, button.firstElementChild!].map(element => element.getBoundingClientRect())
      return [icon!.x + icon!.width / 2 - outer!.x - outer!.width / 2, icon!.y + icon!.height / 2 - outer!.y - outer!.height / 2].map(Math.abs)
    })
    expect(Math.max(...offset)).toBeLessThan(1)
    await page.context().close()
  })
})
