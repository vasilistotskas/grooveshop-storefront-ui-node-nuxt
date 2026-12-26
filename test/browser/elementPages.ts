import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Locator, Page } from 'playwright-core'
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
/** The parts an element is always saved with, by slot. */
const OPENING = { trigger: 'button' }
const PARTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  card: { footer: 'element_slot' }, page_section: { body: 'element_slot' }, modal: { ...OPENING, footer: 'element_slot' }, slideover: { ...OPENING, footer: 'element_slot' }, popover: OPENING, dropdown_menu: OPENING, collapsible: OPENING,
}
/** What a test says of the parts of an element (`opening`), under its slot until its id is known. */
const said = new WeakMap<BuilderNode, Record<string, BuilderNode>>()
/** An element that opens at a press: `label` is on its button, or no button at all with none, and `foot` in its foot. */
export const opening = (type: string, label: string | undefined, settings: Record<string, unknown>, held: BuilderNode[], foot: BuilderNode[] = []): BuilderNode => {
  const own = node(type, settings, held)
  said.set(own, { trigger: { ...node('button', label === undefined ? {} : { label }), ...(label === undefined && { disabled: true }) }, footer: node('element_slot', {}, foot) })
  return own
}
/** An element with its parts, whose ids follow from its own. The `element_slot` a card or a section was given is the one it holds. */
const footed = (id: string, own: BuilderNode): BuilderNode => {
  const slots = Object.entries(PARTS[own.type.split('@')[0]!] ?? {})
  const held = Object.entries(own.blocks ?? {})
  const given = held.find(([, { type }]) => slots.length > 0 && type === 'element_slot@1')
  const parts = slots.map(([slot, type]) => [staticChildId(id, slot), said.get(own)?.[slot] ?? (type === 'element_slot' ? given?.[1] : undefined) ?? node(type)] as const)
  const all = [...held.filter(child => child !== given), ...parts]
  return { ...own, blocks: Object.fromEntries(all.map(([childId, child]) => [childId, footed(childId, child)])), blockOrder: all.map(([childId]) => childId) }
}
/** The sections of a page of one free section, or of the section `id` of several. */
export const section = (held: BuilderNode[], settings: Record<string, unknown> = {}, id = 'section'): Record<string, BuilderNode> => ({ [id]: footed(id, node('free_section', settings, held)) })
/** A box with one block in it under an id a button can name. */
export const under = (id: string, block: BuilderNode): BuilderNode => ({ type: 'container@1', settings: {}, blocks: { [id]: block }, blockOrder: [id] })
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

/** Once a button answers: Vue marks an element whose listeners it attached (`_vei`), each element's own script in its time. */
export const answering = async (page: Page, button: Locator) => {
  await page.waitForFunction(element => Object.getOwnPropertySymbols(element!).some(({ description }) => description === '_vei'), await button.elementHandle())
}

/** The server's page without its scripts, which carry the page's texts too. */
export const withoutScripts = (html: string) => html.split('<script').map((part, at) => at === 0 ? part : part.slice(part.indexOf('</script>'))).join('')

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
/** What axe finds in the page's own part, or in what `scope` names, named. */
export const findings = async (page: Page, scope = '#main-content'): Promise<string[]> => {
  await page.evaluate(AXE)
  return page.evaluate(async ([where, given]) => (await (window as unknown as { axe: { run: (scope: string, options: object) => Promise<{ violations: { id: string, nodes: { html: string, failureSummary: string }[] }[] }> } }).axe
    .run(where, given)).violations.flatMap(({ id, nodes }) => nodes.map(({ html, failureSummary }) => `${id}: ${html.slice(0, 200)} ${failureSummary.slice(0, 220)}`)), [scope, { runOnly: TAGS }] as const)
}

/** What is wider than the page or cut inside its own box, named; what scrolls or moves in its own place (a table, a carousel) is measured by that place. */
export const misfits = (page: Page) => page.evaluate(() => ({
  width: document.documentElement.scrollWidth,
  past: [...document.querySelectorAll('#main-content section *')].filter(node => !node.closest('.sr-only') && !node.parentElement!.closest('.overflow-x-auto, .overflow-hidden') && node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 0.5 || node.getBoundingClientRect().left < -0.5)).map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
  cut: [...document.querySelectorAll<HTMLElement>('#main-content section :is([data-slot="label"], [data-slot="title"], [data-slot="description"], [data-slot="date"], [data-slot="linkLabel"], [data-slot="itemLabel"], th, td, p)')]
    .filter(node => !node.closest('.sr-only') && node.checkVisibility() && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
}))
