import type { IncomingMessage } from 'node:http'
import { devices } from 'playwright-core'
import type { BrowserContext, Page } from 'playwright-core'
import { expect } from 'vitest'
import { PAGE_LIMIT_MS, followRequests, inTime } from './inTime'
import { hostOf } from './store'
import type { Design } from './store'
import type { Storefront } from './storefront'

/**
 * What is asked of a page that is somebody's own with the store's sections
 * below its working part (`Storefront/SectionsBelow.vue`: the cart, the
 * account), whichever page it is.
 */
const deviceOf = (name: string) => {
  const { defaultBrowserType: _, ...device } = devices[name]!
  return device
}
/**
 * Whose page it is: a phone and a tablet say what they are, since the server draws a design's chrome by that and not by
 * the window. One with a desktop's name would get the phone's footer from late scripts, in whatever order they come.
 */
const VISITORS = { phone: deviceOf('iPhone 15'), tablet: deviceOf('iPad Mini'), desktop: {} } as const
export const VIEWPORTS = { phone: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } } as const
export type Viewport = keyof typeof VIEWPORTS

/** The ways a section goes wrong in the browser, as its setup; the last one does once `changed`, an expression, holds. */
export const faultsOnceChanged = (changed: string) => [
  ['in setup', 'throw new Error("a fault in a section")'],
  ['after an await', 'return Promise.resolve().then(() => { throw new Error("a fault in a section") })'],
  ['while it is drawn', 'return () => { throw new Error("a fault in a section") }'],
  ['on an update', `const app = window.useNuxtApp(); return () => { if (${changed}) throw new Error("a fault in a section"); return null }`],
] as const

/** Answers Django holds back, by the store's host, until the test lets go of them. */
export function heldAnswers() {
  const held = new Map<string, (() => void)[]>()
  const letGoOf = new Set<string>()
  return {
    hold(req: IncomingMessage, answer: () => void): void {
      const host = String(req.headers['x-forwarded-host']).split(':')[0]!
      if (letGoOf.has(host)) answer()
      else held.set(host, [...held.get(host) ?? [], answer])
    },
    /** Has what is held back answered, in the store `word` of `design`, and whatever it is asked there from now on. */
    letGo(design: Design, word: string): void {
      const host = `${word}.${hostOf(design)}`.toLowerCase()
      letGoOf.add(host)
      held.get(host)?.forEach(answer => answer())
      held.delete(host)
    },
  }
}

/** What moved on the page, from the moment it is counted. */
type Counted = { counted: { shifts: string[], from: number } }

