import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ARTICLE_END, ARTICLE_START, AUTHOR, BLOG_PAGES, CATEGORY_FOOTER, WIDE_TEXTS, blogStoreUpstream } from './blogStore'
import type { BlogPage } from './blogStore'
import { HERO_HEADING, SAVED, STORE_TEXT } from './listingStore'
import { VIEWPORTS, openLive, widthOf } from './sectionsBelow'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Nothing a store saves, and nothing that fails, takes the posts off a page of
 * the blog, or the article off its own; and an article with sections published
 * before the page had an anchor reads as it did.
 */
let storefront: Storefront
/** The same with a hero that fails as its heading says. */
let faulty: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: blogStoreUpstream })
  faulty = await startStorefront({ preload: new URL('./faultySection.mjs', import.meta.url), upstream: blogStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
  await faulty?.stop()
})

const NAMES = Object.keys(BLOG_PAGES) as BlogPage[]
const RECORDS: readonly BlogPage[] = ['blog-category', 'blog-author', 'blog-post']
const heading = (design: Design, page: BlogPage) => ({
  'blog': design === 'ekfyseosfyteias' ? 'Δράσεις' : 'Blog',
  'blog-category': 'Οδηγοί',
  'blog-categories': 'Κατηγορίες',
  'blog-author': AUTHOR,
  'blog-post': 'Άρθρο 1',
})[page]

/** The first record each page links to in its list, and how many: what it is for. */
const listed = (page: Page, kind: 'post' | 'category') => page.locator('main#main-content').evaluate((main, kind) =>
  [...new Set([...main.querySelectorAll('a[href]')].flatMap(link => link.getAttribute('href')!.match(new RegExp(`/blog/${kind}/(\\d+)/`))?.[1] ?? []))].map(Number), kind)

/** What a visitor and a search engine get of a page before a script runs. */
async function whole(page: Page, name: BlogPage) {
  const main = page.locator('main#main-content')
  const text = await main.innerText()
  return {
    headings: (await page.locator('h1').allInnerTexts()).map(words => words.replace(/\s*\(\d+\)$/, '').trim()),
    // A post links to its related ones, as many as the design shows.
    posts: name === 'blog-post' ? [] : (await listed(page, 'post')).slice(0, 2),
    categories: name === 'blog-categories' ? await listed(page, 'category') : [],
    article: [ARTICLE_START, ARTICLE_END].map(words => text.split(words).length - 1),
    footers: await main.getByRole('heading', { name: CATEGORY_FOOTER }).count(),
    storeTexts: await main.getByText(STORE_TEXT).count(),
  }
}
const OWN: Record<BlogPage, Pick<Awaited<ReturnType<typeof whole>>, 'posts' | 'categories' | 'article' | 'footers'>> = {
  'blog': { posts: [1, 2], categories: [], article: [0, 0], footers: 0 },
  'blog-category': { posts: [1, 2], categories: [], article: [0, 0], footers: 1 },
  'blog-categories': { posts: [], categories: [1, 2, 3], article: [0, 0], footers: 0 },
  'blog-author': { posts: [1, 2], categories: [], article: [0, 0], footers: 0 },
  'blog-post': { posts: [], categories: [], article: [1, 1], footers: 0 },
}
/** The pages no cache may keep: a read or a section failed while the server drew them. */
const NOT_KEPT = ['unreadable', 'strangers', 'fails-setup', 'fails-await', 'fails-render']
const refused = () => [...faults].filter(fault => fault.includes('validation:response'))
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const waited = { timeout: 20000, interval: 100 }

/** The words of a page from top to bottom, as they stand on the screen. */
async function order(page: Page, words: readonly string[]) {
  const main = page.locator('main#main-content')
  const tops = await Promise.all(words.map(async text => (await main.getByText(text, { exact: true }).last().boundingBox())!.y))
  return words.toSorted((a, b) => tops[words.indexOf(a)]! - tops[words.indexOf(b)]!)
}

