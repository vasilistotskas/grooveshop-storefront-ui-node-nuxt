import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makePendingFlowResponse } from '../fixtures/allauth'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream, signIn } from './accountStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Every page that takes a six-digit code shows its six boxes whole on a 320 px
 * phone (WCAG 1.4.10), in every design. The boxes are the theme's, so a page
 * with less room than the others is the one that shows them cut.
 */
const PHONE = { width: 320, height: 640 }
const GUEST = ['/account/verify-email', '/account/login/code/confirm']
const SIGNED_IN = ['/account/reauthenticate/code/confirm', '/account/2fa/reauthenticate/totp', '/account/2fa/totp/activate']

/** The store where a sign-in goes on to its second step. */
const TWO_STEP = 'two-step'
const NO_APP_YET = {
  status: 404,
  meta: { secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', totp_url: 'otpauth://totp/store', totp_svg: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>' },
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (url.pathname.endsWith('/account/authenticators/totp/svg')) return sendJson(res, NO_APP_YET, 404)
      if (req.method === 'POST' && url.pathname.endsWith('/auth/login') && String(req.headers['x-forwarded-host']).startsWith(`${TWO_STEP}.`)) {
        return sendJson(res, makePendingFlowResponse('mfa_authenticate', { types: ['totp'] }), 401)
      }
      accountStoreUpstream(req, res, url)
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

const hydrated = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

/** How far the page scrolls sideways, and its boxes: how many, the narrowest, and how many are not whole on the screen. */
async function boxesOn(page: Page) {
  const boxes = page.locator('main input[autocomplete="one-time-code"]')
  await boxes.nth(5).waitFor({ timeout: 8000 })
  return await boxes.evaluateAll((inputs) => {
    const { clientWidth, scrollWidth } = document.documentElement
    const drawn = inputs.map(input => input.getBoundingClientRect())
    return {
      sideways: scrollWidth - clientWidth,
      boxes: drawn.length,
      cut: drawn.filter(({ left, right }) => left < 0 || right > clientWidth).length,
      wideEnough: Math.min(...drawn.map(({ width }) => width)) >= 24,
    }
  })
}
const WHOLE = { sideways: 0, boxes: 6, cut: 0, wideEnough: true }

describe.concurrent.each(DESIGNS)('%s, on a 320 px phone', (design) => {
  it('shows six whole boxes on every page that takes a code', async () => {
    const found: Record<string, unknown> = {}
    const guest = await storefront.browser.newContext({ viewport: PHONE })
    const shopper = await storefront.browser.newContext({ viewport: PHONE })
    await signIn(shopper, storefront.url(design, '/'))
    for (const [visitor, paths] of [[guest, GUEST], [shopper, SIGNED_IN]] as const) {
      for (const path of paths) {
        const page = await visitor.newPage()
        await page.goto(storefront.url(design, path))
        await hydrated(page)
        found[path] = await boxesOn(page)
        await page.close()
      }
    }

    // The second step of a sign-in is reached from the first alone.
    const page = await guest.newPage()
    await page.goto(storefront.url(design, '/account/login', TWO_STEP))
    await hydrated(page)
    await page.locator('main input[type=email]').first().fill('shopper@example.com')
    await page.locator('main input[type=password]').first().fill('a-test-password')
    await page.locator('main button[type=submit]').first().click()
    await page.waitForURL('**/account/2fa/authenticate/totp*')
    found.twoStep = await boxesOn(page)

    expect(found).toEqual(Object.fromEntries([...GUEST, ...SIGNED_IN, 'twoStep'].map(path => [path, WHOLE])))
    await guest.close()
    await shopper.close()
  }, 60_000)

  it('writes the buttons of the sign-in page whole', async () => {
    const visitor = await storefront.browser.newContext({ viewport: PHONE })
    const page = await visitor.newPage()
    await page.goto(storefront.url(design, '/account/login'))
    await hydrated(page)

    const cut = await page.locator('main :is(a, button) [data-slot="label"]').evaluateAll(labels => labels
      .filter(label => label.scrollWidth > label.clientWidth)
      .map(label => label.textContent!.trim()))

    expect(cut).toEqual([])
    await visitor.close()
  }, 30_000)
})
