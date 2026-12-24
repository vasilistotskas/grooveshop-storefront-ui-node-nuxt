import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AxeResults, RunOptions } from 'axe-core'
import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import el from '../../app/builder/labels/el.json'
import { KNOWN_FINDINGS, MENUS } from './knownFindings'
import { CHROME_PATH, DESIGNS, pageSections, sectionPath, unanswered } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * WCAG 2.2 A and AA, as far as axe can judge it, over every section a store
 * can put on a page: each filled from its preset and drawn alone on a page,
 * in every design whose catalogue has it, light and dark, on a desktop and a
 * phone. The menus are sections of the chrome, so they are checked there.
 *
 * It runs in a browser against the production build because axe reads what is
 * drawn: contrast needs the real stylesheets, which neither happy-dom nor
 * the dev server has. What axe cannot decide (words over a picture) it
 * reports as incomplete, and those pass here.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const DEVICES = [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const
const SCHEMES = ['light', 'dark'] as const

/** What the store's phone menu lists, besides the shop's own entries: a `nav_link` as its preset names it. */
const MENU_LINK = el.presets.nav_link.default.label

/** Where each design's phone menu opens. */
const PHONE_MENU: Record<Design, string> = { default: '[role=dialog]', webside: '[role=dialog]', ekfyseosfyteias: '#fy-mobile-menu' }

/** The sections that draw neither words nor a picture, so an empty page is what they look like. */
const WORDLESS = ['divider', 'spacer']

let storefront: Storefront
/** One visitor per design, whose pages share a cache as a browser's do. */
const visitors = new Map<Design, BrowserContext>()

beforeAll(async () => {
  storefront = await startStorefront()
  await Promise.all(DESIGNS.map(async design => visitors.set(design, await returningVisitor(design))))
})

afterAll(async () => {
  await storefront?.stop()
})

/**
 * A visitor who agreed to personalisation and has looked at products, which
 * the recently viewed rail needs to draw anything. Saves data, so no page
 * fetches the pages it links to; asks for less motion, so nothing is caught
 * moving; and lives on a weekday morning, when the shop is open.
 */
async function returningVisitor(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
  await visitor.clock.setFixedTime('2026-12-23T10:00:00+02:00')
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  const page = await open(visitor, storefront.url(design, CHROME_PATH))
  await page.evaluate(() => {
    const { $cookies } = window.useNuxtApp!()
    const { cookies } = $cookies.moduleOptions
    $cookies.consentCookies.enabledIds.value = 'personalization_storage'
    $cookies.consentCookies.consent.value = [...cookies.necessary, ...cookies.optional].map(({ id }) => id).join('')
    localStorage.setItem('grooveshop:recently-viewed', JSON.stringify([1, 2, 3].map(id => ({
      id, slug: `product-${id}`, name: `Προϊόν ${id}`, mainImagePath: 'media/store/uploads/picture.jpg', finalPrice: 62, addedAt: id,
    }))))
  })
  await page.close()
  return visitor
}

/** `url` in a tab of `visitor`, once Vue has taken over the page. */
async function open(visitor: BrowserContext, url: string): Promise<Page> {
  const page = await visitor.newPage()
  const response = await page.goto(url)
  expect(response!.status(), url).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/** Show the page as a visitor with this screen and colour scheme sees it once it stands still. */
async function show(page: Page, viewport: { width: number, height: number }, colorScheme: 'light' | 'dark') {
  await page.setViewportSize(viewport)
  await page.emulateMedia({ colorScheme })
  await page.waitForFunction(scheme => document.documentElement.classList.contains(scheme), colorScheme)
  await standStill(page)
}

/** Two frames for Vue to answer a change, then every transition it started at its end: axe would read a colour halfway. */
const standStill = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) animation.cancel()
    else animation.finish()
  }
})

/** The part of the page to look at, by selector. */
type Scope = string | { exclude: string[] }

/** The page's `window` once it has run `AXE`. */
interface AxeWindow {
  axe: { run: (scope: Scope, options: RunOptions) => Promise<AxeResults> }
}

interface Finding {
  state: string
  rule: string
  /** What breaks the rule and why, for whoever reads the failure. */
  elements: string[]
}

async function check(page: Page, state: string, scope: Scope): Promise<Finding[]> {
  const { violations } = await page.evaluate(
    ({ scope, tags }) => (window as unknown as AxeWindow).axe.run(scope, { runOnly: tags, resultTypes: ['violations'] }),
    { scope, tags: TAGS },
  )
  return violations.map(({ id, nodes }) => ({
    state,
    rule: id,
    elements: nodes.map(node => `${node.html}\n${node.failureSummary}`),
  }))
}

/** Every finding is known, and every known one is found. */
function expectOnlyKnown(design: Design, section: string, findings: Finding[]) {
  const known = KNOWN_FINDINGS
    .filter(finding => finding.section === section && finding.designs.includes(design))
    .flatMap(({ states, rule, elements }) => states.map(state => `${state}: ${rule} x${elements}`))
  const found = findings.map(({ state, rule, elements }) => `${state}: ${rule} x${elements.length}`)
  // Each element once, however many states it breaks the rule in.
  const details = [...new Set(findings.flatMap(({ rule, elements }) => elements.map(element => `${rule}: ${element}`)))].join('\n\n')
  expect(found.toSorted(), details).toEqual(known.toSorted())
}

describe.concurrent.each(DESIGNS)('%s', (design) => {
  it.each(pageSections(design).map(({ type }) => type))('%s', async (type) => {
    const page = await open(visitors.get(design)!, storefront.url(design, sectionPath(type)))
    await page.evaluate(AXE)
    const findings: Finding[] = []
    for (const [device, viewport] of DEVICES) {
      for (const scheme of SCHEMES) {
        await show(page, viewport, scheme)
        findings.push(...await check(page, `${device} ${scheme}`, '#main-content'))
      }
    }
    const drawn = await page.locator('#main-content').evaluate(main => (main as HTMLElement).innerText.trim() !== '' || main.querySelector('img') !== null)
    await page.close()

    expect(drawn).toBe(!WORDLESS.includes(type))
    expectOnlyKnown(design, type, findings)
  })

  it('the menus', async () => {
    const page = await open(visitors.get(design)!, storefront.url(design, CHROME_PATH))
    await page.evaluate(AXE)
    const findings: Finding[] = []
    for (const [device, viewport] of DEVICES) {
      for (const scheme of SCHEMES) {
        await show(page, viewport, scheme)
        findings.push(...await check(page, `${device} ${scheme}`, { exclude: ['#main-content'] }))
      }
    }
    await page.getByRole('button', { name: 'Μενού', exact: true }).click()
    await page.locator(PHONE_MENU[design]).getByRole('link', { name: MENU_LINK, exact: true }).first().waitFor()
    for (const scheme of SCHEMES) {
      await show(page, DEVICES[1][1], scheme)
      findings.push(...await check(page, `phone menu ${scheme}`, { exclude: ['#main-content'] }))
    }
    await page.close()

    expectOnlyKnown(design, MENUS, findings)
  })
})

describe('the check itself', () => {
  it('knows findings only of sections it draws', () => {
    const unknown = KNOWN_FINDINGS.flatMap(({ designs, section }) => designs
      .filter(design => section !== MENUS && !pageSections(design).some(({ type }) => type === section))
      .map(design => `${design} ${section}`))
    expect(unknown).toEqual([])
  })

  it('drew every page from what a store has', () => {
    expect([...unanswered]).toEqual([])
  })
})
