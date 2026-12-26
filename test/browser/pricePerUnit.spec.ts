import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeCheckoutOffer, unpricedQuote } from '../fixtures/checkoutQuote'
import { fixtureUuid, makePricePerUnit } from '../fixtures/product'
import { sendJson } from '../helpers/e2e'
import { listingStoreUpstream } from './listingStore'
import { productAddress } from './productStore'
import { DESIGNS, faults, hostOf, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The price per kilogram, litre and so on beside every price, in every design,
 * from the narrowest phone to a desk: in bold and no smaller than the price it
 * stands beside (decision 91354/2017 art. 2Δ), never cut and never over it.
 */
const WIDTHS = [320, 375, 768, 1280]
const OFFER = makeCheckoutOffer({ pricePerUnit: makePricePerUnit(5, { priorPrice: 10 }) })
const PRICE_PER_UNIT = '[data-slot="price-per-unit"]'

/** Where a shopper meets a price, and at least how many of them say what a unit costs. A `priceless` design lists no price there. */
const PLACES: Record<string, { address: string, least: number, priceless?: Design, open?: (page: Page) => Promise<void> }> = {
  'the product cards of a section': { address: sectionPath('products_grid'), least: 2 },
  'the rail of product cards': { address: sectionPath('products_slider'), least: 2 },
  'the spotlight': { address: sectionPath('hero_showcase'), least: 1 },
  'the spotlight\'s bold look': { address: sectionPath('hero_showcase_bold'), least: 1 },
  'the hero\'s product': { address: sectionPath('hero_carousel'), least: 1 },
  'the product list': { address: '/products', least: 8 },
  'the search': { address: `/search?query=${encodeURIComponent('φορτιστής')}`, least: 4, priceless: 'webside' },
  'the product, its other colour and what goes with it': { address: productAddress('offered'), least: 3 },
  'the cart': { address: '/cart', least: 1 },
  // The line, and the two prices of the product it offers to add.
  'the checkout': { address: '/checkout', least: 3 },
  'the cart\'s drawer': {
    address: '/contact',
    least: 1,
    open: page => page.evaluate(() => {
      window.useNuxtApp!().payload.state['$scart-drawer:open'] = true
    }),
  },
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (url.pathname === '/api/v1/recommendations/events') return sendJson(res, { detail: 'ok', impressionId: fixtureUuid(8, 1) })
      if (url.pathname === '/api/v1/cart/quote') return sendJson(res, unpricedQuote({ checkoutOffer: OFFER }))
      return listingStoreUpstream(req, res, url)
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

/** What is wrong with the prices per unit on the page as it is now, and how many it shows. */
const judge = (page: Page) => page.evaluate((selector) => {
  const PRICE = /(?:^|\s)[\d.]+,\d\d\s€$/
  const boxOf = (element: Element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return range.getBoundingClientRect()
  }
  const struck = (element: Element) => element.closest('s') !== null || getComputedStyle(element).textDecorationLine.includes('line-through')
  /** The price it stands beside: the nearest one that is not struck through. */
  const priceOf = (element: Element) => {
    for (let around = element.parentElement; around; around = around.parentElement) {
      const price = [...around.querySelectorAll('*')].find(other => other.childElementCount === 0 && !element.contains(other)
        && !other.closest(selector) && PRICE.test(other.textContent!.trim()) && !struck(other))
      if (price) return price
    }
  }
  const wrong: string[] = []
  const shown = [...document.querySelectorAll(selector)].filter(element => element.checkVisibility() && element.getBoundingClientRect().width > 0)
  for (const element of shown) {
    const words = element.querySelector('[aria-hidden=true]')!
    const name = words.textContent!
    const [style, box] = [getComputedStyle(words), boxOf(words)]
    const price = priceOf(element)
    if (!price) {
      wrong.push(`${name}: no price beside it`)
      continue
    }
    const [size, priceSize] = [parseFloat(style.fontSize), parseFloat(getComputedStyle(price).fontSize)]
    if (size < priceSize) wrong.push(`${name}: ${size}px beside a price of ${priceSize}px`)
    if (Number(style.fontWeight) < 700) wrong.push(`${name}: weight ${style.fontWeight}`)
    // The boxes of the letters are taller than the letters: two close lines share a little of them.
    const over = boxOf(price)
    const shared = 0.3 * size
    if (box.left < over.right - 0.5 && over.left < box.right - 0.5 && box.top < over.bottom - shared && over.top < box.bottom - shared) wrong.push(`${name}: over its price`)
    if (words.getClientRects().length > 1 && box.height > 2.2 * size * 1.6) wrong.push(`${name}: ${Math.round(box.height)}px tall`)
    for (let around = element.parentElement, up = 0; around && up < 2; around = around.parentElement, up++) {
      const room = around.getBoundingClientRect()
      if (getComputedStyle(around).display !== 'contents' && (box.right > room.right + 0.5 || box.left < room.left - 0.5)) {
        wrong.push(`${name}: ${Math.round(Math.max(box.right - room.right, room.left - box.left))}px out of its box`)
        break
      }
    }
  }
  return { shown: shown.length, wrong: [...new Set(wrong)] }
}, PRICE_PER_UNIT)

async function visitorOf(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } })
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  visitor.on('console', message => message.text().includes('Hydration completed but contains mismatches') && faults.add(`browser: hydration mismatch on ${message.page()!.url()}`))
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, 1), domain: hostOf(design), path: '/' }])
  return visitor
}

