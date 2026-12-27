import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Locator } from 'playwright-core'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * One rule between two sections of a page, where each used to draw its own
 * (two lines with webside's gap between them, one of double weight elsewhere):
 * on the store's page and on the editor's preview, which draws each section in
 * a box. The bold newsletter is a band between rules on a desk and a card without
 * any on a phone, so what follows it there has the rule above it. In webside's
 * design it stands with other bands of the page's width, apart from the one above.
 */
const text = (words: string): BuilderNode => ({ type: 'rich_text@1', settings: { content: `<p>${words}</p>` } })
const products = (heading: string): BuilderNode => ({ type: 'products_grid@5', settings: { look: 'bold', surface: 'muted', heading, products: { mode: 'filter', ordering: 'mostViewed', limit: 4 } } })
/** A band with rules that stands right beside the newsletter in this design. */
const BESIDE_NEWS: Record<Design, (words: string) => BuilderNode> = { default: text, webside: products, ekfyseosfyteias: text }
const pageOf = (design: Design): BuilderDocument => ({
  sections: {
    first: text('Πρώτη'),
    second: text('Δεύτερη'),
    // What a visitor looked at: nothing yet.
    nothing: { type: 'recently_viewed@2', settings: {} },
    third: text('Τρίτη'),
    unruled: { type: 'stats_strip@2', settings: {}, blocks: { stat: { type: 'stat@1', settings: { value: '24', label: 'ώρες' } } }, blockOrder: ['stat'] },
    fourth: text('Τέταρτη'),
    room: { type: 'spacer@1', settings: { height: 'md' } },
    fifth: BESIDE_NEWS[design]('Πέμπτη'),
    news: { type: 'newsletter_signup@3', settings: { look: 'bold', heading: 'Νέα' } },
    last: BESIDE_NEWS[design]('Τελευταία'),
  },
  order: ['first', 'second', 'nothing', 'third', 'unruled', 'fourth', 'room', 'fifth', 'news', 'last'],
})

let storefront: Storefront
beforeAll(async () => {
  for (const design of DESIGNS) Object.assign(editedPage(design, 'about'), { revision: 1, draft: pageOf(design), published: pageOf(design) })
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The rules above and below each band of text, of products and the newsletter, in pixels. */
const rules = (main: Locator) => main.locator('section:has(.article, h2):not(:has(section))').evaluateAll(bands => bands.map((band) => {
  const { borderTopWidth, borderBottomWidth } = getComputedStyle(band)
  return `${(band.querySelector('h2') ?? band).textContent!.trim()} ${borderTopWidth} ${borderBottomWidth}`
}))
/** Waits as long as a page may take to settle: the server holds a place for what only a browser knows, such as what was looked at. */
const SETTLES = { timeout: 15000, interval: 100 }
const ONE_BETWEEN = ['Πρώτη 1px 1px', 'Δεύτερη 0px 1px', 'Τρίτη 0px 1px', 'Τέταρτη 1px 1px', 'Πέμπτη 1px 1px']
const onADesk = (design: Design) => [...ONE_BETWEEN, `Νέα ${design === 'webside' ? '1px' : '0px'} 1px`, 'Τελευταία 0px 1px']
const ON_A_PHONE = [...ONE_BETWEEN, 'Νέα 0px 0px', 'Τελευταία 1px 1px']

describe.each(DESIGNS)('the sections of a page in the design %s', (design) => {
  it.each([
    { on: 'a desk', width: 1280, expected: onADesk(design) },
    { on: 'a phone', width: 390, expected: ON_A_PHONE },
  ])('have one rule between two neighbours, and one on each side of a section without its own or of a spacer, on $on', async ({ width, expected }) => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', viewport: { width, height: 900 } })
    await page.goto(storefront.url(design, '/about'))

    await page.getByText('ώρες').waitFor()
    await vi.waitFor(async () => expect(await rules(page.locator('#main-content'))).toEqual(expected), SETTLES)
    await page.close()
  })

  it('have the same on the editor\'s preview, on a screen that fits a desk\'s page beside its panes', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1920, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:about'))

    const preview = page.frameLocator('iframe').locator('#main-content')
    await preview.getByText('ώρες').waitFor()
    await vi.waitFor(async () => expect(await rules(preview)).toEqual(onADesk(design)), SETTLES)
    await visitor.close()
  })
})
