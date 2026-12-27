import type { IncomingMessage, ServerResponse } from 'node:http'
import { devices } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeCart, makeFreeShippingProgress } from '../fixtures/cart'
import { makeProductShipping } from '../fixtures/productShipping'
import { sendJson } from '../helpers/e2e'
import { drawn } from './press'
import { PRODUCTS, productAddress, productStoreUpstream } from './productStore'
import type { ProductState } from './productStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What a product costs to deliver keeps its place under the buy button: the
 * page is the same for everyone as the server sends it, and the shopper's cart,
 * which the browser reads afterwards, changes the words and moves nothing.
 */
let storefront: Storefront
const { defaultBrowserType: _, ...phone } = devices['iPhone 15']!
const SCREENS = { 1280: { viewport: { width: 1280, height: 900 } }, 390: { ...phone, viewport: { width: 390, height: 844 } } } as const

const cartOf = (id: number, overrides: Parameters<typeof makeCart>[0]) => makeCart({ id, ...overrides })
const CARTS = {
  'empty': cartOf(91, { items: [], freeShippingProgress: makeFreeShippingProgress({ remainingAmount: 50, progress: 0 }) }),
  'below the limit': cartOf(92, { freeShippingProgress: makeFreeShippingProgress({ remainingAmount: 12 }) }),
  'above the limit': cartOf(93, { freeShippingProgress: makeFreeShippingProgress({ free: true, remainingAmount: null, progress: 1 }) }),
  'without a way to free delivery': cartOf(94, { freeShippingProgress: null }),
}
type CartName = keyof typeof CARTS

/** The product no carrier has a price for: its page has the notice instead of the line. */
const UNPRICED = PRODUCTS.plain.id

function upstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  if (path === '/cart') {
    const cart = Object.values(CARTS).find(({ uuid }) => uuid === req.headers['x-cart-id'])
    return cart ? sendJson(res, cart) : productStoreUpstream(req, res, url)
  }
  if (path === `/shipping/product/${UNPRICED}`) return sendJson(res, makeProductShipping(null))
  productStoreUpstream(req, res, url)
}

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const LINE = 'Μεταφορικά από 1,99 € · δωρεάν άνω των 39,90 €'
const LEFT = 'Σου λείπουν 12,00 € για δωρεάν μεταφορικά'
const FREE = 'Τα μεταφορικά σου είναι δωρεάν'

/**
 * Opens the product's page with a cart and gives how the part of it from the
 * buy button to the offers looked at every step, from the first paint until the
 * cart has been told: each of its lines with its height.
 */
async function steps(design: (typeof DESIGNS)[number], width: keyof typeof SCREENS, state: ProductState, cart: CartName | undefined) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', reducedMotion: 'reduce', ...SCREENS[width] })
  if (cart) await visitor.addCookies([{ name: 'cart-id', value: CARTS[cart].uuid, url: storefront.url(design, '/') }])
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => {
    const looks: { words: string, heights: string }[] = []
    Object.assign(window, { looks })
    addEventListener('DOMContentLoaded', () => {
      const box = document.querySelector('ul[aria-label="Παράδοση, πληρωμή και επιστροφές"]')!
      // The box, and what is under it up to the offers (`ProductOffers` asks for its own).
      const look = () => {
        const under: Element[] = []
        for (let next = box.nextElementSibling; next && !next.textContent!.includes('Προσφορές'); next = next.nextElementSibling) {
          if (next.querySelector('[role="progressbar"]') || next.textContent!.includes('μεταφορικά')) under.push(next)
        }
        const lines = [box, ...box.querySelectorAll('li > span > *'), ...under]
        const words = [box, ...under].filter(part => getComputedStyle(part).visibility !== 'hidden').map(part => (part as HTMLElement).innerText).join('\n').replaceAll('\u00A0', ' ')
        return { words, heights: lines.map(line => line.getBoundingClientRect().height).join(' ') }
      }
      const note = () => {
        const now = look()
        if (JSON.stringify(now) !== JSON.stringify(looks.at(-1))) looks.push(now)
        requestAnimationFrame(note)
      }
      note()
    })
  })
  await page.goto(storefront.url(design, productAddress(state)))
  // The cart is the one thing the line still waits for (`useProductAssurances`): the page has the answer, and has drawn it.
  await page.waitForFunction(() => {
    const app = window.useNuxtApp?.()
    return app?.isHydrating === false && app.$pinia.state.value.cart?.loaded === true
  })
  await drawn(page)
  const looks = await page.evaluate(() => (window as unknown as { looks: { words: string, heights: string }[] }).looks)
  await visitor.close()
  return looks
}

describe.each(DESIGNS)('the delivery cost under the buy button, in the design %s', (design) => {
  describe.each([1280, 390] as const)('at %i px', (width) => {
    it.each([
      [undefined, LINE],
      ['empty', LINE],
      ['below the limit', LEFT],
      ['above the limit', FREE],
      ['without a way to free delivery', LINE],
    ] as const)('keeps its place with a cart that is "%s", and says one thing', async (cart, said) => {
      const looks = await steps(design, width, 'offered', cart)

      expect(looks[0]!.words).toContain(LINE)
      expect(new Set(looks.map(({ heights }) => heights)).size).toBe(1)
      expect([LINE, LEFT, FREE].filter(line => looks.at(-1)!.words.includes(line))).toEqual([said])
      expect(looks.at(-1)!.words.match(/μεταφορικά/gi)).toHaveLength(1)
    })

    // Webside's notice is the store's standing promise and never the cart's.
    it.each([
      ['empty', 'Σου λείπουν 50,00 €'],
      ['below the limit', 'Σου λείπουν 12,00 €'],
      ['above the limit', FREE],
      ['without a way to free delivery', undefined],
    ] as const)('leaves the notice of a page without the line in its place with a cart that is "%s"', async (cart, said) => {
      const looks = await steps(design, width, 'plain', cart)

      expect(new Set(looks.map(({ heights }) => heights)).size).toBe(1)
      const expected = design === 'webside' ? 'Δωρεάν μεταφορικά σε αγορές άνω των 50,00 €' : said
      expect(expected ? looks.at(-1)!.words.includes(expected) : !looks.at(-1)!.words.includes('μεταφορικά')).toBe(true)
    })
  })
})
