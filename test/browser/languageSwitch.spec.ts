import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream, signIn } from './accountStore'
import { DESIGNS, designOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A shopper with a saved language who chooses another before the page knows
 * them (#965): the page stays in the one they chose, which is saved once, and
 * the saved one never takes them back while it is.
 */
type Language = 'el' | 'en'
let storefront: Storefront
/** What each store's Django holds of the shopper: English, until they choose. */
const saved = {} as Record<Design, { language: Language, writes: Language[] }>
/** Lets Django answer a write, by store. */
const accepts = {} as Record<Design, PromiseWithResolvers<boolean>>

beforeAll(async () => {
  for (const design of DESIGNS) {
    saved[design] = { language: 'en', writes: [] }
    accepts[design] = Promise.withResolvers()
  }
  storefront = await startStorefront({
    upstream: async (req, res, url) => {
      const account = saved[designOf(String(req.headers['x-forwarded-host']))!]
      if (!account || !/\/user\/account\/\d+$/.test(url.pathname)) return accountStoreUpstream(req, res, url)
      if (req.method === 'PATCH') {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        const language = /\b(el|en)\b/.exec(Buffer.concat(chunks).toString().split(/language_?code/i)[1] ?? '')![1] as Language
        account.writes.push(language)
        if (!await accepts[designOf(String(req.headers['x-forwarded-host']))!].promise) return sendJson(res, { detail: 'Not now.' }, 503)
        account.language = language
      }
      sendJson(res, makeUserDetails({ id: 9, country: 'GR', languageCode: account.language }))
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

/** Chooses Greek, as each design has the choice. */
const CHOOSE: Record<Design, (page: Page) => Promise<void>> = {
  default: fromList,
  webside: fromList,
  ekfyseosfyteias: page => page.getByRole('link', { name: 'EL, Ελληνικά' }).filter({ visible: true }).first().click(),
}
async function fromList(page: Page) {
  const list = page.getByRole('button', { name: /Change language/ }).filter({ visible: true }).first()
  await list.click()
  await page.getByRole('option', { name: /^el$|Ελληνικά/i }).first().click()
}

describe.concurrent.each(DESIGNS)('the language chosen early in the design %s', (design) => {
  it('stays, and is saved once, though the account still says the other', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 } })
    await signIn(visitor, storefront.url(design, '/'))
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const session = Promise.withResolvers()
    await page.route('**/api/_auth/session', async (route) => {
      await session.promise
      await route.continue()
    })
    const opened: string[] = []
    page.on('framenavigated', () => {
      const { pathname } = new URL(page.url())
      if (pathname !== opened.at(-1)) opened.push(pathname)
    })
    await page.goto(storefront.url(design, '/en/blog'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await CHOOSE[design](page)
    await page.waitForURL(url => url.pathname === '/blog')

    // The save is under way when the account's own language is looked at: after the cart, the last thing a sign-in reads.
    const written = page.waitForRequest(request => request.method() === 'PATCH')
    const cart = page.waitForResponse(response => new URL(response.url()).pathname === '/api/cart' && response.ok())
    session.resolve(true)
    await written
    await cart
    accepts[design].resolve(true)
    await page.waitForFunction(() => window.useNuxtApp!().payload.state['$snuxt-session']?.user?.languageCode === 'el')

    expect(opened).toEqual(['/en/blog', '/blog'])
    expect(saved[design]).toEqual({ language: 'el', writes: ['el'] })
    await visitor.close()
  }, 40000)
})
