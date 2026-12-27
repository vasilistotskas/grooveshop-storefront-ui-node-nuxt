import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CHECKOUT, CHECKOUT_COOKIE, CONFIRMATION, ORDERS, PURCHASE_EVENT, WITHDRAWAL, buttonOf, buyerOf, checkoutPagesStore, confirmed, holdOrder, throughDetails } from './checkoutStore'
import { PLACE, WORDS, framedFaults, framedHtml } from './framedStore'
import { ALLOWS_ADS, ALLOWS_NOTHING, decide, heardBy } from './pixels'
import { VIEWPORTS, among, drawn, openDrawn, openLive, placeLetGo, shiftsOf, watchedVisitor, widthOf, wordsOf } from './sectionsBelow'
import type { Viewport } from './sectionsBelow'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The checkout and the order confirmation as two templates of the page builder,
 * on the production build: without a document each is the design's own, with one
 * it is drawn as it is and the store's sections come below it without moving
 * anything. An order through them is `checkoutOrder.spec.ts`.
 */
const { upstream, letGo } = checkoutPagesStore()
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('the checkout in the design %s', (design) => {
  const htmlOf = (path: string, word?: string) => framedHtml(storefront, design, path, CHECKOUT_COOKIE, word)

  it.each([CHECKOUT, CONFIRMATION])('that no store saved is the design\'s own at %s, and the same when its document cannot be read or is late', async (path) => {
    const own = (await htmlOf(path)).main
    expect(own).toContain(path === CHECKOUT ? '<form' : 'min-h-[60vh]')
    expect(own).not.toContain('h-lvh')
    expect((await htmlOf(path, 'unreadable')).main).toBe(own)
    const late = `slow-${path.length}`
    expect((await htmlOf(path, late)).main).toBe(own)
    letGo(design, late)
  }, 30000)

  it.each([CHECKOUT, CONFIRMATION])('is as it is at %s, with the place of the store\'s sections after the page and before its last line, in no cache and out of every search engine', async (path) => {
    const [saved, own] = await Promise.all(['short', undefined].map(word => htmlOf(path, word)))
    expect([saved!.statusCode, saved!.main.match(PLACE)?.length, saved!.cached]).toEqual([200, 1, 'private, no-store'])
    expect(saved!.body).toMatch(/<meta name="robots" content="[^"]*noindex/)
    expect(saved!.main.replace(PLACE, '<!---->')).toBe(own!.main)
    const after = saved!.main.slice(saved!.main.search(PLACE))
    expect([after.includes('href="/withdrawal"'), after.includes('<form')]).toEqual([path === CHECKOUT, false])
    // The browser draws the confirmation, its heading with it.
    expect(saved!.body.match(/<h1[\s>]/g)?.length).toBe(path === CHECKOUT ? 1 : undefined)
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as Viewport[])('has the store\'s sections with nothing moving when they come, on a %s', async (viewport) => {
    // The page's own parts settle as it comes alive; the sections and the last line tell what those move.
    const visitor = await watchedVisitor(storefront, viewport, '#main-content :is(form, h1, [data-testid], [class*="sticky"], nav, ol)')
    for (const word of ['long', 'short']) {
      const address = storefront.url(design, CHECKOUT, word)
      await decide(visitor, design, word, ALLOWS_NOTHING)
      await holdOrder(visitor, address)
      const page = await openDrawn(visitor, address)
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(await shiftsOf(page)).toEqual([])
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await placeLetGo(page)
      expect(await shiftsOf(page)).toEqual([])
      expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual(word === 'long' ? [WORDS.below, WORDS.last] : [WORDS.last])
      await page.close()
    }
    await visitor.close()
  }, 60000)

  it('is no wider than a phone, whatever a store\'s text holds, nor is the confirmation', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'wide', { viewport: VIEWPORTS.phone })
    const page = await openLive(visitor, at(CHECKOUT))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await widthOf(page)).toEqual({ over: 0, tables: 1 })
    await page.goto(at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await confirmed(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await widthOf(page)).toEqual({ over: 0, tables: 1 })
    await visitor.close()
  }, 30000)

  it('puts the shopper where it always did: on the first mistake, and at the start of each step', async () => {
    /** Where the focus is and what is said, after a press on an empty step, and where the next one opens. */
    const walk = async (word: string | undefined) => {
      const { visitor, at } = await buyerOf(storefront, design, word, { viewport: VIEWPORTS.phone })
      const page = await openLive(visitor, at(CHECKOUT))
      if (word) await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      await buttonOf(page, 'details').click()
      await page.locator('[aria-invalid=true]').first().waitFor()
      await drawn(page)
      const mistakes = await page.evaluate(() => ({
        focused: (document.activeElement as HTMLInputElement).autocomplete,
        said: [...document.querySelectorAll('#main-content [role=alert], #main-content [id$=-error]')].map(node => node.textContent!.trim()),
      }))
      await throughDetails(page)
      await vi.waitFor(async () => expect(await page.evaluate(() => window.scrollY)).toBe(0), { timeout: 5000 })
      const opened = await page.evaluate(() => document.activeElement?.closest('[aria-current]')?.textContent?.trim())
      await visitor.close()
      return { ...mistakes, opened }
    }
    const own = await walk(undefined)
    expect([Boolean(own.focused), own.said.length > 0, Boolean(own.opened)]).toEqual([true, true, true])
    expect(await walk('long')).toEqual(own)
  }, 60000)
})

