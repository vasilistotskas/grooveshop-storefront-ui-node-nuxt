import { devices } from 'playwright-core'
import type { BrowserContext, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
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
 * upper edge, the first part a line that appears above it takes away (the lower
 * one, for a line that goes), and for as long as a hand holds it.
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
  /** What brings the form to the field that is left, for one that does not start there. */
  open?: (page: Page) => Promise<void>
  /** Where the form is, for a page with others. */
  within?: string
  /** The field that is left is right without words, so there is nothing to tell. */
  mayBeEmpty?: boolean
  /** Whether a design has it there. */
  only?: (design: Design, width: Width) => boolean
}

const MAIN = '#main-content'
const PLACES: Record<string, Place> = {
  'the contact form': { address: '/contact', as: 'visitor' },
  'the feedback form': { address: '/feedback', as: 'visitor', only: design => design === 'webside' },
  // The other designs ask one thing at a time: from the subject and the stars to the words.
  'the feedback\'s questions': {
    address: '/feedback',
    as: 'visitor',
    only: design => design !== 'webside',
    open: async (page) => {
      const next = page.locator(MAIN).getByRole('button', { name: 'Επόμενο' })
      await next.click()
      await page.locator(MAIN).getByRole('radio').nth(4).press(' ')
      await next.click()
      await page.locator(MAIN).locator('textarea').waitFor()
    },
  },
  'the withdrawal form': { address: '/withdrawal', as: 'visitor' },
  'the newsletter': { address: sectionPath('newsletter_signup'), as: 'visitor' },
  'the newsletter of the footer': { address: '/contact', as: 'visitor', within: 'footer', only: (design, width) => design === 'default' || (design === 'webside' && width === 1280) },
  'the sign-in': { address: '/account/login', as: 'visitor' },
  // Its button waits for the terms.
  'the sign-up': { address: '/account/signup', as: 'visitor', open: async page => page.locator(MAIN).getByRole('checkbox', { name: /όρους/i }).press(' ') },
  'the password reset': { address: '/account/password/reset', as: 'visitor' },
  'the checkout\'s details': { address: '/checkout', as: 'buyer', within: `#${CHECKOUT_STEP_FORM_ID[CHECKOUT_STEP.details]}` },
  'the settings': { address: '/account/settings', as: 'shopper', mayBeEmpty: true },
  'the new address': { address: '/account/addresses/new', as: 'shopper' },
  'the new email': {
    address: '/account/email',
    as: 'shopper',
    open: async (page) => {
      const add = page.locator(MAIN).getByRole('button', { name: 'Αλλαγή email' })
      await page.locator(MAIN).getByText('shopper@example.com').first().waitFor()
      if (await add.count() > 0) await add.click()
    },
  },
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
    // The browser sends a press only when it is let go of on what it went down on.
    addEventListener('click', (event) => {
      if ((event.target as Element).closest('[data-pressed]')) Object.assign(window, { pressed: true })
    }, { capture: true })
    // Half an email the browser refuses itself.
    addEventListener('invalid', () => Object.assign(window, { told: true }), { capture: true })
  })
  return visitor
}

