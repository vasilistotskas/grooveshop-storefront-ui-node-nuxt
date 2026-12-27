import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fixtureUuid } from '../fixtures/product'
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

async function open(design: Design, path: string, { width = 1440, cart = false } = {}): Promise<Page> {
  const visitor = await storefront.browser.newContext({
    locale: 'el-GR',
    timezoneId: 'Europe/Athens',
    reducedMotion: 'reduce',
    viewport: { width, height: 900 },
  })
  visitor.on('response', (response) => {
    if (response.status() >= 400) faults.add(`browser: ${response.status()} ${response.url()}`)
  })
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  if (cart) {
    await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, 72), domain: hostOf(design), path: '/' }])
  }
  const page = await visitor.newPage()
  const response = await page.goto(storefront.url(design, path))
  expect(response!.status(), [...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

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
  it('aligns coupon and gift-card rows on checkout (desktop and phone)', async () => {
    for (const width of [1440, 390]) {
      const page = await open(design, '/checkout', { width, cart: true })
      try {
        for (const fieldName of ['Κωδικός κουπονιού', 'Κωδικός δωροκάρτας']) {
          const input = page.getByLabel(fieldName)
          const form = page.locator('form', { has: input })
          const button = form.locator('button[type="submit"]')
          await expectTopAligned(input, button, `${design} checkout ${width}px ${fieldName}`)
        }
      }
      finally {
        await page.context().close()
      }
    }
  })

  // `variants/webside/Storefront/GiftCards.vue` does not mount `GiftCardBalanceCheck`.
  it.runIf(design !== 'webside')('aligns the gift-card balance check row on /gift-cards', async () => {
    const page = await open(design, '/gift-cards', { width: 1440 })
    try {
      const input = page.getByLabel('Κωδικός δωροκάρτας')
      const form = page.locator('form', { has: input })
      const button = form.locator('button[type="submit"]')
      await expectTopAligned(input, button, `${design} gift-cards balance check`)
    }
    finally {
      await page.context().close()
    }
  })

  it('aligns the newsletter signup row on desktop', async () => {
    const page = await open(design, sectionPath('newsletter_signup'), { width: 1440 })
    try {
      const section = page.locator('main form').first()
      const input = section.locator('input[type="email"]')
      const button = section.locator('button[type="submit"]')
      await expectTopAligned(input, button, `${design} newsletter_signup`)
    }
    finally {
      await page.context().close()
    }
  })
})

it('finds nothing wrong on the way', () => {
  expect([...faults]).toEqual([])
})
