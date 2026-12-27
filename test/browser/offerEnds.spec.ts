import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ANSWER_RETRY_MS } from '../../app/composables/useAnswerExpiry'
import { makeProductPromotion } from '../fixtures/promotion'
import { sendJson } from '../helpers/e2e'
import { PRODUCTS, productAddress, productStoreUpstream } from './productStore'
import { DESIGNS, designOf, faults, wordOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A row of "Offers for this product" stays for as long as Django says it holds
 * (`validUntil`), in every design: until its own offer ends, or another one
 * whose discount is in its price and which has no row to go by.
 *
 * Nothing here waits for time to pass: the test moves the browser's clock, and
 * says when the moment has come for Django.
 */
const SECOND = 1000
/** Within the five minutes the storefront's server may keep an answer for, so that it keeps none of these. */
const ENDS_AT = Date.now() + 4 * 60 * SECOND

// No `endsAt`: a row only words it ("ends today"), by the shop's day, and the
// browser's clock here runs a minute ahead of the server's. At the shop's
// midnight the two would name different days.
const code = (id: number, name: string, price: number, validUntil: string | null) => makeProductPromotion({
  id, code: name, minQuantity: null, standing: 'PRICE', price, endsAt: null, validUntil,
})
const before = (moment: string) => [code(1, 'STAYS', 46.8, moment), code(2, 'ENDS', 49.4, moment)]
const AFTER = [code(1, 'STAYS', 48.7, null)]

/** A store of the test, by its host's first word and its design: when the first of its promotions ends, whether it has for its Django, which answers once it `may`. */
interface Store {
  endsAt: number
  ended: boolean
  asked: number
  may: Promise<true>
}
const stores = new Map<string, Store>()
const storeOf = (design: Design, word: string, endsAt: number) => {
  const store: Store = { endsAt, ended: false, asked: 0, may: Promise.resolve(true) }
  stores.set(`${word}.${design}`, store)
  return store
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (url.pathname !== `/api/v1/promotion/product/${PRODUCTS.offered.id}`) return productStoreUpstream(req, res, url)
      const store = stores.get(`${wordOf(req)}.${designOf(String(req.headers['x-forwarded-host']))}`)!
      store.asked++
      void store.may.then(() => sendJson(res, store.ended ? AFTER : before(new Date(store.endsAt).toISOString())))
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The product's page, once live, in a browser that `prepare` has changed. */
async function open(design: Design, word: string, prepare: (visitor: BrowserContext) => Promise<unknown>): Promise<Page> {
  const visitor = await storefront.browser.newContext()
  await prepare(visitor)
  const page = await visitor.newPage()
  page.on('console', message => message.text().includes('Hydration completed but contains mismatches') && faults.add(`browser: hydration mismatch on ${page.url()}`))
  // Saves data, so no page fetches the pages it links to.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await page.goto(storefront.url(design, productAddress('offered'), word))
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/** The row of an offer with a code, with its price. */
const row = (page: Page, name: string, price: string) =>
  page.locator('#main-content li').filter({ has: page.getByText(name, { exact: true }) }).filter({ hasText: price })

describe.each(DESIGNS)('the offers of a product at the moment one ends, in the design %s', (design) => {
  it('leave an open page then, and come back as Django has them', async () => {
    const store = storeOf(design, 'open', ENDS_AT)
    const page = await open(design, 'open', visitor => visitor.clock.install({ time: ENDS_AT - 3 * 60 * SECOND }))
    await page.clock.pauseAt(ENDS_AT - SECOND)
    expect(await row(page, 'STAYS', '46,80').count()).toBe(1)
    expect(await row(page, 'ENDS', '49,40').count()).toBe(1)
    const asked = store.asked

    const answers = Promise.withResolvers<true>()
    Object.assign(store, { ended: true, may: answers.promise })
    await page.clock.fastForward(SECOND)
    await row(page, 'STAYS', '46,80').waitFor({ state: 'detached' })
    await row(page, 'ENDS', '49,40').waitFor({ state: 'detached' })

    answers.resolve(true)
    await row(page, 'STAYS', '48,70').waitFor()
    expect(await page.getByText('ENDS', { exact: true }).count()).toBe(0)
    expect(store.asked).toBe(asked + 1)
    expect([...faults]).toEqual([])
    await page.context().close()
  })

  it('are asked for as soon as a page that was kept past it is live', async () => {
    const store = storeOf(design, 'kept', Date.now() - SECOND)
    const address = productAddress('offered')
    const host = new URL(storefront.url(design, address, 'kept')).host
    await storefront.request(design, address, { Host: host })
    store.ended = true
    const kept = await storefront.request(design, address, { Host: host })
    expect(kept.body).toContain('46,80')

    // Without the question it asks once more some seconds later, which would bring them too.
    const page = await open(design, 'kept', visitor => visitor.addInitScript((again) => {
      const wait = window.setTimeout
      Object.assign(window, { setTimeout: (run: TimerHandler, ms?: number, ...rest: unknown[]) => ms === again ? 0 : wait(run, ms, ...rest) })
    }, ANSWER_RETRY_MS))

    await row(page, 'STAYS', '48,70').waitFor()
    expect(await page.getByText('46,80').count()).toBe(0)
    expect(await page.getByText('ENDS', { exact: true }).count()).toBe(0)
    expect([...faults]).toEqual([])
    await page.context().close()
  })
})
