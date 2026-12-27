import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { WIDE_TEXTS } from './blogStore'
import { INFO_PAGES, inDesign, infoPage, infoStoreUpstream, pressed } from './infoStore'
import type { InfoPageName } from './infoStore'
import { HERO_HEADING, SAVED, STORE_TEXT } from './listingStore'
import { VIEWPORTS, openLive, widthOf } from './sectionsBelow'
import { DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Nothing a store saves, and nothing that fails, takes the offers, the purchase
 * of a gift card, the terms or the button of a mail's page off it; and an
 * address nobody serves answers 404 whatever is around the message.
 */
let storefront: Storefront
/** The same with a hero that fails as its heading says. */
let faulty: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: infoStoreUpstream })
  faulty = await startStorefront({ preload: new URL('./faultySection.mjs', import.meta.url), upstream: infoStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
  await faulty?.stop()
})

const NAMES = Object.keys(INFO_PAGES) as InfoPageName[]
/** The four messages share one document: two of them meet every state, the others those that differ. */
const MET = (name: InfoPageName) => name === 'the newsletter\'s message' || name === 'the alert\'s message' ? ['never', 'unreadable', 'without', 'below'] as const : SAVED

/** What a visitor and a search engine get of a page before a script runs. */
async function whole(page: Page, name: InfoPageName, design: Design) {
  const main = page.locator('main')
  const text = await main.innerText()
  return {
    mains: await main.count(),
    headings: (await page.locator('h1').allInnerTexts()).map(words => words.trim()),
    holds: inDesign(infoPage(name).holds, design).map(words => text.split(words).length - 1),
    storeTexts: await main.getByText(STORE_TEXT).count(),
  }
}
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const waited = { timeout: 20000, interval: 100 }
/** An address the browser itself says is not there: one without a route is loaded anew. */
const REFUSED = '/not-found'
/** The pages no cache may keep: a read or a section failed while the server drew them. */
const NOT_KEPT = ['unreadable', 'strangers', 'fails-setup', 'fails-await', 'fails-render']
/** No cache ever keeps the page that sells a gift card, one whose address is one visitor's, or one that is not there. */
const isKept = (name: InfoPageName) => !infoPage(name).message && infoPage(name).status !== 404 && name !== 'the gift cards'

