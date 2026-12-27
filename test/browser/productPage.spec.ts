import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { HERO_HEADING, SAVED, STORE_TEXT, productAddress, productStoreUpstream } from './productStore'
import { DESIGNS, faults, hostOf } from './store'
import { holdBack, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Nothing a store saves, and nothing that fails, takes the product off its
 * page: the price, the stock, the buy button, the safety information and the
 * reminder of the legal guarantee are there, once, before a script runs and
 * after.
 */
let storefront: Storefront
/** The same without the fault in the heroes, for where the sections stand. */
let healthy: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ preload: new URL('./faultySection.mjs', import.meta.url), upstream: productStoreUpstream })
  healthy = await startStorefront({ upstream: productStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
  await healthy?.stop()
})

/** What the page may never lose, each by the words or the control a shopper finds it by. */
async function whole(page: Page) {
  const content = page.locator('#main-content')
  return {
    names: await content.locator('h1').allInnerTexts(),
    price: await content.getByText('52,00', { exact: false }).count() > 0,
    stock: await content.getByText('Διαθέσιμο', { exact: true }).count(),
    quantity: await content.locator('#quantity').count(),
    guarantee: await content.getByText('τουλάχιστον 2 χρόνια').count(),
    maker: await content.getByText('Volt Manufacturing Co.').count(),
  }
}
const WHOLE = { names: ['Προϊόν 1'], price: true, stock: 1, quantity: 1, guarantee: 1, maker: 1 }

/** The button beside the quantity: the first of the page's, before any card's and the bar's. */
const buy = (page: Page) => page.locator('#main-content').getByRole('button', { name: 'Στο καλάθι' }).first()

/** The pages no cache may keep: a read or a section failed while the server drew them. */
const NOT_KEPT = ['unreadable', 'strangers', 'fails-slot', 'fails-setup', 'fails-await', 'fails-render']

/** The reads of the page that this Django answered in a shape the storefront refuses: a page drawn on them is not the one a store has. */
const refused = () => [...faults].filter(fault => fault.includes('validation:response'))

describe.concurrent.each(DESIGNS)('the product page in the design %s', (design) => {
  it.each(Object.keys(SAVED))('is whole as the server sends it, and buys once live, for a store whose page is "%s"', async (saved) => {
    const context = await storefront.browser.newContext({ javaScriptEnabled: false })
    const served = await context.newPage()
    const response = await served.goto(storefront.url(design, productAddress('offered'), saved))
    expect(response!.status()).toBe(200)
    expect(await whole(served)).toEqual(WHOLE)
    expect(refused()).toEqual([])
    expect(await buy(served).isVisible()).toBe(true)
    expect(response!.headers()['cache-control'] === 'private, no-store').toBe(NOT_KEPT.includes(saved))
    await context.close()

    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, productAddress('offered'), saved))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    expect(await whole(page)).toEqual(WHOLE)
    const added = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/api/cart/items'))
    await buy(page).click()
    expect((await added).postDataJSON()).toMatchObject({ product: 1, quantity: 1 })
    await page.close()
  })

  it('keeps the store\'s sections where it placed them', async () => {
    const page = await healthy.browser.newPage()
    await page.goto(healthy.url(design, productAddress('offered'), 'below'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    const content = page.locator('#main-content')
    const top = async (part: Locator) => (await part.boundingBox())!.y
    const places = [content.getByRole('heading', { level: 2, name: HERO_HEADING }), content.locator('h1'), content.locator('#reviews'), content.getByText(STORE_TEXT)]
    const tops = await Promise.all(places.map(top))
    expect(tops).toEqual(tops.toSorted((a, b) => a - b))
    await page.close()
  })

  it.each(['components/PageSection/OpenSlotElements.vue', 'components/PageSection/Element/Ui.vue'])('buys, and opens from a link, while the open slot\'s script has not come: %s', async (script) => {
    const visitor = await healthy.browser.newContext()
    const { arrives } = await holdBack(visitor, script)
    const page = await visitor.newPage()
    await page.goto(healthy.url(design, productAddress('offered'), 'fails-slot'), { waitUntil: 'commit' })
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    const added = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/api/cart/items'))
    await buy(page).click()
    expect((await added).postDataJSON()).toMatchObject({ product: 1, quantity: 1 })

    const inside = await visitor.newPage()
    await inside.goto(healthy.url(design, '/contact', 'fails-slot'))
    await inside.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await inside.evaluate(path => void window.useNuxtApp!().$router.push(path), productAddress('offered'))
    await inside.locator('h1', { hasText: 'Προϊόν 1' }).waitFor()
    expect(await whole(inside)).toEqual(WHOLE)
    expect(await inside.getByText('Νέο', { exact: true }).count()).toBe(0)
    arrives()
    await inside.getByText('Νέο', { exact: true }).waitFor()
    await visitor.close()
  })

  it('draws the element a merchant put in the open slot, and reports a slot that failed', async () => {
    const page = await healthy.browser.newPage()
    await page.goto(healthy.url(design, productAddress('offered'), 'fails-slot'))
    expect(await page.locator('#main-content').getByText('Νέο', { exact: true }).count()).toBe(1)
    await page.goto(storefront.url(design, productAddress('offered'), 'fails-slot'))
    await page.close()
    await vi.waitFor(() => expect([...faults].filter(line => ['builder:section_failed', 'a fault in a slot', `fails-slot.${hostOf(design)}`].every(part => line.includes(part)))).not.toEqual([]))
  })

  it.each([
    ['answers 500', false, 500],
    ['is still on its way for a while', true, 200],
    ['is an older server\'s, which knows no such page', false, 200],
  ])('is whole after a move inside the store when the read of its sections %s', async (_what, held, status) => {
    const page = await storefront.browser.newPage()
    const answer = Promise.withResolvers<undefined>()
    if (!held) answer.resolve(undefined)
    // The page's payload holds its sections already: without it the browser reads them itself.
    await page.route('**/_payload.json*', route => route.fulfill({ status: 404 }))
    await page.route('**/api/builder/pages/product', async (route) => {
      await answer.promise
      await route.fulfill({ status, json: { page: null } })
    })
    await page.goto(storefront.url(design, '/contact'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    // As a link of the store does, without loading the page anew.
    const asked = page.waitForRequest('**/api/builder/pages/product')
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), productAddress('offered'))
    await asked
    // Until the answer is there the page left stays, never an empty one.
    expect(!held || await page.locator('#main-content form').count() > 0).toBe(true)
    answer.resolve(undefined)
    await page.locator('#quantity').waitFor()
    expect(await whole(page)).toEqual(WHOLE)
    await page.close()
  })
})
