import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Locator } from 'playwright-core'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * One rule between two sections of a page, where each used to draw its own
 * (two lines with webside's gap between them, one of double weight elsewhere):
 * on the store's page and on the editor's preview, which draws each section in
 * a box.
 */
const text = (words: string): BuilderNode => ({ type: 'rich_text@1', settings: { content: `<p>${words}</p>` } })
const PAGE: BuilderDocument = {
  sections: {
    first: text('Πρώτη'),
    second: text('Δεύτερη'),
    // What a visitor looked at: nothing yet.
    nothing: { type: 'recently_viewed@2', settings: {} },
    third: text('Τρίτη'),
    unruled: { type: 'stats_strip@2', settings: {}, blocks: { stat: { type: 'stat@1', settings: { value: '24', label: 'ώρες' } } }, blockOrder: ['stat'] },
    fourth: text('Τέταρτη'),
    room: { type: 'spacer@1', settings: { height: 'md' } },
    last: text('Τελευταία'),
  },
  order: ['first', 'second', 'nothing', 'third', 'unruled', 'fourth', 'room', 'last'],
}

let storefront: Storefront
beforeAll(async () => {
  for (const design of DESIGNS) Object.assign(editedPage(design, 'about'), { revision: 1, draft: PAGE, published: PAGE })
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The rules above and below each band of text, in pixels. */
const rules = (main: Locator) => main.locator('section:has(> div > .article)').evaluateAll(bands => bands.map((band) => {
  const { borderTopWidth, borderBottomWidth } = getComputedStyle(band)
  return `${band.textContent!.trim()} ${borderTopWidth} ${borderBottomWidth}`
}))
/** Waits as long as a page may take to settle: the server holds a place for what only a browser knows, such as what was looked at. */
const SETTLES = { timeout: 15000, interval: 100 }
const ONE_BETWEEN = ['Πρώτη 1px 1px', 'Δεύτερη 0px 1px', 'Τρίτη 0px 1px', 'Τέταρτη 1px 1px', 'Τελευταία 1px 1px']

describe.each(DESIGNS)('the sections of a page in the design %s', (design) => {
  it('have one rule between two neighbours, and one on each side of a section without its own or of a spacer', async () => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', viewport: { width: 1280, height: 900 } })
    await page.goto(storefront.url(design, '/about'))

    await page.getByText('ώρες').waitFor()
    await vi.waitFor(async () => expect(await rules(page.locator('#main-content'))).toEqual(ONE_BETWEEN), SETTLES)
    await page.close()
  })

  it('have the same on the editor\'s preview', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:about'))

    const preview = page.frameLocator('iframe').locator('#main-content')
    await preview.getByText('ώρες').waitFor()
    await vi.waitFor(async () => expect(await rules(preview)).toEqual(ONE_BETWEEN), SETTLES)
    await visitor.close()
  })
})