describe.concurrent.each(DESIGNS)('in the design %s', (design) => {
  describe.each(NAMES)('%s', (name) => {
    const { address, h1, holds, ownsHeading, first, message, status = 200 } = infoPage(name)
    const heading = inDesign(h1, design)

    it.each(MET(name))('has what it is for as the server sends it, for a store whose page is "%s"', async (saved) => {
      const store = saved.startsWith('fails-') ? faulty : storefront
      const context = await store.browser.newContext({ javaScriptEnabled: false })
      const page = await context.newPage()
      const response = await page.goto(store.url(design, address, saved))
      const underHero = !ownsHeading && (saved === 'below' || saved === 'heroes' || saved.startsWith('fails-'))
      expect({ status: response!.status(), kept: response!.headers()['cache-control'] !== 'private, no-store', ...await whole(page, name, design) }).toEqual({
        status,
        kept: isKept(name) && !NOT_KEPT.includes(saved),
        mains: 1,
        headings: !underHero ? [heading] : !saved.startsWith('fails-') ? [HERO_HEADING] : [],
        holds: inDesign(holds, design).map(() => 1),
        storeTexts: ['never', 'unreadable', 'empty', 'asis'].includes(saved) ? 0 : 1,
      })
      expect(await page.getByText(HERO_HEADING, { exact: true }).count()).toBe(!message && (saved === 'below' || saved === 'heroes') ? 1 : 0)
      expect([...faults].filter(fault => fault.includes('validation:response'))).toEqual([])
      await context.close()
    })

    it.each([
      ['answers 500', false, 500],
      ['is still on its way for a while', true, 200],
      ['is an older server\'s, which knows no such page', false, 200],
    ] as const)('has what it is for after a move inside the store when the read of its sections %s', async (_what, held, answered) => {
      const page = await storefront.browser.newPage()
      const answer = Promise.withResolvers<undefined>()
      if (!held) answer.resolve(undefined)
      const read = `**/api/builder/pages/${infoPage(name).template}*`
      // A page's payload holds its sections already: without it the browser reads them itself.
      await page.route('**/_payload.json*', route => route.fulfill({ status: 404 }))
      await page.route(read, async (route) => {
        await answer.promise
        await route.fulfill({ status: answered, json: { page: null } })
      })
      await page.goto(storefront.url(design, '/contact', 'never'))
      await live(page)
      const asked = page.waitForRequest(read)
      await page.evaluate(path => void window.useNuxtApp!().$router.push(path), status === 404 ? REFUSED : address)
      await asked
      // The page that says an address is not there does not wait for what is around it; before any other the page left stays, never an empty one.
      const early = status === 404 ? page.getByRole('heading', { level: 1, name: heading }) : page.locator('#main-content form').first()
      if (held) await early.waitFor()
      answer.resolve(undefined)
      await vi.waitFor(async () => expect((await whole(page, name, design)).headings).toEqual([heading]), waited)
      // The purchase that comes back paid says so by then, in other words.
      const kept = name === 'the message of a paid gift card' ? [] : inDesign(holds, design)
      await vi.waitFor(async () => expect((await whole(page, name, design)).holds.slice(0, kept.length)).toEqual(kept.map(() => 1)), waited)
      await page.close()
    })

    it('stands where it did beside the store\'s sections', async () => {
      const page = await storefront.browser.newPage()
      const errors: string[] = []
      page.on('console', entry => entry.text().includes('Hydration completed but contains mismatches') && errors.push(entry.text()))
      page.on('pageerror', error => errors.push(String(error)))
      await page.goto(storefront.url(design, address, 'without'))
      await live(page)
      const main = page.locator('main')
      const [own, stores] = await Promise.all([page.getByRole('heading', { level: 1, name: heading }), main.getByText(STORE_TEXT)].map(async found => (await found.boundingBox())!.y))
      expect(own! < stores!).toBe(first === true)
      expect(errors).toEqual([])
      await page.close()
    })
  })

  it.each([
    ['the newsletter\'s message', 'Επιβεβαίωση εγγραφής', 'Η εγγραφή σου επιβεβαιώθηκε'],
    ['the alert\'s message', 'Επιβεβαίωση ειδοποίησης', 'Η ειδοποίησή σου ξεκίνησε'],
    ['the message that stops the mail', 'Διαγραφή από αυτά τα email', 'Δεν θα λαμβάνεις πλέον αυτά τα email'],
  ] as const)('does nothing on opening %s, and what it says with one press, whatever is under it', async (name, button, done) => {
    await Promise.all((['never', 'unreadable', 'below', 'strangers', 'fails-setup'] as const).map(async (saved) => {
      const store = saved.startsWith('fails-') ? faulty : storefront
      const page = await store.browser.newPage({ viewport: { width: 390, height: 844 } })
      await page.goto(store.url(design, INFO_PAGES[name].address, saved))
      await live(page)
      const mine = () => pressed.filter(call => call.startsWith(`${saved}.${hostOf(design)}`) && call.split('/')[1] === { 'the newsletter\'s message': 'user', 'the alert\'s message': 'product', 'the message that stops the mail': 'emails' }[name])
      expect(mine()).toEqual([])
      const action = page.getByRole('main').getByRole('button', { name: button, exact: true })
      // On the first screen of a phone, above everything of the store.
      const box = (await action.boundingBox())!
      expect(box.y + box.height).toBeLessThan(844)
      await action.click()
      await page.getByRole('heading', { name: done }).waitFor()
      expect(mine()).toHaveLength(1)
      await page.close()
    }))
  })

  it.each(['the terms', 'a text of the store'] as const)('has %s no wider than a phone, whatever it holds', async (name) => {
    const context = await storefront.browser.newContext({ viewport: VIEWPORTS.phone })
    const page = await openLive(context, storefront.url(design, infoPage(name).address, WIDE_TEXTS))
    await vi.waitFor(async () => expect(await widthOf(page)).toEqual({ over: 0, tables: 1 }), waited)
    await context.close()
  })

  it('shows the opening hours on the page of an address nobody serves as the server drew them, once they are scrolled to', async () => {
    const page = await storefront.browser.newPage({ viewport: { width: 1280, height: 900 } })
    const errors: string[] = []
    page.on('console', entry => entry.text().includes('Hydration') && errors.push(entry.text()))
    page.on('pageerror', error => errors.push(String(error)))
    await page.goto(storefront.url(design, '/nothing/here', 'open'))
    await live(page)
    const monday = page.getByRole('main').getByText('Δευτέρα', { exact: true })
    await monday.scrollIntoViewIfNeeded()
    // Awake, the week marks its own day, which the server leaves to the browser.
    await page.getByRole('main').getByText(/(Ανοιχτά|Κλειστά) τώρα/).first().waitFor()
    expect(await monday.count()).toBe(1)
    expect(errors).toEqual([])
    await page.close()
  })

  it('sells on the page of an address nobody serves: a product that is not added says so, and its link leads to it', async () => {
    const page = await storefront.browser.newPage({ viewport: { width: 1280, height: 1000 } })
    expect((await page.goto(storefront.url(design, '/nothing/here', 'sells')))!.status()).toBe(404)
    await live(page)

    await page.route('**/api/cart/items', route => route.fulfill({ status: 503, json: { message: 'x' } }))
    const add = page.getByRole('main').getByRole('button', { name: /Προϊόν 2.*καλάθι|καλάθι.*Προϊόν 2/ }).first()
    // A section under the first screen wakes up when it is seen.
    await vi.waitFor(async () => {
      await add.click()
      expect(await page.locator('ol[data-slot="viewport"] li').count()).toBeGreaterThan(0)
    }, { timeout: 20000, interval: 500 })

    await page.getByRole('main').locator('a[href*="/products/2/"]').first().click()
    await page.getByRole('heading', { level: 1, name: 'Προϊόν 2' }).waitFor()
    expect(new URL(page.url()).pathname).toBe('/products/2/product-2')
    await page.close()
  })

  // webside sells it on one page, with no steps.
  it.skipIf(design === 'webside')('numbers the steps of the gift card purchase in the page the server sends', async () => {
    const context = await storefront.browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(storefront.url(design, INFO_PAGES['the gift cards'].address))
    const steps = page.locator('main [data-slot=item]').filter({ has: page.locator('[data-slot=trigger]') })

    expect(await steps.evaluateAll(items => items.map(item => ['trigger', 'title'].map(slot => item.querySelector(`[data-slot=${slot}]`)!.textContent!.trim()))))
      .toEqual([['1', '1. Ποσό'], ['2', '2. Παραλήπτης'], ['3', '3. Πληρωμή']])
    await context.close()
  })

  it.each(['never', 'below', 'twice'] as const)('holds the amount, the terms and the button that pays together, on a page "%s"', async (saved) => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, INFO_PAGES['the gift cards'].address, saved))
    await live(page)
    const purchase = page.locator('main form').filter({ has: page.getByRole('radiogroup').or(page.getByLabel('Email παραλήπτη')) }).first()
    if (design !== 'webside') {
      await purchase.getByRole('button', { name: 'Συνέχεια', exact: true }).click()
      await page.getByLabel('Email παραλήπτη').fill('filos@example.com')
      await page.getByLabel('Το email σου').fill('ego@example.com')
      await page.getByRole('button', { name: /^Συνέχεια στην πληρωμή/ }).click()
    }
    const pay = page.locator('main form').filter({ has: page.getByRole('button', { name: /^Πληρωμή .*50/ }) })
    await pay.waitFor()
    expect(await pay.count()).toBe(1)
    expect(await pay.innerText()).toMatch(/Με την αγορά της δωροκάρτας αποδέχεστε τους\s+Όρους χρήσης/)
    expect(await pay.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href')).filter(href => /terms|privacy/.test(href!)))).toEqual(['/terms-of-use', '/privacy-policy'])
    await page.close()
  })
})
