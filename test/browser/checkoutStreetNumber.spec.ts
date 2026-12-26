import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
import { makeCart } from '../fixtures/cart'
import { DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The street number's question of the delivery step, driven with real keys:
 * it appears once the street line is left, by which time Tab has moved the
 * focus past the place it appears in, and only a browser orders `change`, the
 * question's render and `blur` as a shopper's does.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront()
})

afterAll(async () => {
  await storefront?.stop()
})

/** A visitor whose cart holds something, so the checkout opens. */
async function shopper(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
  visitor.on('response', response => response.status() >= 400 && faults.add(`browser: ${response.status()} ${response.url()}`))
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
  return visitor
}

/** The delivery step of the checkout, past the shopper's details. */
async function deliveryStep(page: Page, design: Design): Promise<void> {
  const response = await page.goto(storefront.url(design, '/checkout'))
  expect(response!.status(), [...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.locator('input[autocomplete="email"]').fill('shopper@example.com')
  await page.locator('input[type="tel"]').fill('6912345678')
  await page.locator('input[autocomplete="given-name"]').fill('Νίκος')
  await page.locator('input[autocomplete="family-name"]').fill('Παπαδόπουλος')
  // The step's own button, whichever design draws it.
  await page.locator(`button[form="${CHECKOUT_STEP_FORM_ID[CHECKOUT_STEP.details]}"]:visible`).click()
  await page.locator('input[autocomplete="address-line1"]').waitFor()
}

/** The label of the control that has the focus. */
const focused = (page: Page) => page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent?.trim())

describe.each(DESIGNS)('%s: checkout navigation', (design) => {
  /** The words of the step that has the focus, when it is the open one. */
  const openStep = (page: Page) => page.evaluate(() => document.activeElement?.closest('[aria-current]')?.textContent ?? null)

  it.each([
    { way: 'the stepper', name: /Στοιχεία/ },
    { way: 'the button Back', name: /^(?:Πίσω|Επιστροφή)/ },
  ])('puts the focus on the open step, forward and back with $way', async ({ name }) => {
    const visitor = await shopper(design)
    try {
      const page = await visitor.newPage()
      await deliveryStep(page, design)
      await expect.poll(() => openStep(page)).toMatch(/Αποστολή|Παράδοση/)

      await page.locator('#main-content').getByRole('button', { name }).press('Enter')

      await page.locator('input[autocomplete="email"]').waitFor()
      await expect.poll(() => openStep(page)).toContain('Στοιχεία')
    }
    finally {
      await visitor.close()
    }
  })
})

describe.each(DESIGNS)('%s: the street number', (design) => {
  it('takes the focus when Tab left the line that needs it', async () => {
    const visitor = await shopper(design)
    const page = await visitor.newPage()
    await deliveryStep(page, design)

    await page.locator('input[autocomplete="address-line1"]').click()
    await page.keyboard.type('Πλατεία 1821')
    await page.keyboard.press('Tab')

    // The question first: it is asked once the line has been judged.
    await page.getByText('Αριθμός οδού', { exact: true }).waitFor()
    await expect.poll(() => focused(page)).toBe('Αριθμός οδού')
    await visitor.close()
  })

  it('leaves the focus where a shopper clicked', async () => {
    const visitor = await shopper(design)
    const page = await visitor.newPage()
    await deliveryStep(page, design)

    await page.locator('input[autocomplete="address-line1"]').click()
    await page.keyboard.type('Πλατεία 1821')
    await page.locator('input[autocomplete="postal-code"]').click()

    await expect.poll(() => page.getByText('Αριθμός οδού', { exact: true }).count()).toBe(1)
    expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).autocomplete)).toBe('postal-code')
    await visitor.close()
  })
})

describe('the checkout itself', () => {
  it('drew every page from what a store has', () => {
    expect([...faults]).toEqual([])
  })
})
