import { devices } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeBlogCategoryDetail, makeBlogPost, makeBlogPostDetail } from '../fixtures/blog'
import { sendJson } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A post is as wide as the window it is read in, whatever row of related posts
 * stands under it (WCAG 1.4.10). The server knows a computer from a phone and
 * not how narrow its window is, so it sends a computer the wide cards, and they
 * stay until the row is scrolled to and wakes up.
 */
const POST = '/blog/post/1/post-1'
const PICTURE = { mainImagePath: 'media/blog/uploads/picture.jpg', mainImageWidth: 1600, mainImageHeight: 900 }
const RELATED = [2, 3, 4, 5, 6, 7, 8].map(id => makeBlogPost({ id, ...PICTURE }))
// Long, so the row is far under the first screen and still asleep as the page opens.
const BODY = `<p>${'Κείμενο του άρθρου που διαβάζεται ώς το τέλος. '.repeat(200)}</p>`
const READS: Record<string, unknown> = {
  '/blog/post/1': makeBlogPostDetail({ id: 1, ...PICTURE, category: makeBlogCategoryDetail({ id: 1 }), translations: { el: { title: 'Άρθρο 1', subtitle: '', body: BODY } } }),
  '/blog/post/1/related_posts': RELATED,
  '/blog/post/1/comments': { count: 0, links: { next: null, previous: null }, totalPages: 1, pageSize: 10, pageTotalResults: 0, page: 1, results: [] },
  '/blog/post/1/update_view_count': { viewsCount: 1 },
}

const { defaultBrowserType: _, ...phone } = devices['iPhone 15']!
const VISITORS = {
  'a phone': { ...phone, viewport: { width: 390, height: 844 } },
  'a computer': { viewport: { width: 390, height: 844 } },
  'a computer, just under the desktop look': { viewport: { width: 767, height: 900 } },
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const answer = READS[url.pathname.replace('/api/v1', '')]
      if (answer) sendJson(res, answer)
      else browserStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('a post with related posts, in the design %s', (design) => {
  it.each(Object.entries(VISITORS))('is as wide as the window of %s', async (_visitor, options) => {
    const context = await storefront.browser.newContext(options)
    const page = await context.newPage()
    await page.goto(storefront.url(design, POST))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    const width = () => page.evaluate(() => document.documentElement.scrollWidth)

    // As it opens, and once the row is awake.
    const opened = await width()
    await page.locator('main a[href*="/blog/post/2/"]').first().scrollIntoViewIfNeeded()
    expect([opened, await width()]).toEqual([options.viewport.width, options.viewport.width])
    await context.close()
  })
})
