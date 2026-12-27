import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
import { makeCart } from '../fixtures/cart'
import { acsHomeDeliveryOption, boxNowLockerOption } from '../fixtures/shippingOptions'
import { sendJson } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, hostOf, sendSavedPage } from './store'
import type { Design } from './store'
import { chunkOf, holdBack, isComponentChunk, keepNothing, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What somebody typed stays when a script of the page is lost, or a newer build
 * is out, for as long as it is of use to them: the page went live, and the form
 * with it, whichever script is missing (`plugins/chunk-reload.client.ts`). They
 * are told that a part did not load. A page that could not start, or whose form
 * is what was lost, loads again. A connection that is gone puts that off until it is
 * back, and a browser that cannot note that it loaded a page again never does.
 */
const FORM = 'components/Storefront/TemplatePage.vue'
const SECTION = 'components/PageSection/MediaText.vue'
const OTHER_SECTION = 'components/PageSection/CtaBanner.vue'
const EMAIL = 'shopper@example.com'
const NOTICE = 'Ένα μέρος της σελίδας δεν φορτώθηκε'
const RELOAD = 'Νέα φόρτωση'

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (url.pathname.endsWith('/shipping/options')) return sendJson(res, [acsHomeDeliveryOption(), boxNowLockerOption()])
      if (url.pathname.endsWith('/builder/published/gift-cards')) {
        return sendSavedPage(res, 'gift-cards', { buy: { type: 'gift_card_purchase@1', settings: {} }, text: { type: 'rich_text@1', settings: { content: '<p>Κείμενο</p>' } } })
      }
      if (!url.pathname.endsWith('/builder/published/contact')) return browserStoreUpstream(req, res, url)
      sendSavedPage(res, 'contact', {
        form: { type: 'contact_form@1', settings: {} },
        media: { type: 'media_text@1', settings: { title: 'Το κατάστημά μας' } },
        banner: { type: 'cta_banner@1', settings: { title: 'Ένα πανό' } },
      })
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const field = (page: Page) => page.locator('main form').first().locator('input[type=email]').first()
const notice = (page: Page) => page.getByText(NOTICE, { exact: true })

/** Loses the script `chunk` the first `times` it is asked for on a page of `visitor`, once `when` is over. */
async function lose(visitor: BrowserContext, chunk: string, { times = Infinity, when }: { times?: number, when?: Promise<unknown> } = {}): Promise<void> {
  let lost = 0
  await visitor.route(`**${chunk}`, async (route) => {
    await when
    return lost++ < times ? route.abort() : route.fallback()
  })
}

/** A page of `visitor` that counts how often it was loaded. */
async function counted(visitor: BrowserContext) {
  const page = await visitor.newPage()
  page.setDefaultTimeout(15_000)
  let loads = 0
  page.on('domcontentloaded', () => loads++)
  return { page, loads: () => loads }
}

/** Opens the page with the form and types in it before any of its scripts is there; `go` lets them come. */
async function typedEarly(visitor: BrowserContext, design: Design) {
  const { promise, resolve } = Promise.withResolvers<true>()
  await visitor.route('**/_nuxt/*.js', async (route) => {
    await promise
    await route.fallback()
  })
  const { page, loads } = await counted(visitor)
  await page.goto(storefront.url(design, '/contact'), { waitUntil: 'commit' })
  await field(page).pressSequentially(EMAIL)
  return { page, loads, go: () => resolve(true) }
}

/** A script the app starts from: the first asked for after the entry. */
async function startScript(visitor: BrowserContext, design: Design): Promise<string> {
  const { page } = await counted(visitor)
  const scripts: string[] = []
  page.on('request', request => request.resourceType() === 'script' && scripts.push(new URL(request.url()).pathname))
  await page.goto(storefront.url(design, '/contact'))
  await live(page)
  await page.close()
  const start = scripts[1]!
  expect(isComponentChunk(start)).toBe(false)
  return start
}

describe.concurrent.each(DESIGNS)('what is typed in the design %s', (design) => {
  const visitorOf = (options = {}) => storefront.browser.newContext({ locale: 'el-GR', ...options })

  it('stays when a section\'s script is lost while others are still on their way', async () => {
    const visitor = await visitorOf()
    const { arrives } = await holdBack(visitor, OTHER_SECTION)
    await lose(visitor, chunkOf(SECTION))
    const { page, loads, go } = await typedEarly(visitor, design)
    const reported = page.waitForRequest(request => request.url().endsWith('/api/_evlog/ingest') && Boolean(request.postData()?.includes('chunk-error')))
    go()
    await reported
    arrives()
    await live(page)
    await notice(page).waitFor()
    expect([loads(), await field(page).inputValue(), await page.getByText('Το κατάστημά μας').count()]).toEqual([1, EMAIL, 1])
    await visitor.close()
  })

  it('goes with a page whose form lost its script: that page loads again, and works', async () => {
    const visitor = await visitorOf()
    await lose(visitor, chunkOf(FORM), { times: 1 })
    const { page, loads, go } = await typedEarly(visitor, design)
    go()
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    await live(page)
    expect([await page.locator('main form').count(), await notice(page).count()]).toEqual([1, 0])
    await visitor.close()
  })

  it('goes with a page that could not start: that page loads again', async () => {
    const visitor = await visitorOf()
    const start = await startScript(visitor, design)
    await lose(visitor, start, { times: 1 })
    const { page, loads, go } = await typedEarly(visitor, design)
    go()
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    await live(page)
    await visitor.close()
  })

  // A page's body is of our own making; a layout, and a `<Lazy…>` component as the saved page is, are of Nuxt's.
  it.each([
    ['the page\'s body', '/contact', FORM],
    // webside's sign-in stands in the layout every page comes with.
    ...(design === 'webside' ? [] : [['the layout', '/account/login', 'layouts/auth-split.vue'] as const]),
    ['a saved page', '/gift-cards', 'components/Storefront/SavedPage.vue'],
  ] as const)('is never taken off the page by a script that is lost once and then comes: what the server drew stays, of %s', async (_part, path, script) => {
    const partsOf = async (page: Page) => [await page.locator('main form').count(), await page.locator('h1').count()]
    const reader = await visitorOf({ javaScriptEnabled: false })
    const sent = await reader.newPage()
    await sent.goto(storefront.url(design, path))
    const drawn = await partsOf(sent)
    expect(drawn).not.toContain(0)
    await reader.close()
    const visitor = await visitorOf()
    const { page, loads } = await counted(visitor)
    let asked = 0
    // Lost on both loads, and there when it is asked for a second time on one page.
    page.on('domcontentloaded', () => {
      asked = 0
    })
    await visitor.route(`**${chunkOf(script)}`, route => asked++ === 0 ? route.abort() : route.fallback())
    await page.goto(storefront.url(design, path))
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    await live(page)
    await notice(page).waitFor()
    expect([await partsOf(page), asked]).toEqual([drawn, 1])
    await visitor.close()
  })

  it.each([['the app starts from', 'start'], ['of the form', 'form']])('is lost with a page that lost a script %s while the connection was gone: that page loads again once it is back', async (_script, which) => {
    const visitor = await visitorOf()
    const script = which === 'start' ? await startScript(visitor, design) : chunkOf(FORM)
    const { promise, resolve } = Promise.withResolvers<true>()
    await lose(visitor, script, { times: 1, when: promise })
    const { page, loads, go } = await typedEarly(visitor, design)
    // All but the one are there when the connection goes.
    const open = new Set<string>()
    page.on('request', request => request.resourceType() === 'script' && open.add(request.url()))
    page.on('requestfinished', request => open.delete(request.url()))
    go()
    await vi.waitFor(() => expect([...open].map(url => new URL(url).pathname)).toEqual([script]), { timeout: 10_000 })
    await visitor.setOffline(true)
    const lost = page.waitForEvent('requestfailed', request => request.url().endsWith(script))
    resolve(true)
    await lost
    expect(loads()).toBe(1)
    await visitor.setOffline(false)
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    await live(page)
    expect(await page.locator('main form').count()).toBe(1)
    await visitor.close()
  })

  it('stays, and the page is not loaded again and again, in a browser that keeps nothing', async () => {
    const visitor = await visitorOf()
    await keepNothing(visitor)
    await lose(visitor, chunkOf(FORM))
    const { page, loads, go } = await typedEarly(visitor, design)
    go()
    await live(page)
    await notice(page).waitFor()
    expect([loads(), await field(page).inputValue()]).toEqual([1, EMAIL])
    await visitor.close()
  })

  it('stays with a notice that is of this page alone: the next one misses nothing', async () => {
    const visitor = await visitorOf()
    await lose(visitor, chunkOf(SECTION))
    const { page, loads, go } = await typedEarly(visitor, design)
    go()
    await notice(page).waitFor()
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/blog'))
    await notice(page).waitFor({ state: 'detached' })
    expect([loads(), new URL(page.url()).pathname, await page.getByText('Το κατάστημά μας').count()]).toEqual([1, '/blog', 0])
    await visitor.close()
  })

  // webside's sign-in stands in the layout every page comes with, and has a frame in it.
  const aroundSignIn = design === 'webside' ? 'components/variants/webside/Chrome/AuthFrame.vue' : 'layouts/auth-split.vue'

  it('is told of no more on the next page when what was lost is around the page, and leaves after the next one is there', async () => {
    const visitor = await visitorOf()
    await lose(visitor, chunkOf(aroundSignIn))
    const { page, loads } = await counted(visitor)
    await page.goto(storefront.url(design, '/account/login'))
    await notice(page).waitFor()
    expect(loads()).toBe(2)
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/blog'))
    // A frame in a layout that stays would hold no other page: that one is opened as a document.
    const opened = design === 'webside' ? 3 : 2
    await vi.waitFor(() => expect(loads()).toBe(opened), { timeout: 10_000 })
    await live(page)
    await notice(page).waitFor({ state: 'detached' })
    expect([loads(), new URL(page.url()).pathname, await page.locator('h1').count()]).toEqual([opened, '/blog', 1])
    await visitor.close()
  })

  it('is no reason for an empty page: a link to one that stands in what was lost opens it as a document', async () => {
    const visitor = await visitorOf()
    await lose(visitor, chunkOf(aroundSignIn), { times: 2 })
    const { page, loads } = await counted(visitor)
    await page.goto(storefront.url(design, '/account/login'))
    await notice(page).waitFor()
    expect(loads()).toBe(2)
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/account/signup'))
    await vi.waitFor(() => expect(loads()).toBe(3), { timeout: 10_000 })
    await live(page)
    expect([new URL(page.url()).pathname, await page.locator('main form').count(), await notice(page).count()]).toEqual(['/account/signup', 1, 0])
    await visitor.close()
  })

  it('stays when a newer build is out, and the next page they open brings it', async () => {
    const visitor = await visitorOf()
    const { page, loads } = await counted(visitor)
    await page.goto(storefront.url(design, '/contact'))
    await live(page)
    await field(page).pressSequentially(EMAIL)
    // As Nuxt tells of it, once.
    await page.evaluate(() => window.useNuxtApp!().callHook('app:manifest:update', undefined))
    await page.evaluate(() => window.useNuxtApp!().$router.push({ query: { from: 'here' } }))
    expect([loads(), await field(page).inputValue()]).toEqual([1, EMAIL])
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/blog'))
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    expect(new URL(page.url()).pathname).toBe('/blog')
    await visitor.close()
  })

  it('stays at the checkout when the lockers\' window lost its script, which is no payment error, and the button brings it', async () => {
    const visitor = await visitorOf()
    await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
    await lose(visitor, chunkOf(`components/${design === 'webside' ? 'variants/webside/' : ''}Checkout/GenericLockerPicker.vue`))
    const { page, loads } = await counted(visitor)
    await page.goto(storefront.url(design, '/checkout'))
    await live(page)
    await page.locator('input[autocomplete="email"]').fill(EMAIL)
    await page.locator('input[type="tel"]').fill('6912345678')
    await page.locator('input[autocomplete="given-name"]').fill('Νίκος')
    await page.locator('input[autocomplete="family-name"]').fill('Παπαδόπουλος')
    await page.locator(`button[form="${CHECKOUT_STEP_FORM_ID[CHECKOUT_STEP.details]}"]:visible`).click()
    await page.getByRole('radio', { name: /BOX NOW/ }).click()
    await notice(page).waitFor()
    expect([loads(), await page.getByText('Σφάλμα πληρωμής').count(), await page.getByRole('radio', { name: /BOX NOW/ }).isChecked()]).toEqual([1, 0, true])
    await page.getByRole('button', { name: RELOAD }).click()
    await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
    await visitor.close()
  })
})

it('a phone\'s menu that lost its script is told of, and opens after the button', async () => {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 390, height: 844 } })
  const { promise, resolve } = Promise.withResolvers<true>()
  await lose(visitor, chunkOf('components/Chrome/MobileMenu.vue'), { times: 1, when: promise })
  const { page, loads } = await counted(visitor)
  await page.goto(storefront.url('default', '/contact'))
  await live(page)
  await field(page).pressSequentially(EMAIL)
  resolve(true)
  await notice(page).waitFor()
  expect([loads(), await field(page).inputValue()]).toEqual([1, EMAIL])
  await page.getByRole('button', { name: RELOAD }).click()
  await vi.waitFor(() => expect(loads()).toBe(2), { timeout: 10_000 })
  await live(page)
  await page.getByRole('button', { name: 'Μενού', exact: true }).first().click()
  await page.getByRole('dialog').waitFor()
  await visitor.close()
})