/** The last form of the place that takes text, its last field of text, and the button that sends it. */
async function formOf(page: Page, within: string): Promise<{ field: Locator, button: Locator }> {
  const found = await page.evaluate((within) => {
    const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true }) && element.getBoundingClientRect().height > 0
    for (const root of document.querySelectorAll(within)) {
      for (const form of root instanceof HTMLFormElement ? [root] : [...root.querySelectorAll('form')].reverse()) {
        const own = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(button => button.form === form && !button.disabled && seen(button))
        // A step's own button, in a form of questions, is no submit button.
        const button = own.find(({ type }) => type === 'submit') ?? own.findLast(button => button.textContent === 'Επόμενο')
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
  if (!found) throw new Error(`no form in ${within}: ${await page.locator('form').evaluateAll(forms => forms.map(form => form.outerHTML.slice(0, 120)))}`)
  return { field: page.locator('[data-left]'), button: page.locator('[data-pressed]') }
}

/**
 * A field that says something new only once it is left, and what is typed in it
 * puts right: what stood above the button goes. `ready` brings the page there and gives the button.
 */
const PUT_RIGHT: Record<string, Pick<Place, 'address' | 'as'> & { edge: Edge, ready: (page: Page) => Promise<Locator> }> = {
  'the street\'s own number': {
    address: '/account/addresses/new',
    as: 'shopper',
    edge: 'upper',
    ready: async (page) => {
      await page.locator(MAIN).locator('input[autocomplete="address-line1"]').fill('Ερμού 12 14')
      await page.keyboard.press('Tab')
      await page.locator(MAIN).getByLabel('Αριθμός οδού').fill('12')
      return page.locator(MAIN).locator('form button[type="submit"]')
    },
  },
  'the amount of a gift card': {
    address: '/gift-cards',
    as: 'visitor',
    edge: 'lower',
    ready: async (page) => {
      const other = page.locator(MAIN).getByRole('radio', { name: 'Άλλο' })
      const amount = page.locator(MAIN).getByRole('spinbutton')
      await vi.waitFor(async () => expect(await other.count() + await amount.count()).toBeGreaterThan(0), { timeout: 10000 })
      if (await other.count() > 0) await other.press(' ')
      const button = page.locator('form', { has: page.getByRole('spinbutton') }).locator('button').last()
      await amount.fill('')
      await button.click()
      await page.locator(MAIN).locator('[data-slot="error"]').first().waitFor()
      await amount.fill('50')
      return button
    },
  },
}

type Edge = 'upper' | 'lower'

/** Presses `button` near its upper or lower edge as a hand does: down, held, up, wherever the page has moved the button meanwhile. Gives what was under the pointer as it went down and came up. */
async function press(page: Page, button: Locator, edge: Edge = 'upper'): Promise<string> {
  await button.scrollIntoViewIfNeeded()
  const box = (await button.boundingBox())!
  const at = { x: box.x + box.width / 2, y: edge === 'upper' ? box.y + 4 : box.y + box.height - 4 }
  await page.mouse.move(at.x, at.y)
  const under = () => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 160), at)
  const before = await under()
  await page.mouse.down()
  await page.waitForTimeout(120)
  const after = await under()
  await page.mouse.up()
  return `pressed ${before}\nlet go of ${after}`
}

describe.concurrent.each(DESIGNS)('the first press on a form\'s button, in the design %s', (design) => {
  describe.each([1280, 390] as const)('at %i px', (width) => {
    it.each(Object.entries(PLACES).filter(([, { only }]) => only?.(design, width) ?? true))('reaches %s from a field left wrong', async (_name, { address, as, open, within = MAIN, mayBeEmpty = false }) => {
      const visitor = await visitorOf(design, width, as)
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      await page.goto(storefront.url(design, address))
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      await open?.(page)
      const { field, button } = await vi.waitFor(() => formOf(page, within), { timeout: 10000, interval: 100 })

      // Wrong for a field that must be filled in, and for an email.
      await field.focus()
      await page.keyboard.type('x')
      if (await field.getAttribute('type') !== 'email') await page.keyboard.press('Backspace')
      const under = await press(page, button)

      await vi.waitFor(async () => expect(await page.evaluate(() => 'pressed' in window), under).toBe(true), { timeout: 2000 })
      await vi.waitFor(async () => expect(await page.evaluate(() => 'told' in window || document.querySelector('[aria-invalid="true"]') !== null)).toBe(!mayBeEmpty), { timeout: 2000 })
      await visitor.close()
    })

    it.each(Object.entries(PUT_RIGHT))('reaches the form from %s, put right', async (_name, { address, as, edge, ready }) => {
      const visitor = await visitorOf(design, width, as)
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      await page.goto(storefront.url(design, address))
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      const button = await ready(page)
      await button.evaluate(button => Object.assign((button as HTMLElement).dataset, { pressed: '' }))
      const under = await press(page, button, edge)

      await vi.waitFor(async () => expect(await page.evaluate(() => 'pressed' in window), under).toBe(true), { timeout: 2000 })
      await visitor.close()
    })
  })
})