describe.concurrent.each(DESIGNS)('in the design %s', (design) => {
  describe.each(NAMES)('%s', (name) => {
    it.each(SAVED)('has what it is for as the server sends it, for a store whose page is "%s"', async (saved) => {
      const store = saved.startsWith('fails-') ? faulty : storefront
      const context = await store.browser.newContext({ javaScriptEnabled: false })
      const page = await context.newPage()
      const response = await page.goto(store.url(design, BLOG_PAGES[name].address, saved))
      // A hero above has the page's h1, and takes it along when it fails; a record's page keeps its own.
      const underHero = !RECORDS.includes(name) && (saved === 'below' || saved === 'heroes' || saved.startsWith('fails-'))
      expect({ status: response!.status(), kept: response!.headers()['cache-control'] !== 'private, no-store', ...await whole(page, name) }).toEqual({
        status: 200,
        kept: !NOT_KEPT.includes(saved),
        headings: !underHero ? [heading(design, name)] : !saved.startsWith('fails-') ? [HERO_HEADING] : [],
        storeTexts: ['never', 'unreadable', 'empty', 'asis'].includes(saved) ? 0 : 1,
        ...OWN[name],
      })
      expect(refused()).toEqual([])
      await context.close()
    })

    it.each([
      ['answers 500', false, 500],
      ['is still on its way for a while', true, 200],
      ['is an older server\'s, which knows no such page', false, 200],
    ] as const)('has what it is for after a move inside the store when the read of its sections %s', async (_what, held, status) => {
      const page = await storefront.browser.newPage()
      const answer = Promise.withResolvers<undefined>()
      if (!held) answer.resolve(undefined)
      // The page's payload holds its sections already: without it the browser reads them itself.
      await page.route('**/_payload.json*', route => route.fulfill({ status: 404 }))
      await page.route(`**/api/builder/pages/${name}*`, async (route) => {
        await answer.promise
        await route.fulfill({ status, json: { page: null } })
      })
      await page.goto(storefront.url(design, '/contact', 'never'))
      await live(page)
      const asked = page.waitForRequest(`**/api/builder/pages/${name}*`)
      await page.evaluate(path => void window.useNuxtApp!().$router.push(path), BLOG_PAGES[name].address)
      await asked
      // Until the answer is there the page left stays, never an empty one.
      expect(!held || await page.locator('#main-content form').count() > 0).toBe(true)
      answer.resolve(undefined)
      await vi.waitFor(async () => expect((await whole(page, name)).headings).toEqual([heading(design, name)]), waited)
      await vi.waitFor(async () => expect(await whole(page, name)).toMatchObject({ categories: OWN[name].categories, article: OWN[name].article, footers: OWN[name].footers }), waited)
      await page.close()
    })
  })

  it.each(['blog', 'blog-category', 'blog-author'] as const)('pages %s, and the way back is the page before', async (name) => {
    const page = await storefront.browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(storefront.url(design, BLOG_PAGES[name].address, 'without'))
    await live(page)
    const first = await listed(page, 'post')
    await page.locator('main#main-content a[href*="page=2"]').first().click()
    await vi.waitFor(async () => expect((await listed(page, 'post')).filter(id => first.includes(id))).toEqual([]), waited)
    await page.goBack()
    await vi.waitFor(async () => expect(await listed(page, 'post')).toEqual(first), waited)
    await page.close()
  })

  it.each([
    // Its own text, and the sections above it, inside it and below it.
    ['blog-post', 4],
    // What the author says of themselves.
    ['blog-author', 1],
  ] as const)('has the page "%s" no wider than a phone, whatever a store\'s texts hold', async (name, tables) => {
    const context = await storefront.browser.newContext({ viewport: VIEWPORTS.phone })
    const page = await openLive(context, storefront.url(design, BLOG_PAGES[name].address, WIDE_TEXTS))
    await vi.waitFor(async () => expect(await widthOf(page)).toEqual({ over: 0, tables }), waited)
    await context.close()
  })

  it.each([
    ['was-below', [ARTICLE_START, ARTICLE_END, 'Ζώνη κάτω από το άρθρο', STORE_TEXT]],
    ['was-inside', [ARTICLE_START, 'Μέσα στο άρθρο', ARTICLE_END]],
    ['was-both', [ARTICLE_START, 'Μέσα στο άρθρο', ARTICLE_END, 'Ζώνη κάτω από το άρθρο', STORE_TEXT]],
  ] as const)('keeps the sections of an article published before it had an anchor in their places: %s', async (saved, words) => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, BLOG_PAGES['blog-post'].address, saved))
    await live(page)
    await vi.waitFor(async () => expect(await order(page, words)).toEqual(words), waited)
    expect((await page.locator('h1').allInnerTexts()).map(text => text.trim())).toEqual(['Άρθρο 1'])
    await page.close()
  })
})
