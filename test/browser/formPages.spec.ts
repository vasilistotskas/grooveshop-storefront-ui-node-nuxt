import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PAGE_ANCHORS } from '../../shared/utils/staticLayoutRoutes'
import type { TemplatePageType } from '../../shared/utils/staticLayoutRoutes'
import { makeCart } from '../fixtures/cart'
import { makeWithdrawalEligibility } from '../fixtures/withdrawal'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream, signIn } from './accountStore'
import { findings, misfits } from './elementPages'
import { STORE_TEXT, savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { DESIGNS, hostOf, sendSavedPage, wordOf } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The form of the contact, feedback and withdrawal pages is there and works
 * once a browser draws the page: after a move inside the store, whatever the
 * read of its sections answers, and under a section that fails while it is
 * updated. What the server draws of each saved page is `test/e2e/pageAnchors.ts`.
 */
let storefront: Storefront

const PAGES = ['contact', 'feedback', 'withdrawal'] as const satisfies readonly TemplatePageType[]

beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const page = PAGES.find(page => url.pathname.endsWith(`/builder/published/${page}`))
      if (url.pathname.endsWith('/order/withdrawal/lookup')) return sendJson(res, makeWithdrawalEligibility())
      if (!page) return accountStoreUpstream(req, res, url)
      sendSavedPage(res, page, savedWith((version = 1) => ({ type: `${PAGE_ANCHORS[page]}@${version}`, settings: {} }))[wordOf(req) as Saved] ?? 404)
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

const formOf = (page: Page) => page.locator('#main-content form')
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

/** One form, which answers its button: with what is missing, or with its next question. */
async function expectWorkingForm(page: Page) {
  const form = formOf(page)
  await form.waitFor()
  expect(await form.count()).toBe(1)
  const before = await form.innerText()
  await form.getByRole('button').last().click()
  await vi.waitFor(async () => expect(await form.innerText()).not.toBe(before), { timeout: 10_000 })
}

describe.concurrent.each(DESIGNS)('in the design %s', (design) => {
  describe.each(PAGES)('the %s page', (pageType) => {
    it.each([
      ['answers 500', false, 500],
      ['is still on its way for a while', true, 200],
      ['is an older server\'s, which knows no such page', false, 200],
    ] as const)('has its form after a move inside the store when the read of its sections %s', async (_what, held, status) => {
      const page = await storefront.browser.newPage()
      const answer = Promise.withResolvers<undefined>()
      if (!held) answer.resolve(undefined)
      const read = `**/api/builder/pages/${pageType}*`
      // A page's payload holds its sections already: without it the browser reads them itself.
      await page.route('**/_payload.json*', route => route.fulfill({ status: 404 }))
      await page.route(read, async (route) => {
        await answer.promise
        await route.fulfill({ status, json: { page: null } })
      })
      await page.goto(storefront.url(design, '/offers'))
      await live(page)
      const left = await page.locator('h1').innerText()
      const asked = page.waitForRequest(read)
      await page.evaluate(path => void window.useNuxtApp!().$router.push(path), `/${pageType}`)
      await asked
      // Until the answer is there the page left stays, never an empty one.
      expect(!held || await page.locator('h1').innerText() === left).toBe(true)
      answer.resolve(undefined)
      await expectWorkingForm(page)
      await page.close()
    })

    it('keeps its form when a section above it fails on an update', async () => {
      const page = await storefront.browser.newPage()
      const reports: string[] = []
      let loads = 0
      page.on('domcontentloaded', () => loads++)
      page.on('request', request => request.url().endsWith('/api/_evlog/ingest') && reports.push(request.postData()!))
      // In place of the hero's script: drawn once, and failing on the update right after, while the page still wakes up.
      await page.route(`**${chunkOf('components/PageSection/HeroBanner.vue')}`, route => route.fulfill({
        contentType: 'text/javascript',
        body: 'export default { setup() { let drawn = 0; return (self) => { if (drawn++) throw new Error("a fault on an update"); Promise.resolve().then(() => self.$forceUpdate()); return "Πριν" } } }',
      }))
      await page.goto(storefront.url(design, `/${pageType}`, 'below'))
      await vi.waitFor(() => expect(reports.join()).toContain('a fault on an update'), { timeout: 10_000 })
      // A fault that reaches the page loads it anew, then replaces it with the error page.
      await page.waitForLoadState('networkidle')
      expect(loads).toBe(1)
      await live(page)
      const main = page.locator('#main-content')
      expect(await main.getByText('Πριν', { exact: true }).count()).toBe(0)
      expect(await main.getByText(STORE_TEXT).count()).toBe(1)
      await expectWorkingForm(page)
      await page.close()
    })
  })
})

const VOLT_DESIGNS = ['default', 'ekfyseosfyteias'] as const
const FIELD_VIEWS = [
  ['wide', 1280, 'light'],
  ['wide', 1280, 'dark'],
  ['narrow', 390, 'light'],
  ['narrow', 390, 'dark'],
] as const

interface FieldMetrics {
  height: number
  radius: string
  leftRadius: string
  ring: string
}

const measure = (page: Page, selector: string): Promise<FieldMetrics> =>
  page.locator(`#main-content form ${selector}`).first().evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      height: Math.round(el.getBoundingClientRect().height),
      radius: style.borderRadius,
      leftRadius: style.borderTopLeftRadius,
      ring: style.boxShadow,
    }
  })

