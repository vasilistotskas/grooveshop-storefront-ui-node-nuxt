import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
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

/** Every text of every element and of every item of a list, as long as its setting takes. */
const filledWith = (words: string): Record<string, Record<string, unknown>> => ({
  ...Object.fromEntries(Object.entries(ELEMENTS).flatMap(([type, element]) => [[type, element] as const, ...Object.entries(element.items ?? {})]).map(([type, { settings }]) => [type, Object.fromEntries(Object.entries(settings)
    .flatMap(([name, setting]) => setting[0] === 'text' ? [[name, words.slice(0, setting[1]).trim()]] : []))])),
  text: { content: `<h3>${words.slice(0, 90)}</h3><p>${words.slice(0, 300)}</p>` },
})

const button = (label: string, settings: Record<string, unknown> = {}): BuilderNode => ({ type: 'button@1', settings: { label, to: { route: '/products' }, ...settings } })
const section = (blocks: Record<string, BuilderNode>, type = 'free_section@1'): Record<string, BuilderNode> =>
  ({ section: { type, settings: {}, blocks, blockOrder: Object.keys(blocks) } })

const text = (words: string): BuilderNode => ({ type: 'text@1', settings: { content: `<p>${words}</p>` } })
/** An element that holds `blocks`, whose ids are counted from its own. */
const holding = (type: string, id: string, settings: Record<string, unknown>, blocks: BuilderNode[]): BuilderNode => {
  const held = blocks.map((block, index): [string, BuilderNode] => [`${id}-${index}`, block])
  return { type: `${type}@1`, settings, blocks: Object.fromEntries(held), blockOrder: held.map(([key]) => key) }
}
const HOURS = ['Ωράριο', 'Δείτε τις ώρες λειτουργίας', 'Δείτε τις ώρες λειτουργίας των γιορτών', SENTENCE.slice(0, 100).trim()]
const AVATARS = [[12, 'xl'], [10, '3xl'], [30, 'md']] as const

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
  'alerts-across': () => section(Object.fromEntries(HOURS.map((label, index) => [`a${index}`, holding('alert', `a${index}`, {
    title: 'Κλειστά στις 25 και 26 Δεκεμβρίου', description: 'Οι παραγγελίες φεύγουν την επόμενη εργάσιμη ημέρα.', icon: 'i-heroicons-information-circle', orientation: 'horizontal', close: index % 2 === 1,
  }, [button(label, { size: 'sm' })])]))),
  'only-a-notice': () => section({ notice: { type: 'alert@1', settings: { title: 'Κλειστά σήμερα', close: true } } }),
  'many-avatars': () => section(Object.fromEntries(AVATARS.map(([count, size]) => [`g-${size}`, holding('avatar_group', `g-${size}`, { size },
    Array.from({ length: count }, (_, index) => ({ type: 'avatar@1', settings: { text: String(index + 1) } })))]))),
  'spaced': () => section(Object.fromEntries(Object.keys(STYLE_CLASSES.gap).flatMap((gap): [string, BuilderNode][] => [
    [`box-${gap}`, holding('container', `box-${gap}`, { style: { base: { gap } } }, [text(`πάνω box ${gap}`), text(`κάτω box ${gap}`)])],
    [`card-${gap}`, ((card: BuilderNode) => ({ ...card, blocks: { ...card.blocks, [`card-${gap}-footer`]: { type: 'element_slot@1', settings: {} } }, blockOrder: [...card.blockOrder!, `card-${gap}-footer`] }))(
      holding('card', `card-${gap}`, { style: { body: { gap } } }, [text(`πάνω card ${gap}`), text(`κάτω card ${gap}`)]))],
  ]))),
  'long-buttons': () => section({
    link: button(SENTENCE.slice(0, 100).trim()),
    action: { type: 'button@1', settings: { label: SENTENCE.slice(0, 100).trim(), action: { kind: 'addToCart', product: 2 } } },
    code: { type: 'button@1', settings: { label: SENTENCE.slice(0, 100).trim(), action: { kind: 'copyCode', promotion: 1 } } },
    joined: holding('field_group', 'joined', {}, [button('Δείτε τα προϊόντα της νέας συλλογής'), button('Δείτε τις προσφορές του μήνα')]),
  }),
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
  it.each(['long-sentences', 'long-words', 'long-extras', 'long-dotted', 'long-buttons', 'alerts-across', 'many-avatars', 'chosen-widths'])('never makes a phone scroll sideways, %s', async (name) => {
    const { width, past } = await onPage(design, name, {}, page => page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      // What is wider than the page, named.
      past: [...document.querySelectorAll('#main-content *')].filter(node => node.getBoundingClientRect().right > innerWidth + 0.5).map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
    })))

    expect({ width, past }).toEqual({ width: PHONE.width, past: [] })
  })

  it.each([PHONE, DESK])('gives the text of an alert room, and shows its whole button with the closing one beside it, $width px', async (viewport) => {
    const alerts = await onPage(design, 'alerts-across', { viewport }, page => page.evaluate(() => [...document.querySelectorAll('#main-content [data-orientation="horizontal"][data-slot="root"]')].map((alert) => {
      const box = alert.getBoundingClientRect()
      const button = alert.querySelector('a')!.getBoundingClientRect()
      const close = alert.querySelector('[data-slot="close"]')?.getBoundingClientRect()
      return { height: box.height, words: alert.querySelector('[data-slot="wrapper"]')!.getBoundingClientRect().width, buttonInside: button.left >= box.left && button.right <= box.right && button.bottom <= box.bottom, closeBeside: !close || (close.left >= button.right && close.right <= box.right && close.top < button.bottom && close.bottom > button.top) }
    })))

    expect(alerts).toHaveLength(HOURS.length)
    for (const { height, words, buttonInside, closeBeside } of alerts) {
      expect(words).toBeGreaterThanOrEqual(192)
      expect(height).toBeLessThan(260)
      expect(buttonInside).toBe(true)
      expect(closeBeside).toBe(true)
    }
  })

  it('leaves no empty band where a visitor closed the only notice of a section', async () => {
    const bands = await onPage(design, 'only-a-notice', {}, async (page) => {
      const notice = page.getByText('Κλειστά σήμερα')
      const close = page.locator('#main-content [data-slot="close"]')
      const count = () => page.evaluate(() => document.querySelectorAll('#main-content section.py-12').length)
      const before = await count()
      // The press is answered once the page has started.
      await vi.waitFor(async () => {
        await close.click({ timeout: 500 }).catch(() => undefined)
        expect(await notice.count()).toBe(0)
      }, { timeout: 10000 })
      return [before, await count()]
    })

    expect(bands).toEqual([1, 0])
  })

  it('reads the avatars of a group in their order, in as many rows as they need', async () => {
    const groups = await onPage(design, 'many-avatars', {}, page => page.evaluate(() => [...document.querySelectorAll('#main-content [data-slot="fallback"]')]
      .map(node => ({ group: node.closest('[class*="wrap-reverse"]')!, words: Number(node.textContent), box: node.parentElement!.getBoundingClientRect() }))
      .reduce((groups, { group, words, box }) => groups.set(group, [...groups.get(group) ?? [], { words, top: Math.round(box.top), left: box.left }]), new Map<Element, { words: number, top: number, left: number }[]>())
      .values().toArray().map(avatars => avatars.toSorted((a, b) => a.top - b.top || a.left - b.left).map(({ words }) => words))))

    expect(groups).toEqual(AVATARS.map(([count]) => Array.from({ length: count }, (_, index) => index + 1)))
  })

  it('leaves the space a merchant chose between the elements of a container and of a card', async () => {
    const spaces = await onPage(design, 'spaced', { viewport: DESK }, page => page.evaluate((steps) => {
      const at = (words: string) => [...document.querySelectorAll('#main-content .article')].find(node => node.textContent === words)!.getBoundingClientRect()
      return ['box', 'card'].map(type => steps.map(step => Math.round(at(`κάτω ${type} ${step}`).top - at(`πάνω ${type} ${step}`).bottom)))
    }, Object.keys(STYLE_CLASSES.gap)))

    expect(spaces).toEqual([[0, 8, 16, 32, 48], [0, 8, 16, 32, 48]])
  })

  it('shows every word of a button, whatever it does', async () => {
    const labels = await onPage(design, 'long-buttons', {}, page => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#main-content section [data-slot="label"]')]
      .map(label => ({ cut: label.scrollWidth > label.clientWidth, lines: Math.round(label.getBoundingClientRect().height / parseFloat(getComputedStyle(label).lineHeight)) }))))

    expect(labels.map(({ cut }) => cut)).toEqual([false, false, false, false, false])
    for (const { lines } of labels) expect(lines).toBeGreaterThan(1)
  })

  it('keeps the code of an offer in one piece beside a long label', async () => {
    const codes = await onPage(design, 'long-buttons', {}, page => page.evaluate(() => [...document.querySelectorAll('#main-content section button span')]
      .filter(node => node.textContent === 'WELCOME10')
      .map((node) => {
        const words = document.createRange()
        words.selectNodeContents(node)
        return new Set([...words.getClientRects()].map(({ top }) => top)).size
      })))

    expect(codes).toEqual([1])
  })

  it('keeps the width a merchant chose for an element where there is room', async () => {
    const widths = await onPage(design, 'chosen-widths', { viewport: DESK }, page => page.evaluate(() =>
      [...document.querySelectorAll('#main-content section a')].map(link => [getComputedStyle(link).maxWidth, Math.round(link.getBoundingClientRect().width)])))

    // `sm` breaks the label at the 24rem of its step; the others are wider than the label.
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