async function open(visitor: BrowserContext, design: Design, address: string): Promise<Page> {
  const page = await visitor.newPage()
  const response = await page.goto(storefront.url(design, address))
  expect(response!.status(), [address, ...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/** Down the page and back, so what waits to be seen is drawn. */
const scrollThrough = (page: Page) => page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
    window.scrollTo(0, y)
    // Seen in the first frame, drawn in the next.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }
})

/** How far the text of the bar that follows the shopper leaves the bar, whose height is fixed. */
async function spillsOut(page: Page): Promise<number> {
  const bar = page.locator('[data-dock="bar"]')
  await bar.locator(PRICE_PER_UNIT).waitFor({ timeout: 10_000 })
  return bar.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return Math.max(0, ...[...element.querySelectorAll('p, h3, [data-slot="price-per-unit"]')].map((line) => {
      const words = line.getBoundingClientRect()
      return Math.round(Math.max(words.bottom - box.bottom, box.top - words.top))
    }))
  })
}

describe.concurrent.each(DESIGNS)('%s, the price per unit', (design) => {
  it('stands whole beside every price, in bold and as large', async () => {
    const visitor = await visitorOf(design)
    const found: Record<string, unknown> = {}
    for (const [place, { address, least, priceless, open: reveal }] of Object.entries(PLACES)) {
      if (priceless === design) continue
      const page = await open(visitor, design, address)
      await reveal?.(page)
      await scrollThrough(page)
      await page.locator(PRICE_PER_UNIT).filter({ visible: true }).first().waitFor({ timeout: 10_000 }).catch(() => {
        found[place] = 'shows none'
      })
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const { shown, wrong } = await judge(page)
        if (shown < least) found[`${place} at ${width}`] = `${shown} of ${least}`
        if (wrong.length > 0) found[`${place} at ${width}, wrong`] = wrong
      }
      await page.close()
    }
    await visitor.close()
    expect(found).toEqual({})
    expect([...faults]).toEqual([])
  }, 120_000)

  it('stays beside the price in the bar that follows the shopper', async () => {
    const visitor = await visitorOf(design)
    const page = await open(visitor, design, productAddress('offered'))
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 700 })
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      expect(await spillsOut(page), `at ${width}`).toBe(0)
      expect((await judge(page)).wrong, `at ${width}`).toEqual([])
    }
    await visitor.close()
  }, 60_000)

  it('gives Google the price once, with what the pack holds and the price before the sale', async () => {
    const { body } = await storefront.request(design, productAddress('offered'))
    const graphs = [...body.matchAll(/<script[^>]*application\/ld\+json[^>]*>(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json!))
    const { offers } = graphs.flatMap(graph => graph['@graph'] ?? [graph]).find(node => [node['@type']].flat().includes('Product'))

    // Beside an `offers.price` Google ignores the specification.
    expect([offers].flat()).toHaveLength(1)
    const offer = [offers].flat()[0]
    expect(offer).not.toHaveProperty('price')
    expect(offer.priceSpecification).toMatchObject([
      { price: '52.00', priceCurrency: 'EUR', referenceQuantity: { value: '750', unitCode: 'MLT', valueReference: { value: '1', unitCode: 'LTR' } } },
      { priceType: 'https://schema.org/StrikethroughPrice', price: '62.00' },
    ])
  })

  it('has a phone\'s bar hold the longest one there is', async () => {
    const visitor = await visitorOf(design)
    const page = await open(visitor, design, productAddress('soldOut'))
    await page.setViewportSize({ width: 320, height: 700 })
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    expect(await spillsOut(page)).toBe(0)
    await visitor.close()
  }, 60_000)
})

describe('the quick search', () => {
  it('says what a unit costs beside each price', async () => {
    const visitor = await visitorOf('default')
    const page = await open(visitor, 'default', '/contact')
    await page.getByRole('button', { name: /^Αναζήτηση/ }).filter({ visible: true }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await page.keyboard.type('φορτιστής')
    await dialog.locator(PRICE_PER_UNIT).first().waitFor({ timeout: 10_000 })
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      expect((await judge(page)).wrong, `at ${width}`).toEqual([])
    }
    await visitor.close()
  }, 60_000)

  it('owes none in webside\'s design, which lists no price there', async () => {
    const visitor = await visitorOf('webside')
    const page = await open(visitor, 'webside', '/contact')
    await page.getByRole('button', { name: /^Αναζήτηση/ }).filter({ visible: true }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await page.keyboard.type('φορτιστής')
    await dialog.getByText(/Φορτιστής/).first().waitFor()
    expect(await dialog.getByText('€').count()).toBe(0)
    await visitor.close()
  }, 60_000)
})
