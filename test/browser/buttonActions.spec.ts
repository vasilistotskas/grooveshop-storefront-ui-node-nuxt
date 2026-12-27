import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { makeCart, makeCartItem } from '../fixtures/cart'
import { sendJson } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, faults, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A section's button that does something on the page, as a shopper meets it:
 * drawn by the server, reached and pressed with the keyboard, and what it did
 * said in a live region (which only a browser fills). How each looks and reads
 * is the accessibility check's (`DRESSED`).
 */
let storefront: Storefront
/** The cart lines asked of Django. */
const added: unknown[] = []

beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (req.method !== 'POST' || !url.pathname.endsWith('/cart/item')) return browserStoreUpstream(req, res, url)
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => {
        const line = JSON.parse(body) as { product: number, quantity: number }
        added.push(line)
        const item = { quantity: line.quantity, product: { id: line.product } }
        sendJson(res, { ...makeCartItem(item), cart: makeCart({ items: [item] }) }, 201)
      })
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

/** The page of one section, the product or code of its button at hand, with the band's own button focused as Tab leaves it. */
async function openAt(design: Design, section: string, prepare?: (page: Page) => Promise<unknown>): Promise<{ page: Page, close: () => Promise<void> }> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] })
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  const page = await visitor.newPage()
  page.setDefaultTimeout(10_000)
  await prepare?.(page)
  // Drawn by the server: the button is in the page before any script ran.
  const { body } = await storefront.request(design, sectionPath(section))
  expect(body.match(/<button[^>]*type="button"[^>]*>(?:(?!<\/button>)[\s\S])*Κείμενο \d/g)?.length, `${section} as served`).toBeGreaterThan(0)
  await page.goto(storefront.url(design, sectionPath(section)))
  await answering(page)
  return { page, close: () => visitor.close() }
}

/** The band's own button: the last of the section's, after the elements a merchant added. */
const own = (page: Page) => page.locator('#main-content button[data-slot=base]').last()

/**
 * Once the band's own button answers a press. The page says it is hydrated
 * before its lazy sections are: Vue marks an element whose listeners it
 * attached (`_vei`).
 */
const answering = async (page: Page) => {
  const button = await own(page).elementHandle()
  await page.waitForFunction(element => Object.getOwnPropertySymbols(element!).some(({ description }) => description === '_vei'), button)
}

/** What the page's live regions say, as they say it: each is emptied once read. */
const spoken = (page: Page) => page.evaluate(() => {
  const heard: string[] = []
  const listen = () => heard.push(...[...document.querySelectorAll('[aria-live], [role=alert], [role=status]')].map(region => region.textContent?.replace(/\s+/g, ' ').trim() ?? ''))
  new MutationObserver(listen).observe(document.body, { childList: true, subtree: true, characterData: true })
  Object.assign(window, { heard })
})
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(' | '))

