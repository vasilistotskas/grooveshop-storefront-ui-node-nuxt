import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PAGE_ANCHORS } from '../../shared/utils/staticLayoutRoutes'
import type { TemplatePageType } from '../../shared/utils/staticLayoutRoutes'
import { STORE_TEXT, savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { DESIGNS, browserStoreUpstream, sendSavedPage, wordOf } from './store'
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
      if (!page) return browserStoreUpstream(req, res, url)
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
