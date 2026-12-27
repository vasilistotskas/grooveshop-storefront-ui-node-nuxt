import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fixtureUuid } from '../fixtures/product'
import { followRequests, inTime, PAGE_LIMIT_MS } from './inTime'
import { browserStoreUpstream, DESIGNS, faults, hostOf, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A `UFormField` whose label is `sr-only` must align with the submit button
 * beside it in every design — without `container: 'mt-0'`, Nuxt UI's vertical
 * `UFormField` adds `mt-1` (4 px) above the input, pushing it 4 px lower than
 * the button (#972).
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: browserStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** `check` of the page at `path`, awake. */
const onPage = (design: Design, path: string, width: number, check: (page: Page) => Promise<void>) =>
  inTime(`${design} ${path}, ${width} px`, PAGE_LIMIT_MS, async ({ at, open }) => {
    const visitor = await storefront.browser.newContext({
      locale: 'el-GR',
      timezoneId: 'Europe/Athens',
      reducedMotion: 'reduce',
      viewport: { width, height: 900 },
    })
    try {
      visitor.on('response', (response) => {
        if (response.status() >= 400) faults.add(`browser: ${response.status()} ${response.url()}`)
      })
      visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
      await visitor.addInitScript(() => {
        Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
      })
      // A cart of their own, so the checkout has something to sell.
      await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, 72), domain: hostOf(design), path: '/' }])
      const page = await visitor.newPage()
      followRequests(page, open)
      at('loading')
      const response = await page.goto(storefront.url(design, path))
      if (!response!.ok()) throw new Error(`answered ${response!.status()}: ${[...faults].join('\n')}`)
      at('waking up')
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      at('measuring')
      await check(page)
    }
    finally {
      await visitor.close()
    }
  })

async function expectTopAligned(input: Locator, button: Locator, label: string) {
  await input.waitFor({ state: 'visible' })
  await button.waitFor({ state: 'visible' })
  const [inputBox, buttonBox] = await Promise.all([input.boundingBox(), button.boundingBox()])
  expect(inputBox, `${label}: input boundingBox`).not.toBeNull()
  expect(buttonBox, `${label}: button boundingBox`).not.toBeNull()
  // Without `container: 'mt-0'`, `inputBox.y - buttonBox.y` is 4 px.
  expect(Math.abs(inputBox!.y - buttonBox!.y), `${label}: input top (${inputBox!.y}) vs button top (${buttonBox!.y})`).toBeLessThanOrEqual(0.5)
}

describe.each(DESIGNS)('%s: hidden-label field aligns with its button', (design) => {
  it.each([1440, 390])('aligns coupon and gift-card rows on checkout at %i px', async (width) => {
    await onPage(design, '/checkout', width, async (page) => {
      for (const fieldName of ['Κωδικός κουπονιού', 'Κωδικός δωροκάρτας']) {
        const input = page.getByLabel(fieldName)
        const button = page.locator('form', { has: input }).locator('button[type="submit"]')
        await expectTopAligned(input, button, fieldName)
      }
    })
  })

  // `variants/webside/Storefront/GiftCards.vue` does not mount `GiftCardBalanceCheck`.
  it.runIf(design !== 'webside')('aligns the gift-card balance check row on /gift-cards', async () => {
    await onPage(design, '/gift-cards', 1440, async (page) => {
      const input = page.getByLabel('Κωδικός δωροκάρτας')
      const button = page.locator('form', { has: input }).locator('button[type="submit"]')
      await expectTopAligned(input, button, 'balance check')
    })
  })

  it('aligns the newsletter signup row on desktop', async () => {
    await onPage(design, sectionPath('newsletter_signup'), 1440, async (page) => {
      const form = page.locator('main form').first()
      await expectTopAligned(form.locator('input[type="email"]'), form.locator('button[type="submit"]'), 'newsletter')
    })
  })
})

it('finds nothing wrong on the way', () => {
  expect([...faults]).toEqual([])
})
