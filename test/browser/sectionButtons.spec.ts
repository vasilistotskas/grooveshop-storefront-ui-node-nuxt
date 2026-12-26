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
const LABEL = 'Δείτε όλα τα προϊόντα της νέας συλλογής και βρείτε αυτό που ταιριάζει στο σπίτι σας '.padEnd(LONGEST, 'α').slice(0, LONGEST)
/** One word with no place to break. */
const WORD = 'Ηλεκτρο'.repeat(20).slice(0, LONGEST)

/** Every section with a button of its own, as the library adds it and in each look of its own (`DRESSED`). */
function sectionsWithButtons(design: Design, label: string): Record<string, BuilderNode> {
  const types = pageSections(design).map(({ type }) => type)
  const looks: [string, Partial<(typeof DRESSED)[string]>][] = [
    ...types.map((type): [string, typeof looks[number][1]] => [type, { type }]),
    ...Object.entries(DRESSED).filter(([, { type }]) => types.includes(type)),
  ]
  return Object.fromEntries(looks.flatMap(([name, look]) => {
    const id = name.replaceAll('_', '')
    const section = documentOf(look.type!, 'page', { ...look, parts: { ...look.parts, button: { ...look.parts?.button, label } } }, id).sections[id]!
    // The elements of a free section have a spec of their own.
    return look.type !== 'free_section' && JSON.stringify(section).includes('"type":"button@') ? [[id, section]] : []
  }))
}

const PAGES: Record<string, string> = { 'long-buttons': LABEL, 'one-word-buttons': WORD }
const upstream: FakeDjangoHandler = (req, res, url) => {
  const label = PAGES[url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] ?? '']
  const design = DESIGNS.find(name => String(req.headers['x-forwarded-host']).startsWith(name))
  if (label && design) sendSavedPage(res, 'page', sectionsWithButtons(design, label))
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
  it.each([360, 390].flatMap(width => Object.keys(PAGES).map(page => [page, width] as const)))('the %s keep to their place at %i px, each with all of its words', async (name, width) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height: 800 }, reducedMotion: 'reduce' })
    try {
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, `/${name}`), { waitUntil: 'load' })
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      const seen = await page.evaluate((label) => {
        const buttons = [...document.querySelectorAll<HTMLElement>('#main-content :is(a, button)')].filter(node => node.textContent!.includes(label) && node.checkVisibility())
        return {
          scrolls: document.documentElement.scrollWidth,
          buttons: buttons.length,
          wide: buttons.filter(node => node.getBoundingClientRect().width > innerWidth).map(node => node.outerHTML.slice(0, 120)),
          cut: buttons.flatMap(node => [node, ...node.querySelectorAll<HTMLElement>('span')]).filter(node => !node.closest('.sr-only') && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.outerHTML.slice(0, 160)),
        }
      }, PAGES[name]!)

      expect(seen).toEqual({ scrolls: width, buttons: expect.any(Number), wide: [], cut: [] })
      expect(seen.buttons).toBeGreaterThan(20)
    }
    finally {
      await visitor.close()
    }
  })
})
