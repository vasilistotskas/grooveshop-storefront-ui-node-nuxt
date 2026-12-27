import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DESIGNS, browserStoreUpstream } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A picture of a section asks for a file at least as wide as it is drawn: the
 * browser picks one by the width `sizes` promises, before it knows the page's
 * layout, so a promise below the real width is a soft picture.
 */
const COLUMNS = [1, 2, 3, 4]
const DRAWN: Record<string, { section: string, settings: Record<string, unknown> }> = Object.fromEntries([
  ...COLUMNS.flatMap(columns => ['features-grid-cards', 'features-grid-cards-framed', 'features-grid-cards-uneven', 'features-grid-cards-magazine', 'features-grid-cards-magazine-uneven']
    .map(section => [`${section}, ${columns} columns`, { section, settings: { columns } }] as const)),
  ['a hero\'s picture beside its copy', { section: 'hero-banner-split', settings: {} }],
  ['a picture beside its text, whole', { section: 'media-text', settings: { imageFit: 'whole' } }],
  ['a picture under its text', { section: 'media-text', settings: { imageBelow: true } }],
  ['a picture under its text, whole', { section: 'media-text', settings: { imageBelow: true, imageFit: 'whole' } }],
  ['a picture beside its text, whole, magazine', { section: 'media-text-magazine', settings: { imageFit: 'whole' } }],
  ['a picture under its text, magazine', { section: 'media-text-magazine', settings: { imageBelow: true } }],
  ['a picture under its text, whole, magazine', { section: 'media-text-magazine', settings: { imageBelow: true, imageFit: 'whole' } }],
])
const names = Object.keys(DRAWN)
/** Inside each range of the image breakpoints, where a section changes its columns and at its widest. */
const WIDTHS = [390, 639, 700, 900, 1023, 1100, 1279, 1300, 1535, 1700]

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const drawn = DRAWN[names[Number(url.pathname.match(/\/builder\/published\/drawn-(\d+)$/)?.[1])]!]
      if (!drawn) return browserStoreUpstream(req, res, url)
      // The page of the section, with the settings of this one.
      const end = res.end.bind(res)
      res.end = ((body: string) => {
        const answer = JSON.parse(String(body)) as { page: { sections: { section: { settings: object } } } }
        Object.assign(answer.page.sections.section.settings, drawn.settings)
        return end(JSON.stringify(answer))
      }) as typeof res.end
      const section = new URL(url)
      section.pathname = url.pathname.replace(/drawn-\d+$/, `section-${drawn.section}`)
      browserStoreUpstream(req, res, section)
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('the pictures of the design %s', (design) => {
  it.each(names)('are promised no narrower than they are drawn: %s', async (name) => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', reducedMotion: 'reduce' })
    await page.goto(storefront.url(design, `/drawn-${names.indexOf(name)}`))
    const picture = page.locator('#main-content section img[sizes]').first()
    await picture.waitFor({ state: 'attached' })
    const soft: string[] = []
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      const { drawn, promised } = await picture.evaluate((image: HTMLImageElement) => {
        const size = image.sizes.split(',').map(entry => /^(\(.*\))?\s*(\S+)$/.exec(entry.trim())!).find(([, media]) => !media || matchMedia(media).matches)![2]!
        return { drawn: image.getBoundingClientRect().width, promised: size.endsWith('vw') ? window.innerWidth * parseFloat(size) / 100 : parseFloat(size) }
      })
      if (promised < drawn - 1) soft.push(`${width}px: drawn ${Math.round(drawn)}, promised ${Math.round(promised)}`)
    }
    await page.close()

    expect(soft).toEqual([])
  })
})