describe.concurrent.each(VOLT_DESIGNS)('in the Volt design %s: form fields match inputs', (design) => {
  it.each(FIELD_VIEWS)('on contact, addresses and checkout (%s, %i px, %s)', async (_label, width, colorScheme) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' })
    try {
      // Contact page: UInput, USelect and UTextarea at md.
      const contact = await visitor.newPage()
      await contact.goto(storefront.url(design, '/contact'), { waitUntil: 'load' })
      await live(contact)
      const [cInput, cSelect, cTextarea] = await Promise.all([
        measure(contact, 'input[autocomplete="name"]'),
        measure(contact, '[role="combobox"]'),
        measure(contact, 'textarea'),
      ])
      expect(cSelect).toEqual(cInput)
      expect(cTextarea.radius).toBe(cInput.radius)
      expect(cTextarea.ring).toBe(cInput.ring)
      expect(cTextarea.height).toBeGreaterThan(cInput.height)
      expect(await misfits(contact)).toEqual({ width, past: [], cut: [] })
      expect(await findings(contact)).toEqual([])
      await contact.close()

      // Checkout (guest with cart): UInput, PhoneInput's USelectMenu + UInput, USelect and UTextarea.
      await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
      const checkout = await visitor.newPage()
      await checkout.goto(storefront.url(design, '/checkout'), { waitUntil: 'load' })
      await live(checkout)
      const [coInput, coPhoneSelect, coPhoneInput, coTextarea] = await Promise.all([
        measure(checkout, 'input[autocomplete="given-name"]'),
        measure(checkout, 'button[aria-haspopup="listbox"]'),
        measure(checkout, 'input[type="tel"]'),
        measure(checkout, 'textarea'),
      ])
      expect(coPhoneSelect.height).toBe(coPhoneInput.height)
      expect(coPhoneSelect.height).toBe(coInput.height)
      expect(coPhoneSelect.leftRadius).toBe(coInput.leftRadius)
      expect(coPhoneSelect.ring).toBe(coInput.ring)
      expect(coTextarea.radius).toBe(coInput.radius)
      expect(coTextarea.ring).toBe(coInput.ring)
      expect(coTextarea.height).toBeGreaterThan(coInput.height)
      expect(await misfits(checkout)).toEqual({ width, past: [], cut: [] })
      expect(await findings(checkout)).toEqual([])
      await checkout.close()

      // Account new address (signed in): UInput, PhoneInput's USelectMenu + UInput, country USelect and UTextarea.
      await signIn(visitor, storefront.url(design, '/'))
      const address = await visitor.newPage()
      await address.goto(storefront.url(design, '/account/addresses/new'), { waitUntil: 'load' })
      await live(address)
      const [aInput, aPhoneSelect, aPhoneInput, aCountry, aTextarea] = await Promise.all([
        measure(address, 'input[autocomplete="given-name"]'),
        measure(address, 'button[aria-haspopup="listbox"]'),
        measure(address, 'input[type="tel"]'),
        measure(address, 'button[role="combobox"][aria-autocomplete="none"]'),
        measure(address, 'textarea'),
      ])
      expect(aPhoneSelect.height).toBe(aPhoneInput.height)
      expect(aPhoneSelect.height).toBe(aInput.height)
      expect(aPhoneSelect.leftRadius).toBe(aInput.leftRadius)
      expect(aPhoneSelect.ring).toBe(aInput.ring)
      expect(aCountry).toEqual(aInput)
      expect(aTextarea.radius).toBe(aInput.radius)
      expect(aTextarea.ring).toBe(aInput.ring)
      expect(aTextarea.height).toBeGreaterThan(aInput.height)
      expect(await misfits(address)).toEqual({ width, past: [], cut: [] })
      expect(await findings(address)).toEqual([])
      await address.close()
    }
    finally {
      await visitor.close()
    }
  })

  it('are one height on every form, and leave the icons in them their room', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1280, height: 900 } })
    try {
      await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
      await signIn(visitor, storefront.url(design, '/'))
      const seen: Record<string, { heights: number[], close: string[] }> = {}
      const phoneOrText = (page: Page) => page.locator('#main-content form input[type="tel"], #main-content form textarea').first().waitFor()
      const forms: [string, string, (page: Page) => Promise<unknown>][] = [
        ['the contact form', '/contact', phoneOrText],
        ['the checkout', '/checkout', phoneOrText],
        ['a new address', '/account/addresses/new', phoneOrText],
        ['the settings', '/account/settings', phoneOrText],
        ['the withdrawal, which order', '/withdrawal', page => page.locator('#main-content form input[name="number"]').waitFor()],
        ['the withdrawal, what of it', '/withdrawal', async (page) => {
          await page.locator('#main-content form input[name="number"]').fill('1')
          await page.locator('#main-content form input[name="email"]').fill('maria@example.com')
          await page.locator('#main-content form button[type="submit"]').click()
          await page.locator('#main-content form textarea').waitFor()
        }],
      ]
      for (const [form, path, ready] of forms) {
        const page = await visitor.newPage()
        await page.goto(storefront.url(design, path), { waitUntil: 'load' })
        await live(page)
        await ready(page)
        seen[form] = await page.locator('#main-content form').evaluateAll((forms) => {
          const lines = forms.flatMap(form => [...form.querySelectorAll<HTMLElement>('[data-slot="base"]')])
            .filter(field => field.checkVisibility() && field.matches('input, [role="combobox"], [aria-haspopup="listbox"], :has(> [data-segment])'))
          // From an icon to where the words may start or end.
          const close = lines.flatMap((field) => {
            const box = field.getBoundingClientRect()
            const style = getComputedStyle(field)
            const icons = [...(field.closest('[data-slot="root"]') ?? field).querySelectorAll('[data-slot="leadingIcon"], [data-slot="trailingIcon"]')]
              // A number's two buttons have icons of their own.
              .filter(icon => [null, field].includes(icon.closest('button')))
            return icons.filter((icon) => {
              const { left, right } = icon.getBoundingClientRect()
              const room = icon.getAttribute('data-slot') === 'leadingIcon'
                ? box.left + Number.parseFloat(style.paddingLeft) - right
                : left - (box.right - Number.parseFloat(style.paddingRight))
              return room < 6
            }).map(icon => `${icon.getAttribute('data-slot')} of ${field.getAttribute('name') ?? field.id}`)
          })
          return { heights: [...new Set(lines.map(field => Math.round(field.getBoundingClientRect().height)))], close }
        })
        await page.close()
      }
      expect(seen).toEqual(Object.fromEntries(forms.map(([form]) => [form, { heights: [44], close: [] }])))
    }
    finally {
      await visitor.close()
    }
  })

  it('stand over a button as wide as they are on a phone\'s first step of the checkout', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 390, height: 900 } })
    try {
      await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, '/checkout'), { waitUntil: 'load' })
      await live(page)
      const { x, width } = (await page.getByTestId('checkout-cta').boundingBox())!
      const row = (await page.getByTestId('checkout-cta').locator('..').boundingBox())!
      expect({ x, width }).toEqual({ x: row.x, width: row.width })
    }
    finally {
      await visitor.close()
    }
  })
})
