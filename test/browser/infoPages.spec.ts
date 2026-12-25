import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { INFO_PAGES, inDesign, infoPage, infoStoreUpstream, pressed } from './infoStore'
import type { InfoPageName } from './infoStore'
import { HERO_HEADING, SAVED, STORE_TEXT } from './listingStore'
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
      ['answers 500', 0, 500],
      ['answers after 4 seconds', 4000, 200],
      ['is an older server\'s, which knows no such page', 0, 200],
    ])('has what it is for after a move inside the store when the read of its sections %s', async (_what, wait, answer) => {
      const page = await storefront.browser.newPage()
      await page.route(`**/api/builder/pages/${infoPage(name).template}`, async (route) => {
        await new Promise(resolve => setTimeout(resolve, wait))
        await route.fulfill({ status: answer, json: { page: null } })
      })
      await page.goto(storefront.url(design, '/contact', 'never'))
      await live(page)
      const startedAt = Date.now()
      // One segment alone may be a page the store made, whose own body says it is not there.
      await page.evaluate(path => void window.useNuxtApp!().$router.push(path), status === 404 ? '/nothing/here' : address)
      await vi.waitFor(async () => expect((await whole(page, name, design)).headings).toEqual([heading]), waited)
      // The page that says an address is not there does not wait for what is around it.
      expect(name !== 'the 404' || wait === 0 || Date.now() - startedAt < wait).toBe(true)
      // The purchase that comes back paid says so by then.
      if (name !== 'the message of a paid gift card') {
        await vi.waitFor(async () => expect((await whole(page, name, design)).holds).toEqual(inDesign(holds, design).map(() => 1)), waited)
      }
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

  it('sells on the page of an address nobody serves: a product that is not added says so, and its link leads to it', async () => {
    const page = await storefront.browser.newPage({ viewport: { width: 1280, height: 1000 } })
    expect((await page.goto(storefront.url(design, '/nothing/here', 'sells')))!.status()).toBe(404)
    await live(page)

    await page.route('**/api/cart/items', route => route.fulfill({ status: 503, json: { message: 'x' } }))
    await page.getByRole('main').getByRole('button', { name: /Προϊόν 2.*καλάθι|καλάθι.*Προϊόν 2/ }).first().click()
    await page.locator('[data-slot="viewport"] li').first().waitFor()

    await page.getByRole('main').locator('a[href*="/products/2/"]').first().click()
    await page.getByRole('heading', { level: 1, name: 'Προϊόν 2' }).waitFor()
    expect(new URL(page.url()).pathname).toBe('/products/2/product-2')
    await page.close()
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