describe.concurrent.each(DESIGNS)('the order confirmation in the design %s', (design) => {
  it('has the order first, the sections once it is there and never before, and the way to withdraw', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'long')
    // The browser has the sections' scripts by then: nothing but the order holds them back.
    const earlier = await openLive(visitor, at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await earlier.getByText(WORDS.last).waitFor({ state: 'attached' })
    await earlier.close()
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const { promise, resolve } = Promise.withResolvers<true>()
    await page.route('**/api/orders/uuid/**', async (route) => {
      await promise
      await route.continue()
    })
    const asked = page.waitForRequest('**/api/orders/uuid/**')
    await page.goto(at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await asked
    await drawn(page)
    expect(await page.locator('#main-content').getByText(WORDS.below).count()).toBe(0)
    resolve(true)
    await confirmed(page)
    const main = page.locator('#main-content')
    await main.getByText(WORDS.last).waitFor({ state: 'attached' })
    const [number, total, first] = await Promise.all([main.getByText(`#${ORDERS.placed.id}`), main.getByText('63,00 €').first(), main.getByText(WORDS.below)].map(async part => (await part.boundingBox())!.y))
    expect([number! < first!, total! < first!, await page.locator('h1').count()]).toEqual([true, true, 1])
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    // The footer's, which no document reaches.
    expect(await page.locator('footer').getByRole('link', { name: WITHDRAWAL }).filter({ visible: true }).count()).toBe(1)
    await visitor.close()
  }, 30000)

  it('is no page without an order in the tab, sections or not', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'short')
    const page = await visitor.newPage()
    await page.goto(at(CONFIRMATION))
    await page.getByText('404').first().waitFor()
    expect(await page.getByText(WORDS.last).count()).toBe(0)
    await visitor.close()
  }, 30000)

  it('tells nobody the key in the address a payment comes back to, and reports the purchase once', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'everything')
    await decide(visitor, design, 'everything', ALLOWS_ADS)
    const { events: purchases } = await heardBy(visitor, ['Purchase', 'CompletePayment'])
    const { uuid } = ORDERS.paid
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const sent: { url: URL, referer: Promise<string>, body: string }[] = []
    page.on('request', request => sent.push({ url: new URL(request.url()), referer: request.allHeaders().then(headers => headers.referer ?? ''), body: request.postData() ?? '' }))
    await page.goto(at(`${CONFIRMATION}/${uuid}?s=1234567890123456`))
    await confirmed(page, ORDERS.paid)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await vi.waitFor(() => expect(purchases.toSorted()).toEqual([['Meta', PURCHASE_EVENT], ['TikTok']]), { timeout: 10000 })

    const keyed = sent.filter(({ url, body }) => (url.href + body).includes(uuid)).map(({ url }) => url)
    expect(new Set(keyed.map(url => url.hostname))).toEqual(new Set([new URL(at('/')).hostname]))
    expect(new Set(keyed.map(url => url.pathname))).toEqual(new Set([`${CONFIRMATION}/${uuid}`, `/api/orders/uuid/${uuid}`]))
    const referers = await Promise.all(sent.map(({ referer }) => referer))
    expect(referers.filter(referer => !['', at('/')].includes(referer))).toEqual([])

    // Read again, it counts nothing twice.
    await page.reload()
    await confirmed(page, ORDERS.paid)
    await page.waitForLoadState('networkidle')
    expect(purchases).toHaveLength(2)
    await visitor.close()
  }, 40000)
})

it('no page was answered wrongly', () => {
  expect(framedFaults()).toEqual({ thrown: [], others: [] })
})
