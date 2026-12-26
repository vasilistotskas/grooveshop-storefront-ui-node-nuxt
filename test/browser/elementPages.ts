import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'
import { staticChildId } from '../../shared/builder/staticParts'
import type { BuilderNode } from '../../shared/types/builder'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { browserStoreUpstream, sendSavedPage } from './store'
import type { Design } from './store'
import type { Storefront } from './storefront'

/** Pages of a free section with chosen elements, and what is asked of them in a browser. */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

let nodes = 0
/** A block of version 1 with `held` in it, whose ids are counted. */
export const node = (type: string, settings: Record<string, unknown> = {}, held: BuilderNode[] = []): BuilderNode => {
  const blocks = held.map((block): [string, BuilderNode] => [`n${++nodes}`, block])
  return { type: `${type}@1`, settings, ...(blocks.length > 0 && { blocks: Object.fromEntries(blocks), blockOrder: blocks.map(([id]) => id) }) }
}
/** The place of its own an element is saved with, by its type. */
const PLACES: Readonly<Record<string, string>> = { 'card@1': 'footer', 'page_section@1': 'body' }
/** A card is saved with its foot, whose id follows from the card's: the `element_slot` it was given, else an empty one. */
const footed = (id: string, own: BuilderNode): BuilderNode => {
  const slot = PLACES[own.type]
  const held = Object.entries(own.blocks ?? {})
  const place = held.find(([, { type }]) => slot && type === 'element_slot@1')
  const placeId = slot && staticChildId(id, slot)
  const blocks = Object.fromEntries(held.filter(child => child !== place).map(([childId, child]) => [childId, footed(childId, child)]))
  return { ...own, blocks: { ...blocks, ...(placeId && { [placeId]: footed(placeId, place?.[1] ?? node('element_slot')) }) }, blockOrder: [...Object.keys(blocks), ...(placeId ? [placeId] : [])] }
}
/** The sections of a page of one free section. */
export const section = (held: BuilderNode[], settings: Record<string, unknown> = {}): Record<string, BuilderNode> => ({ section: footed('section', node('free_section', settings, held)) })
/** The fake Django of a store whose own pages are `pages`, by address. */
export const elementPages = (pages: Record<string, () => Record<string, BuilderNode>>): FakeDjangoHandler => (req, res, url) => {
  const page = pages[url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] ?? '']
  if (page) sendSavedPage(res, 'page', page())
  else browserStoreUpstream(req, res, url)
}

/** Opens a page once it answers a press, runs `look` in it and closes it. */
export function pageOpener(storefront: () => Storefront) {
  return async function onPage<T>(design: Design, name: string, { width = 390, colorScheme = 'light' as 'light' | 'dark', reducedMotion = 'reduce' as 'reduce' | 'no-preference' }, look: (page: Page) => Promise<T>): Promise<T> {
    const visitor = await storefront().browser.newContext({ locale: 'el-GR', viewport: { width, height: 900 }, colorScheme, reducedMotion })
    try {
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      await page.goto(storefront().url(design, `/${name}`), { waitUntil: 'load' })
      await page.waitForFunction(() => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false)
      return await look(page)
    }
    finally {
      await visitor.close()
    }
  }
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
/** What axe finds in the page's own part, named. */
export const findings = async (page: Page): Promise<string[]> => {
  await page.evaluate(AXE)
  return page.evaluate(async given => (await (window as unknown as { axe: { run: (scope: string, options: object) => Promise<{ violations: { id: string, nodes: { html: string, failureSummary: string }[] }[] }> } }).axe
    .run('#main-content', given)).violations.flatMap(({ id, nodes }) => nodes.map(({ html, failureSummary }) => `${id}: ${html.slice(0, 200)} ${failureSummary.slice(0, 220)}`)), { runOnly: TAGS })
}

/** What is wider than the page or cut inside its own box, named; what scrolls or moves in its own place (a table, a carousel) is measured by that place. */
export const misfits = (page: Page) => page.evaluate(() => ({
  width: document.documentElement.scrollWidth,
  past: [...document.querySelectorAll('#main-content section *')].filter(node => !node.closest('.sr-only') && !node.parentElement!.closest('.overflow-x-auto, .overflow-hidden') && node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 0.5 || node.getBoundingClientRect().left < -0.5)).map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
  cut: [...document.querySelectorAll<HTMLElement>('#main-content section :is([data-slot="label"], [data-slot="title"], [data-slot="description"], [data-slot="date"], [data-slot="linkLabel"], [data-slot="itemLabel"], th, td, p)')]
    .filter(node => !node.closest('.sr-only') && node.checkVisibility() && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
}))
