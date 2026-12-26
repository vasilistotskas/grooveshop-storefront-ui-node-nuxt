import { devices } from 'playwright-core'
import type { BrowserContext, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeCart } from '../fixtures/cart'
import { accountStoreUpstream, signIn } from './accountStore'
import { productAddress } from './productStore'
import { DESIGNS, hostOf, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The first press on a form's button counts, whatever is wrong with the field
 * it leaves: the page moves nothing under the finger while it is down, so the
 * browser sends the press and the form answers it. Pressed on the button's
 * upper edge, the first part a line that appears above it takes away, and for
 * as long as a hand holds it.
 */
let storefront: Storefront
const { defaultBrowserType: _, ...phone } = devices['iPhone 15']!
const SCREENS = { 1280: { viewport: { width: 1280, height: 900 } }, 390: { ...phone, viewport: { width: 390, height: 844 } } } as const
type Width = keyof typeof SCREENS

beforeAll(async () => {
  storefront = await startStorefront({ upstream: accountStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

interface Place {
  address: string
  /** Who opens it: a visitor, a visitor with something in the cart, or a shopper signed in. */
  as: 'visitor' | 'buyer' | 'shopper'
  /** What draws the form, for one that is not there from the start. */
  open?: (page: Page) => Promise<void>
  /** Where the form is, for a page with others. */
  within?: string
}

const MAIN = '#main-content'
const PLACES: Record<string, Place> = {
  'the contact form': { address: '/contact', as: 'visitor' },
  'the feedback form': { address: '/feedback', as: 'visitor' },
  'the withdrawal form': { address: '/withdrawal', as: 'visitor' },
  'the newsletter': { address: sectionPath('newsletter_signup'), as: 'visitor' },
  'the newsletter of the footer': { address: '/contact', as: 'visitor', within: 'footer' },
  'the sign-in': { address: '/account/login', as: 'visitor' },
  'the sign-up': { address: '/account/signup', as: 'visitor' },
  'the password reset': { address: '/account/password/reset', as: 'visitor' },
  'the checkout\'s details': { address: '/checkout', as: 'buyer' },
  'the settings': { address: '/account/settings', as: 'shopper' },
  'the new address': { address: '/account/addresses/new', as: 'shopper' },
  'the new email': { address: '/account/email', as: 'shopper' },
  'the new password': { address: '/account/password/change', as: 'shopper' },
  'the restock alert': {
    address: productAddress('soldOut'),
    as: 'visitor',
    within: '[role="dialog"], #main-content',
    open: page => page.locator(MAIN).getByRole('button', { name: 'Ειδοποίησέ με' }).first().click(),
  },
}

async function visitorOf(design: Design, width: Width, as: Place['as']): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', reducedMotion: 'reduce', ...SCREENS[width] })
  if (as === 'buyer') await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
  if (as === 'shopper') await signIn(visitor, storefront.url(design, '/'))
  await visitor.addInitScript(() => {
    Object.assign(window, { sent: 0 })
    addEventListener('submit', () => {
      (window as unknown as { sent: number }).sent++
    }, { capture: true })
  })
  return visitor
}

/** The last form of the place that takes text, its last field of text, and the button that sends it. */
async function formOf(page: Page, within: string): Promise<{ field: Locator, button: Locator } | undefined> {
  const found = await page.evaluate((within) => {
    const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true }) && element.getBoundingClientRect().height > 0
    for (const root of document.querySelectorAll(within)) {
      for (const form of [...root.querySelectorAll('form')].reverse()) {
        const button = [...document.querySelectorAll<HTMLButtonElement>('button[type="submit"]')].find(button => button.form === form && seen(button))
        const field = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:is([type="text"], [type="email"], [type="password"], [type="tel"], :not([type])), textarea')]
          .findLast(field => !field.disabled && !field.readOnly && field.tabIndex >= 0 && !field.closest('[inert], [aria-hidden="true"]') && seen(field))
        if (!button || !field) continue
        button.dataset.pressed = ''
        field.dataset.left = ''
        return true
      }
    }
    return false
  }, within)
  return found ? { field: page.locator('[data-left]'), button: page.locator('[data-pressed]') } : undefined
}

/** Presses `button` near its upper edge as a hand does: down, held, up, wherever the page has moved the button meanwhile. */
async function press(page: Page, button: Locator) {
  await button.scrollIntoViewIfNeeded()
  const box = (await button.boundingBox())!
  const at = { x: box.x + box.width / 2, y: box.y + 4 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.waitForTimeout(120)
  await page.mouse.up()
}

describe.concurrent.each(DESIGNS)('the first press on a form\'s button, in the design %s', (design) => {
  describe.each([1280, 390] as const)('at %i px', (width) => {
    it.each(Object.entries(PLACES))('reaches %s from a field left wrong', async (_name, { address, as, open, within = MAIN }) => {
      const visitor = await visitorOf(design, width, as)
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      await page.goto(storefront.url(design, address))
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      await open?.(page)
      const form = await expect.poll(() => formOf(page, within), { timeout: 10000 }).toBeTruthy().then(() => formOf(page, within))
      const { field, button } = form!

      // Wrong for a field that must be filled in, and for an email.
      await field.focus()
      await page.keyboard.type('x')
      if (await field.getAttribute('type') !== 'email') await page.keyboard.press('Backspace')
      await press(page, button)

      await expect.poll(() => page.evaluate(() => (window as unknown as { sent: number }).sent), { timeout: 2000 }).toBe(1)
      await visitor.close()
    })
  })
})
