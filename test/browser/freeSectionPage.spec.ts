import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { STYLE_CLASSES } from '../../shared/builder/nuxt-ui/style'
import written from '../../shared/builder/nuxt-ui/elements.json'
import type { UiElementData } from '../../shared/builder/nuxt-ui/data'
import type { BuilderNode } from '../../shared/types/builder'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, documentOf, sendSavedPage } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A free section at the ends of what a merchant may put in it, as a visitor
 * gets it: texts as long as their settings allow on a phone, one picture where
 * two were asked for, a line that stands upright, and each colour of text on
 * each ground.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const PHONE = { width: 390, height: 900 }
const DESK = { width: 1280, height: 900 }

const ELEMENTS = written.elements as unknown as Readonly<Record<string, UiElementData>>
const SENTENCE = 'Δείτε τα προϊόντα της νέας χειμερινής συλλογής με δωρεάν αποστολή '.repeat(8)
const WORD = 'Ηλεκτροεγκεφαλογραφήματα'.repeat(20)

/** Every text of every element, as long as its setting takes. */
const filledWith = (words: string): Record<string, Record<string, unknown>> => ({
  ...Object.fromEntries(Object.entries(ELEMENTS).map(([type, { settings }]) => [type, Object.fromEntries(Object.entries(settings)
    .flatMap(([name, setting]) => setting[0] === 'text' ? [[name, words.slice(0, setting[1]).trim()]] : []))])),
  text: { content: `<h3>${words.slice(0, 90)}</h3><p>${words.slice(0, 300)}</p>` },
})

const button = (label: string, settings: Record<string, unknown> = {}): BuilderNode => ({ type: 'button@1', settings: { label, to: { route: '/products' }, ...settings } })
const section = (blocks: Record<string, BuilderNode>, type = 'free_section@1'): Record<string, BuilderNode> =>
  ({ section: { type, settings: {}, blocks, blockOrder: Object.keys(blocks) } })

const TEXT_COLOURS = Object.keys(STYLE_CLASSES.textColor)
const GROUNDS = Object.keys(STYLE_CLASSES.background)

const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  'long-sentences': () => documentOf('free_section', 'page', { parts: filledWith(SENTENCE) }).sections,
  'long-words': () => documentOf('free_section', 'page', { parts: filledWith(WORD) }).sections,
  'long-extras': () => {
    const { sections } = documentOf('cta_banner', 'page', { parts: { button: { label: SENTENCE.slice(0, 100).trim() }, badge: { label: SENTENCE.slice(0, 50).trim() } } })
    // The extras are measured, not the banner's own button.
    sections.section!.blocks!['section-primaryButton']!.settings.label = 'Αγορά'
    return sections
  },
  'long-dotted': () => section(Object.fromEntries([SENTENCE, WORD].map((words, index) => [`d${index}`, {
    type: 'chip@1', settings: {}, blocks: { [`d${index}-b`]: button(words.slice(0, 100).trim()) }, blockOrder: [`d${index}-b`],
  }]))),
  'chosen-widths': () => section(Object.fromEntries(['sm', 'md', 'lg', 'full'].map(width => [`w-${width}`, button(SENTENCE.slice(0, 100).trim(), { style: { base: { width } } })]))),
  'one-picture': () => documentOf('free_section', 'page', { parts: { color_mode_avatar: { light: undefined, alt: undefined }, color_mode_image: { dark: undefined } } }).sections,
  'upright-line': () => section({
    before: button('Γυναικεία'),
    line: { type: 'separator@1', settings: { orientation: 'vertical' } },
    after: button('Ανδρικά'),
  }),
  'colours': () => section(Object.fromEntries(GROUNDS.flatMap(ground => TEXT_COLOURS.map((colour): [string, BuilderNode] => [`c-${ground}-${colour}`, {
    type: 'card@1',
    settings: { title: 'Τίτλος', description: 'Περιγραφή', style: { root: { background: ground }, title: { textColor: colour, textSize: 'sm', textWeight: 'normal' } } },
    blocks: { [`c-${ground}-${colour}-footer`]: { type: 'element_slot@1', settings: {} } },
    blockOrder: [`c-${ground}-${colour}-footer`],
  }])))),
}

