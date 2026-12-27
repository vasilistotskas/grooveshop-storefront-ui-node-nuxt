import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { accountStoreUpstream, signIn } from './accountStore'
import { DESIGNS } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A page the cache keeps is drawn for nobody, and who the visitor is comes
 * after it (#965). A signed-in shopper who presses the account link before
 * that reaches their account, and a guest the sign-in.
 */
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream: accountStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: {
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
} as const
type Device = keyof typeof DEVICES
/** Where a design has a link to the account: ekfyseosfyteias's header has none, its phone tab bar does. */
const WITH_LINK: Record<Design, Device[]> = { default: ['desktop', 'phone'], webside: ['desktop', 'phone'], ekfyseosfyteias: ['phone'] }

async function visitorOf(design: Design, device: Device, member: boolean) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', ...DEVICES[device] })
  if (member) await signIn(visitor, storefront.url(design, '/'))
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  return { visitor, page }
}
/** Holds what `page` asks at `address` until it is let go. */
async function held(page: Page, address: string) {
  const { promise, resolve } = Promise.withResolvers<true>()
  await page.route(address, async (route) => {
    await promise
    await route.continue()
  })
  return () => resolve(true)
}
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
/** The way to the account as a page drawn for nobody has it: the header's, or the phone's tab. */
const accountLink = (page: Page) => page.locator('a[href^="/account/login"]').filter({ visible: true }).first()
const addressOf = (page: Page) => {
  const { pathname, search } = new URL(page.url())
  return pathname + search
}

describe.concurrent.each(DESIGNS)('the account link of a cached page in the design %s', (design) => {
  describe.each(WITH_LINK[design])('on a %s', (device) => {
    it('takes a signed-in shopper to their account when they press it before the page is live', async () => {
      const { visitor, page } = await visitorOf(design, device, true)
      const letGo = await held(page, '**/_nuxt/*.js')
      await page.goto(storefront.url(design, '/blog'), { waitUntil: 'commit' })
      await accountLink(page).click({ noWaitAfter: true })
      letGo()
      await page.waitForURL(url => url.pathname !== '/blog')
      expect(addressOf(page)).toBe('/account')
      await visitor.close()
    }, 30000)

    it.each([[true, '/account'], [false, '/account/login?next=/blog']])('waits to know who pressed it while the session is read (signed in: %s), then opens %s', async (member, target) => {
      const { visitor, page } = await visitorOf(design, device, member)
      const letGo = await held(page, '**/api/_auth/session')
      const opened = new Set<string>()
      page.on('framenavigated', () => opened.add(addressOf(page)))
      await page.goto(storefront.url(design, '/blog'))
      await live(page)
      await accountLink(page).click()
      letGo()
      await page.waitForURL(url => url.pathname + url.search === target)
      // The sign-in page was never opened on the way to the account.
      expect([...opened]).toEqual(['/blog', target])
      await visitor.close()
    }, 30000)
  })

  it('takes a signed-in shopper at the sign-in page to the page of the account that asked for it', async () => {
    const { visitor, page } = await visitorOf(design, 'desktop', true)
    await page.goto(storefront.url(design, '/account/login?next=/account/orders'))
    expect(addressOf(page)).toBe('/account/orders')
    await visitor.close()
  }, 30000)
})