describe.concurrent.each(DESIGNS)('a button in the design %s', (design) => {
  it('copies an offer\'s code by keyboard and says so aloud', async () => {
    const { page, close } = await openAt(design, 'cta_banner_code')
    expect(await own(page).textContent()).toContain('WELCOME10')
    await spoken(page)

    await own(page).focus()
    await page.keyboard.press('Enter')

    await vi.waitFor(async () => expect(await heard(page)).toMatch(/Ο κωδικός αντιγράφηκε.*WELCOME10/), { timeout: 5000 })
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('WELCOME10')
    await close()
  })

  it('gives the code when the browser refuses the copy, and never says it was copied', async () => {
    const { page, close } = await openAt(design, 'cta_banner_code', page => page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'))
      document.execCommand = () => false
    }))
    await spoken(page)

    await own(page).click()

    await vi.waitFor(async () => expect(await heard(page)).toMatch(/Δεν έγινε αντιγραφή.*WELCOME10/), { timeout: 5000 })
    expect(await heard(page)).not.toContain('αντιγράφηκε')
    await close()
  })

  // The header of ekfyseosfyteias's has no cart: its one is the phone's tab.
  it.each([
    { width: 1280, bar: 'header' },
    { width: 390, bar: 'nav' },
  ].filter(({ bar }) => bar === 'nav' || design !== 'ekfyseosfyteias'))('gives the focus back to the cart of the $bar, though the press gave it none, and keeps the place on the page', async ({ width, bar }) => {
    const { page, close } = await openAt(design, 'cta_banner_cart')
    await page.setViewportSize({ width, height: 500 })
    await page.evaluate(() => {
      // What Safari does: a press focuses no button.
      document.addEventListener('mousedown', event => event.preventDefault(), { capture: true })
      document.getElementById('main-content')!.style.minHeight = '3000px'
      window.scrollTo({ top: 300, behavior: 'instant' })
    })
    const control = page.locator(`${bar} button:visible`).and(page.getByRole('button', { name: /^Καλάθι/ }))

    // Where it stands on the screen: Playwright's own click scrolls the page first.
    const { x, y, width: wide, height: high } = (await control.boundingBox())!
    const stood = await page.evaluate(() => window.scrollY)
    await page.mouse.click(x + wide / 2, y + high / 2)
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })

    await vi.waitFor(async () => expect(await control.evaluate(element => element === document.activeElement)).toBe(true))
    expect(stood).toBeGreaterThan(250)
    expect(await page.evaluate(() => window.scrollY)).toBe(stood)
    await close()
  })

  it('adds its product once, however fast it is pressed again', async () => {
    let asked = 0
    let release!: () => void
    const held = new Promise<void>(resolve => release = resolve)
    const { page, close } = await openAt(design, 'cta_banner_cart', page => page.route('**/api/cart/items', async (route) => {
      asked += 1
      await held
      await route.continue()
    }))

    // Both presses are over before the first is answered.
    await own(page).dblclick()
    release()

    await page.getByRole('dialog').waitFor()
    expect(asked).toBe(1)
    await close()
  })

  it.each([
    { width: 1280, removeButton: false },
    { width: 1280, removeButton: true },
    { width: 390, removeButton: false },
    { width: 390, removeButton: true },
  ])('adds by keyboard and gives the focus back after Escape at $width px, its button gone: $removeButton', async ({ width, removeButton }) => {
    const { page, close } = await openAt(design, 'cta_banner_cart')
    await page.setViewportSize({ width, height: 800 })
    const before = added.length
    expect(await own(page).getAttribute('aria-label')).toMatch(/^Κείμενο \d+: Προϊόν 2$/)

    await own(page).focus()
    await page.keyboard.press('Space')

    await page.getByRole('dialog').waitFor()
    expect(added.slice(before)).toContainEqual(expect.objectContaining({ product: 2, quantity: 1 }))
    if (removeButton) await own(page).evaluate(button => button.remove())
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    const target = removeButton ? page.locator('#main-content') : own(page)
    await vi.waitFor(async () => expect(await target.evaluate(element => element === document.activeElement)).toBe(true))
    await close()
  })

  it('says a sold-out product is unavailable, and takes no press', async () => {
    const { page, close } = await openAt(design, 'cta_banner_cart')
    await page.goto(storefront.url(design, sectionPath('cta_banner_sold_out')))
    await answering(page)

    expect([await own(page).textContent().then(text => text?.trim()), await own(page).isDisabled()]).toEqual(['Μη διαθέσιμο', true])
    await close()
  })

  it('asks a guest who saves a product to sign in', async () => {
    const { page, close } = await openAt(design, 'cta_banner_favourites')
    expect(await own(page).getAttribute('aria-pressed')).toBe('false')

    await own(page).click()

    await page.getByRole('dialog').locator('input[type=email], input[autocomplete*=email], input[autocomplete*=username]').first().waitFor()
    await close()
  })
})

it('drew every page from what a store has', () => {
  // The signed-in reads of a cart line or a sign-in are no part of these pages.
  expect([...faults].filter(fault => fault.includes('/builder/') || fault.includes('hydration'))).toEqual([])
})
