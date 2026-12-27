import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fixtureUuid } from '../fixtures/product'
import { accountStoreUpstream } from './accountStore'
import { PAGE_LIMIT_MS, followRequests, inTime } from './inTime'
import { DESIGNS, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What the keyboard meets first on a page, whatever its layout: the link past
 * the header, then the accessibility toolbar's button in the design that has
 * one (#925). Who needs it should not have to pass the whole page for it.
 */
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream: accountStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const SKIP = 'Μετάβαση στο κύριο περιεχόμενο'
const TOOLBAR = 'Εργαλεία προσβασιμότητας'

/** `read` of the page at `path`, awake. */
const onPage = <T>(design: Design, path: string, read: (page: Page) => Promise<T>) =>
  inTime(`${design} ${path}`, PAGE_LIMIT_MS, async ({ at, open }) => {
    const visitor = await storefront.browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'el-GR' })
    try {
      // A cart of their own, so the checkout has something to sell.
      await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, 1), domain: hostOf(design), path: '/' }])
      const page = await visitor.newPage()
      followRequests(page, open)
      at('loading')
      await page.goto(storefront.url(design, path))
      at('waking up')
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      at('looking at it')
      return await read(page)
    }
    finally {
      await visitor.close()
    }
  })

describe.each(DESIGNS)('in the design %s', (design) => {
  it.each([
    ['the home page', '/'],
    ['the checkout', '/checkout'],
    ['the sign-in page', '/account/login'],
    // webside's has no header to go past.
    ...(design === 'webside' ? [] : [['a page that is not there', '/no-such-page']]),
  ] as [string, string][])('%s opens with the link past the header, then the toolbar\'s button where there is one', async (_page, path) => {
    const stops = await onPage(design, path, async (page) => {
      const named: string[] = []
      for (const _ of [1, 2]) {
        await page.keyboard.press('Tab')
        named.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent.trim()))
      }
      return named
    })
    expect(stops[0]).toBe(SKIP)
    expect(stops[1] === TOOLBAR).toBe(design === 'ekfyseosfyteias')
  })
})