const upstream: FakeDjangoHandler = (req, res, url) => {
  const page = PAGES[url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] ?? '']
  if (page) sendSavedPage(res, 'page', page())
  else browserStoreUpstream(req, res, url)
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** Opens a page of `PAGES`, runs `look` in it and closes it. */
async function onPage<T>(design: Design, name: string, { viewport = PHONE, colorScheme = 'light' as 'light' | 'dark' }, look: (page: Page) => Promise<T>): Promise<T> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport, colorScheme, reducedMotion: 'reduce' })
  try {
    const page = await visitor.newPage()
    await page.goto(storefront.url(design, `/${name}`), { waitUntil: 'load' })
    await page.locator('#main-content section').first().waitFor()
    return await look(page)
  }
  finally {
    await visitor.close()
  }
}

const findings = async (page: Page, rules: string[]): Promise<string[]> => {
  await page.evaluate(AXE)
  return page.evaluate(async only => (await (window as unknown as { axe: { run: (scope: string, options: object) => Promise<{ violations: { id: string, nodes: { html: string, failureSummary: string }[] }[] }> } }).axe
    .run('#main-content', { runOnly: only })).violations.flatMap(({ id, nodes }) => nodes.map(({ html, failureSummary }) => `${id}: ${html.slice(0, 160)} ${failureSummary.slice(0, 200)}`)), rules)
}

describe.concurrent.each(DESIGNS)('a free section in the design %s', (design) => {
  it.each(['long-sentences', 'long-words', 'long-extras', 'long-dotted', 'chosen-widths'])('never makes a phone scroll sideways, %s', async (name) => {
    const { width, past } = await onPage(design, name, {}, page => page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      // What is wider than the page, named.
      past: [...document.querySelectorAll('#main-content *')].filter(node => node.getBoundingClientRect().right > innerWidth + 0.5).map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
    })))

    expect({ width, past }).toEqual({ width: PHONE.width, past: [] })
  })

  it('keeps the width a merchant chose for an element where there is room', async () => {
    const widths = await onPage(design, 'chosen-widths', { viewport: DESK }, page => page.evaluate(() =>
      [...document.querySelectorAll('#main-content section a')].map(link => [getComputedStyle(link).maxWidth, Math.round(link.getBoundingClientRect().width)])))

    // `sm` cuts the label at the 24rem of its step; the others are wider than the label.
    expect(widths[0]).toEqual(['min(100%, 384px)', 384])
    expect(widths.map(([limit]) => limit)).toEqual(['min(100%, 384px)', 'min(100%, 576px)', 'min(100%, 768px)', '100%'])
  })

  it.each(['light', 'dark'] as const)('shows the one picture it has on a %s page, with its description', async (colorScheme) => {
    const { asked, shown, named } = await onPage(design, 'one-picture', { colorScheme }, async (page) => {
      const asked: string[] = []
      page.on('request', request => asked.push(new URL(request.url()).pathname))
      await page.reload({ waitUntil: 'load' })
      const shown = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#main-content img')]
        .filter(image => /(?:dark:hidden|dark:block)/.test(`${image.className} ${image.parentElement!.className}`) && image.checkVisibility())
        .map(image => [!!image.getAttribute('src'), !!image.alt]))
      return { asked, shown, named: await findings(page, ['image-alt', 'link-name']) }
    })

    expect(asked.filter(path => path.includes('undefined'))).toEqual([])
    expect(shown.length).toBeGreaterThan(1)
    expect(shown.filter(([picture, alt]) => !picture || !alt)).toEqual([])
    expect(named).toEqual([])
  })

  it('has a rule in the stylesheet for every step of every scale', async () => {
    const steps = Object.values(STYLE_CLASSES).flatMap(scale => Object.values(scale).flatMap(classes => classes.split(' ')))
    const without = await onPage(design, 'chosen-widths', {}, page => page.evaluate((classes) => {
      const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules].map(rule => rule.cssText)).join('\n')
      return classes.filter(name => !new RegExp(`${CSS.escape(`.${CSS.escape(name)}`)}(?=[\\s{,:])`).test(rules))
    }, steps))

    expect(without).toEqual([])
  })

  it('stands an upright line as tall as the buttons on its sides', async () => {
    const [before, line] = await onPage(design, 'upright-line', { viewport: DESK }, page => page.evaluate(() =>
      ['a', '[data-slot="border"]'].map(selector => document.querySelector(`#main-content section ${selector}`)!.getBoundingClientRect()).map(({ width, height }) => ({ width, height }))))

    expect(line!.width).toBeGreaterThan(0)
    expect(line!.height).toBeCloseTo(before!.height, 0)
  })

  it.each(['light', 'dark'] as const)('reads in every text colour on every ground, %s', async (colorScheme) => {
    expect(await onPage(design, 'colours', { colorScheme, viewport: DESK }, page => findings(page, ['color-contrast']))).toEqual([])
  })
})
