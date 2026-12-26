import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { BuilderNode } from '../../shared/types/builder'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { DESIGNS, DRESSED, browserStoreUpstream, documentOf, pageSections, sendSavedPage } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A section's own buttons on a phone (#922): as long as the editor lets a label
 * be, in every section and look that has one, a button keeps to its place and
 * shows all of its words, so no page scrolls sideways.
 */
const LONGEST = 100
/** What a section's button says, which starts with the section's id, so that each on the page can be told: words, or one word with no place to break. */
const LABELS: Record<string, (id: string) => string> = {
  'long-buttons': id => `${id} δείτε όλα τα προϊόντα της νέας συλλογής και βρείτε αυτό που ταιριάζει στο σπίτι σας `.padEnd(LONGEST, 'α').slice(0, LONGEST),
  'one-word-buttons': id => id.padEnd(LONGEST, 'Ηλεκτρο'),
}

/** What a section needs to show its button: the questions send a shopper to the store only while they have no subheading. */
const SHOWS: Record<string, Record<string, unknown>> = { faq: { subheading: undefined } }
/** Looks whose button has no words of the store's: one of a product that is sold out says so, and a picture alone has none. */
const WORDLESS = new Set(['cta_banner_sold_out', 'hero_carousel_pictures'])

/** Every section with a button of its own, as the library adds it and in each look of its own (`DRESSED`). */
function sectionsWithButtons(design: Design, labelOf: (id: string) => string): Record<string, BuilderNode> {
  const types = pageSections(design).map(({ type }) => type)
  const looks: [string, Partial<(typeof DRESSED)[string]>][] = [
    ...types.map((type): [string, typeof looks[number][1]] => [type, { type, settings: SHOWS[type] }]),
    ...Object.entries(DRESSED).filter(([name, { type }]) => types.includes(type) && !WORDLESS.has(name)),
  ]
  return Object.fromEntries(looks.flatMap(([name, look]) => {
    const id = name.replaceAll('_', '')
    const section = documentOf(look.type!, 'page', { ...look, parts: { ...look.parts, button: { ...look.parts?.button, label: labelOf(id) } } }, id).sections[id]!
    // The elements of a free section have a spec of their own.
    return look.type !== 'free_section' && JSON.stringify(section).includes('"type":"button@') ? [[id, section]] : []
  }))
}

const upstream: FakeDjangoHandler = (req, res, url) => {
  const labelOf = LABELS[url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] ?? '']
  const design = DESIGNS.find(name => String(req.headers['x-forwarded-host']).startsWith(name))
  if (labelOf && design) sendSavedPage(res, 'page', sectionsWithButtons(design, labelOf))
  else browserStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

describe.each(DESIGNS)('in the design %s', (design) => {
  it.each([360, 390].flatMap(width => Object.keys(LABELS).map(page => [page, width] as const)))('the %s keep to their place at %i px, each with all of its words', async (name, width) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height: 800 }, reducedMotion: 'reduce' })
    try {
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, `/${name}`), { waitUntil: 'load' })
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      const labels: Record<string, string> = Object.fromEntries(Object.keys(sectionsWithButtons(design, LABELS[name]!)).map(id => [LABELS[name]!(id), id]))
      const seen = await page.evaluate((labels) => {
        const buttons = [...document.querySelectorAll<HTMLElement>('#main-content :is(a, button)')].flatMap((node) => {
          const label = Object.keys(labels).find(words => node.textContent!.includes(words))
          return label && node.checkVisibility() ? [{ node, section: labels[label]! }] : []
        })
        return {
          scrolls: document.documentElement.scrollWidth,
          sections: [...new Set(buttons.map(({ section }) => section))].toSorted(),
          wide: buttons.filter(({ node }) => node.getBoundingClientRect().width > innerWidth).map(({ node }) => node.outerHTML.slice(0, 120)),
          cut: buttons.flatMap(({ node }) => [node, ...node.querySelectorAll<HTMLElement>('span')]).filter(node => !node.closest('.sr-only') && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.outerHTML.slice(0, 160)),
        }
      }, labels)

      expect(seen).toEqual({ scrolls: width, sections: Object.values(labels).toSorted(), wide: [], cut: [] })
    }
    finally {
      await visitor.close()
    }
  })
})