/** A visitor whose pages tell what moved in their main part, but for `settles`: what comes alive there on any page of its kind. */
export async function watchedVisitor(storefront: Storefront, viewport: Viewport, settles: string): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ ...VISITORS[viewport], locale: 'el-GR', viewport: VIEWPORTS[viewport] })
  // The store's font moves a few letters as it comes, on every page: what moves here is the sections' doing.
  await visitor.route('**/*.woff2', route => route.abort())
  // Nor is a product's page read ahead: the store does not stock them.
  await visitor.route('**/products/**', route => route.abort())
  await visitor.addInitScript((settles) => {
    const shifts: string[] = []
    const counted = { shifts, from: 0 }
    Object.assign(window, { counted })
    new PerformanceObserver((list) => {
      for (const shift of list.getEntries() as (PerformanceEntry & { value: number, sources: { node: Node | null }[] })[]) {
        if (shift.startTime < counted.from) continue
        // The header's icons settle as any page comes alive: what sections can move is what is beside them in the
        // page's main part, and the footer after it, whole.
        const moved = shift.sources.filter(({ node }) => {
          const element = node instanceof Element ? node : node?.parentElement
          return element?.closest('main') ? !element.closest(settles) : element?.matches('footer, :has(footer)')
        })
        if (moved.length) shifts.push(`${shift.value.toFixed(4)} ${moved.map(({ node }) => node instanceof Element ? node.outerHTML.slice(0, 120) : node?.textContent).join(' | ')}`)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  }, settles)
  return visitor
}

export const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
/** How long one thing is waited for on a page. */
const STEP_LIMIT_MS = 15_000
/** What `run` finds in the page, or an error that names the page and what it was at: Playwright waits for an `evaluate` without a limit. */
const evaluated = <T>(page: Page, step: string, run: () => Promise<T>) => inTime(page.url(), STEP_LIMIT_MS, ({ at }) => {
  at(step)
  return run()
})
async function openTab(visitor: BrowserContext, open: Set<string>): Promise<Page> {
  const page = await visitor.newPage()
  page.setDefaultTimeout(STEP_LIMIT_MS)
  followRequests(page, open)
  return page
}

export const openLive = (visitor: BrowserContext, address: string): Promise<Page> => inTime(address, PAGE_LIMIT_MS, async ({ at, open }) => {
  const page = await openTab(visitor, open)
  at('loading')
  const response = await page.goto(address)
  expect(response!.status()).toBe(200)
  at('hydrating')
  await live(page)
  return page
})
/**
 * Opens the page and starts to count what moves once the browser has drawn all the server sent: its scripts wait till
 * then, since a line drawn while its last part is still on the way moves by itself, with no script and no section.
 */
export const openDrawn = (visitor: BrowserContext, address: string): Promise<Page> => inTime(address, PAGE_LIMIT_MS, async ({ at, open }) => {
  const { promise, resolve } = Promise.withResolvers<true>()
  await visitor.route('**/_nuxt/*.js', async (route) => {
    await promise
    await route.fallback()
  })
  const page = await openTab(visitor, open)
  at('loading')
  await page.goto(address, { waitUntil: 'commit' })
  await page.waitForFunction(() => document.readyState === 'interactive')
  await drawn(page)
  // By its own time: the browser tells of a shift a moment after it.
  await page.evaluate(() => {
    const { counted } = window as unknown as Counted
    counted.from = performance.now()
    counted.shifts.length = 0
  })
  resolve(true)
  at('hydrating')
  await live(page)
  return page
})
/** Goes to `path` from a link of the store. */
export const goInside = (page: Page, path: string) => evaluated(page, `going to ${path}`, () => page.evaluate(path => void window.useNuxtApp!().$router.push(path), path))
/** Once what was just done to the page is drawn, and the frame's layout shifts are told. */
export const drawn = (page: Page) => evaluated(page, 'drawing', () => page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve))))))
/** Once the room kept for the sections is let go. */
export const placeLetGo = (page: Page) => page.locator('.h-lvh').waitFor({ state: 'detached' })
export async function shiftsOf(page: Page): Promise<string[]> {
  await drawn(page)
  return evaluated(page, 'telling what moved', () => page.evaluate(() => (window as unknown as Counted).counted.shifts))
}
/** By how much the page is wider than its window, and how many of its texts' tables scroll in their own box. */
export const widthOf = (page: Page) => evaluated(page, 'measuring', () => page.evaluate(() => ({
  over: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  tables: [...document.querySelectorAll('.rich-table')].filter(box => box.scrollWidth > box.clientWidth).length,
})))
/** The texts that end past the window's edge, but in a box a visitor can scroll (a table, a row of badges): one that clips them hides it from the page's width. */
export const cutOf = (page: Page) => evaluated(page, 'looking for words cut off', () => page.evaluate(() => {
  const scrolls = (box: Element | null): boolean => box !== null && (['auto', 'scroll'].includes(getComputedStyle(box).overflowX) || scrolls(box.parentElement))
  return [...document.querySelectorAll('#main-content :is(h1, h2, h3, p, li, dt, dd, a, span)')]
    .filter(text => text.textContent!.trim() && text.checkVisibility() && !text.closest('.sr-only') && text.getBoundingClientRect().right > window.innerWidth + 1 && !scrolls(text.parentElement))
    .map(text => text.outerHTML.slice(0, 120))
}))
/** What the page's main part says, a line each. */
export const wordsOf = async (page: Page) => (await page.locator('#main-content').innerText()).split('\n').map(line => line.trim()).filter(Boolean)
/** The words of `wanted` the page has, in its order. */
export const among = (words: string[], wanted: readonly string[]) => words.filter(word => wanted.includes(word))
/** The main part of the server's HTML, without what is made anew for every answer: the ids Vue and Reka UI count. */
export const mainOf = (html: string) => html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  .replace(/\bv-\d+(?:-\d+)*/g, 'v-0')
